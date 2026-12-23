// Lienzo Cero — Jefe Secreto (Kromi v1.0 · Edición Definitiva: Asalto de Jefes y Abismo cada 20 oleadas). Enemigo de enemies.js (tipo 'lienzo_cero', marca e.lz) con toda su
// IA, Coraza de Pigmento, ataques y dibujo encapsulados aquí (sigue la estructura de monocromo.js).
//
// Coraza de Pigmento (3 capas; 2 en la Fase 4): con al menos 1 capa recibe el 40 % del daño.
//  · El 4.º impacto seguido del MISMO color rebota (pose guard) y le regenera un 15 % de la capa actual.
//  · 3 colores DISTINTOS en menos de 3,5 s rompen 1 capa. El Rayo Arcoíris rompe 1 capa.
//  · Parry perfecto (Dash o Escudo contra el Barrido, o devolver con Dash la orbe reactiva) rompe 1 capa,
//    refleja un pulso y congela 45 ms. La Jaula de Escudos (4 escudos que se cierran sobre Kromi) también
//    se rompe con Parry (Escudo o Dash justo al cerrarse) y quita 1 capa.
//  · Sin capas: aturdido 4,5 s (stun_01/02), recibe ×1,5 con tope del 25 % de su vida por ventana; despierta
//    con un empujón inofensivo y recupera las capas (en la Fase 4, romper las 2 lo deja expuesto para siempre).
// Fases: P1 El Soberano (100–75) · P2 Cartógrafo del Vacío (75–45) · P3 Núcleo Desatado (45–20) ·
//        P4 Lienzo en Blanco (20–0). Cada cambio: phase_shift, 1,2 s invulnerable, empujón, sacudida, zoom y cartel.
// Rendimiento: todos los peligros viven en arreglos fijos (pooling); nada se reserva por frame.
import { COLORS, PIGMENT_KEYS, RAINBOW, OUTLINE_W } from '../config.js';
import { LIENZO_CERO as LZ } from '../data/lienzoCero.js';
import { TAU, rand, clamp } from '../utils/math.js';
import { save } from '../storage.js';
import { UPGRADES, maxLevel } from '../upgrades.js';
import { CARDS, run } from '../blessings.js';
import { area } from '../world.js';
import { collideWalls } from '../walls.js';
import { fireInk, INK_ORB, setShotLand } from '../projectiles.js';
import { hurtPlayer } from '../player.js';
import { shieldUp } from '../shield.js';
import { damageEnemy } from '../enemies.js';
import { burst, emit, haptic, hitStop } from '../fx.js';
import { addShake, cameraPunch } from '../camera.js';
import { showBanner } from '../hud.js';
import { shoutText } from '../reactions.js';
import { OUT, floorShadow } from '../render/toon.js';
import { lienzoFrames, loadLienzoFrames, silhouette, LIENZO_PIVOT } from '../assets.js';
import { sfxRoar, sfxCharge, sfxBossShot, sfxShieldBreak, sfxShieldTink, sfxSlam, sfxDash } from '../audio.js';

const G = LZ.guard, PH = LZ.phases;
const GOLD = '#E8C25A', PORCELAIN = '#F4F1FA', VOID = '#2A2342', ERASE = '#F5F3FA';
const ELEM = { red: COLORS.red, cyan: COLORS.cyan, gold: COLORS.gold, violet: COLORS.violet, emerald: COLORS.emerald, mint: COLORS.mint };
const ELEM_NAME = { red: 'ROJO', cyan: 'CIAN', gold: 'ORO', violet: 'VIOLETA', emerald: 'ESMERALDA', mint: 'MENTA' };
const SCALE = 0.94;   // unidades del mundo por píxel del cuadro (el caballero mide ~200 u)

// ---------- Pools ----------
const mk = (n, f) => Array.from({ length: n }, f);
const bolts = mk(32, () => ({ on: false, x: 0, y: 0, a: 0, sp: 0, w: 0, life: 0, dmg: 0 }));          // Abanico de Tinta (curvas)
const cracks = mk(8, () => ({ on: false, x1: 0, y1: 0, x2: 0, y2: 0, tell: 0, tellDur: 1, life: 0 }));  // Grietas de Borrador
const clones = mk(3, () => ({ on: false, t: 0, x: 0, y: 0, fx: 0, fy: 0, frozen: false }));            // Clon de Boceto
const marks = mk(16, () => ({ on: false, x: 0, y: 0, t: 0, dur: 1 }));                                   // Lluvia de Pinceladas
const paint = mk(24, () => ({ on: false, x: 0, y: 0, t: 0, c: '#fff' }));                                // pintura fresca
const flashes = mk(6, () => ({ on: false, x: 0, y: 0, t: 0 }));                                          // detonación en cruz
const trail = mk(40, () => ({ x: 0, y: 0 }));
const cage = { tell: 0, t: 0, x: 0, y: 0, R: 0, a: 0 };                                                    // Jaula de Escudos
const E = LZ.erase, CELLS = E.cols * E.rows;
const L = {
  on: false, foe: null,
  erase: { tell: 0, life: 0, cells: new Uint8Array(CELLS), order: new Uint8Array(CELLS) },
  vortex: { tell: 0, life: 0, a: 0, spin: 0 },
  ring: { tell: 0, life: 0 },
  trailI: 0, trailT: 0, trailN: 0,
  sweep: { a: 0, R: 0, fast: false },
};
let landHooked = false;

export function clearLienzo() {
  for (const p of [bolts, cracks, clones, marks, paint, flashes]) for (const o of p) o.on = false;
  L.erase.tell = L.erase.life = 0; L.vortex.tell = L.vortex.life = 0; L.ring.tell = L.ring.life = 0;
  L.trailN = 0; L.on = false; L.foe = null;
  cage.tell = cage.t = 0;
}

// ---------- Init ----------
export function initLienzo(e) {
  clearLienzo();
  L.on = true; L.foe = e;
  loadLienzoFrames();
  if (!landHooked) { landHooked = true; setShotLand(onShotLand); }
  // La Gran Pelea: vida adaptativa según el Taller y las cartas activas (hasta +45 %)
  e.max = e.hp = Math.round(e.T.hp * (1 + lienzoAdapt()));
  Object.assign(e, {
    lz: true, bs: 'intro', bt: 1.3, tellDur: 1.3, phase: 1, p2: false, invul: true, z: 0,
    layerMax: G.layers, layers: G.layers, layerHp: 1, layerFlash: 0, exposed: false,
    lastC: null, sameN: 0, combo: [], clock: 0, beamCd: 0, guardT: 0,
    absorb: null, absT: LZ.absorb.every, hitsBy: {}, immT: 0,
    stunT: 0, stunDmg: 0, fightT: 0, chain: null, ringT: 0, rec: '',
    cd: { cage: 6, sweep: 2.2, fan: 3.5, cracks: 2, clone: 4.5, dsweep: 6, erase: 1.5, vortex: 5, rain: 3.5, combo: 1.5 },
    drift: 1, swA: 0, rainLeft: 0, rainT: 0, comboT: 0,
  });
  e.combo.length = 0;
}
function setSt(e, s, t) { e.bs = s; e.bt = t; e.tellDur = t; }
function lienzoAdapt() {
  const A = LZ.adapt;
  let lv = 0, mx = 0;
  for (const id in UPGRADES) { lv += save.upgrades?.[id] || 0; mx += maxLevel(id); }
  let cards = 0;
  for (const c of CARDS) cards += run[c.id] || 0;
  return Math.min(A.max, (mx ? lv / mx : 0) * A.upg + Math.min(A.cardsMax, cards * A.perCard));
}
const frac = (e) => e.hp / e.max;
const layerCap = (e) => e.max * (e.phase === 4 ? G.layerHpP4 : G.layerHp);

// ---------- Coraza de Pigmento ----------
function breakLayer(e, why) {
  if (e.layers <= 0 || e.exposed) return;
  e.layers--; e.layerHp = 1; e.layerFlash = 1; e.combo.length = 0; e.sameN = 0;
  const top = e.y - 150;
  for (const c of RAINBOW) burst(e.x, top, c, 4, 380, { size: 5.5 });
  burst(e.x, top, '#ffffff', 1, 0, { kind: 2, size: 260, life: 0.4 });
  sfxShieldBreak(); addShake(0.55); haptic([30, 20, 50]);
  shoutText(e.x, top - 70, why === 'parry' ? '¡PARRY! CAPA ROTA' : why === 'beam' ? '¡EL RAYO ROMPE UNA CAPA!' : why === 'combo' ? '¡TRES COLORES! CAPA ROTA' : '¡CAPA ROTA!', '#FFFFFF', GOLD);
  if (e.layers > 0) return;
  if (e.phase === 4) { e.exposed = true; showBanner('¡LIENZO EXPUESTO!', 'Sin coraza hasta el final', 1.8); }
  startStun(e);
}
function startStun(e) {
  e.stunT = LZ.stun.time; e.stunDmg = 0; e.chain = null;
  setSt(e, 'stunned', LZ.stun.time);
  e.vx *= 0.2; e.vy *= 0.2;
  L.vortex.life = L.vortex.tell = 0;   // el Vórtice se deshace al caer la coraza
  shoutText(e.x, e.y - 260, '¡ATURDIDO!', '#FFFFFF', '#FF9F43');
}
function guardDeflect(e) {
  e.guardT = 0.5;
  e.layerHp = Math.min(1, e.layerHp + G.regen);
  sfxShieldTink();
  burst(e.x, e.y - 110, PORCELAIN, 6, 220, { size: 4, life: 0.3 });
  shoutText(e.x, e.y - 250, '¡REBOTA! CAMBIA DE COLOR', '#FFFFFF', '#8A84A0');
}
function colorOf(o) {
  if (o.beam || o.reaction || o.noPst) return null;
  return o.elem || (o.color === COLORS.mint ? 'mint' : null);
}

// Daño (enemies.js → damageEnemy): devuelve el daño que entra
export function lienzoAbsorb(e, amt, o) {
  if (e.bs === 'shift' || e.bs === 'intro') return 0;
  const c = colorOf(o);
  if (c && e.phase === 1) e.hitsBy[c] = (e.hitsBy[c] || 0) + 1;
  if (c && c === e.absorb) {   // color absorbido: el disparo rebota y la coraza se repara
    e.immT = 1;
    if (e.layers > 0) e.layerHp = Math.min(1, e.layerHp + LZ.absorb.regen);
    if (!o.quiet) { sfxShieldTink(); burst(e.x, e.y - 110, ELEM[c], 4, 200, { size: 3.5, life: 0.25 }); }
    o.numColor = '#8A84A0';
    return 0;
  }
  if (e.stunT > 0) {   // aturdido: ×1,5 con tope por ventana
    const room = Math.max(0, e.max * LZ.stun.cap - e.stunDmg);
    amt = Math.min(amt * LZ.stun.mul, room);
    e.stunDmg += amt;
    o.numColor = '#FF9F43';
    return phaseClamp(e, amt);
  }
  if (e.exposed || e.layers <= 0) return phaseClamp(e, amt);
  if (o.parry) { breakLayer(e, 'parry'); hitStop(0.045); return phaseClamp(e, amt * G.dmgMul); }
  if (o.beam) {
    if (e.beamCd <= 0) { e.beamCd = G.beamCd; breakLayer(e, 'beam'); }
    return phaseClamp(e, amt * G.dmgMul);
  }
  if (c) {
    if (c === e.lastC) e.sameN++; else { e.lastC = c; e.sameN = 1; }
    if (e.sameN >= G.sameMax) { e.sameN = 0; guardDeflect(e); o.numColor = '#8A84A0'; return 0; }
    const C = e.combo;
    for (let i = C.length - 1; i >= 0; i--) if (e.clock - C[i].t > G.comboWin || C[i].c === c) C.splice(i, 1);
    C.push({ c, t: e.clock });
    if (C.length > 3) C.shift();
    if (C.length >= 3) { breakLayer(e, 'combo'); return phaseClamp(e, amt * G.dmgMul); }
  }
  e.layerHp -= amt / layerCap(e);
  if (e.layerHp <= 0) breakLayer(e, 'chip');
  o.numColor ||= '#C9C3DA';
  return phaseClamp(e, amt * G.dmgMul);
}
// Nunca salta una fase entera de un golpe: se queda justo bajo el umbral y cambia de fase
function phaseClamp(e, amt) {
  const next = PH[e.phase];
  if (!next) return amt;
  const floor = next.at * e.max;   // exacto en el umbral (bossGates.js descarta el exceso)
  return e.hp - amt < floor ? Math.max(0, e.hp - floor) : amt;
}

// ---------- Cambio de fase ----------
function phaseShift(e, n, pl) {
  e.phase = n; e.p2 = n >= 2; e.invul = true; e.stunT = 0; e.chain = null;
  setSt(e, 'shift', LZ.shift.invul);
  e.layerMax = n === 4 ? G.layersP4 : G.layers;
  if (!e.exposed) { e.layers = e.layerMax; e.layerHp = 1; }
  e.combo.length = 0; e.sameN = 0;
  e.absorb = null; e.absT = n === 4 ? 0.8 : LZ.absorb.every;
  L.vortex.life = L.vortex.tell = 0;
  sfxRoar(); addShake(1); cameraPunch(1.1); haptic([60, 40, 60]);
  burst(e.x, e.y - 120, GOLD, 26, 460, { size: 6, life: 0.7 });
  burst(e.x, e.y - 120, '#ffffff', 1, 0, { kind: 2, size: 360, life: 0.45 });
  push(e, pl, LZ.shift.push, 360);
  const P = PH[n - 1];
  showBanner(`FASE ${n} · ${P.name}`, P.sub, 1.9);
}
function push(e, pl, f, R) {
  const dx = pl.x - e.x, dy = pl.y - e.y, d = Math.hypot(dx, dy) || 1;
  if (d < R && !pl.dead) { pl.vx += (dx / d) * f; pl.vy += (dy / d) * f; }
}

// ---------- Ataques ----------
function strikeSweep(e, pl) {
  const S = LZ.sweep, dx = pl.x - e.x, dy = pl.y - e.y, d = Math.hypot(dx, dy) || 1;
  const inside = d < S.R + pl.r * 0.5 && (dx * Math.cos(e.swA) + dy * Math.sin(e.swA)) / d > -0.05;
  burst(e.x + Math.cos(e.swA) * S.R * 0.6, e.y + Math.sin(e.swA) * S.R * 0.6, PORCELAIN, 14, 360, { size: 5, life: 0.4 });
  for (let i = 0; i < 6; i++) { const a = e.swA - Math.PI / 2 + (i / 5) * Math.PI; emit(e.x + Math.cos(a) * S.R * 0.85, e.y + Math.sin(a) * S.R * 0.6, RAINBOW[i], { vx: Math.cos(a) * 120, vy: Math.sin(a) * 120, life: 0.35, size: 6, drag: 3 }); }
  sfxSlam(); addShake(0.5);
  if (!inside || pl.dead) return;
  const blocking = shieldUp();
  if (pl.dashT > 0 || blocking) {   // ¡parry perfecto!
    if (blocking) hurtPlayer(S.dmg, dx / d, dy / d, 1);   // la cúpula estalla en su pulso
    parryPulse(e, pl);
    return;
  }
  hurtPlayer(S.dmg, dx / d, dy / d, 2.2);
}
function parryPulse(e, pl) {
  hitStop(0.045);
  breakLayer(e, 'parry');
  for (let i = 0; i < 8; i++) { const k = i / 8; emit(pl.x + (e.x - pl.x) * k, pl.y - 30 + (e.y - 110 - pl.y + 30) * k, '#FFFFFF', { vx: 0, vy: -20, life: 0.35, size: 7, drag: 2, kind: 1 }); }
  burst(pl.x, pl.y - 30, '#ffffff', 1, 0, { kind: 2, size: 160, life: 0.3 });
  damageEnemy(e, 24, (e.x - pl.x) > 0 ? 1 : -1, 0, { color: '#FFFFFF', numColor: '#FFFFFF', noPst: true, quiet: true });
}
function fan(e, pl) {
  const F = LZ.fan, a0 = Math.atan2(pl.y - (e.y - 90), pl.x - e.x);
  const ox = e.x + e.face * 40, oy = e.y - 90, react = (Math.random() * F.n) | 0;
  for (let i = 0; i < F.n; i++) {
    const k = i / (F.n - 1) - 0.5, a = a0 + k * F.spread;
    if (i === react) { fireInk(ox, oy, Math.cos(a), Math.sin(a), F.speed * 1.05, F.dmg, INK_ORB); continue; }   // reactiva: trágala con Dash
    const b = bolts.find((q) => !q.on);
    if (!b) break;
    Object.assign(b, { on: true, x: ox, y: oy, a: a - k * F.curve * 0.6, sp: F.speed, w: k * F.curve, life: 3.2, dmg: F.dmg });
  }
  sfxBossShot();
}
function spawnCracks(pl) {
  const C = LZ.cracks;
  for (let i = 0; i < C.n; i++) {
    const s = cracks.find((q) => !q.on);
    if (!s) return;
    const a = rand(0, Math.PI) + i * (Math.PI / C.n), cx = pl.x + rand(-80, 80), cy = pl.y + rand(-60, 60), R = 1500;
    Object.assign(s, { on: true, x1: cx - Math.cos(a) * R, y1: cy - Math.sin(a) * R, x2: cx + Math.cos(a) * R, y2: cy + Math.sin(a) * R, tell: C.tell, tellDur: C.tell, life: C.life });
  }
  sfxCharge(false);
}
// mir: Clon Espejo (P4) — repite tu camino reflejado alrededor del jefe (ángulo opuesto)
const mirX = (x) => (L.foe ? clamp(2 * L.foe.x - x, area.wall + 40, area.w - area.wall - 40) : x);
const mirY = (y) => (L.foe ? clamp(2 * L.foe.y - y, area.wall + 40, area.h - area.wall - 40) : y);
function spawnClone(pl, mir = false) {
  const c = clones.find((q) => !q.on);
  if (!c) return;
  Object.assign(c, { on: true, t: 0, x: mir ? mirX(pl.x) : pl.x, y: mir ? mirY(pl.y) : pl.y, frozen: false, mir });
  burst(pl.x, pl.y - 30, PORCELAIN, 10, 200, { size: 4.5, life: 0.4 });
  shoutText(pl.x, pl.y - 120, '¡CLON DE BOCETO!', '#FFFFFF', '#8A84A0');
}
function ringShot(e) {
  const D = LZ.dsweep, a0 = rand(0, TAU);
  for (let i = 0; i < D.ringN; i++) { const a = a0 + (i / D.ringN) * TAU; fireInk(e.x + Math.cos(a) * e.r, e.y - 40 + Math.sin(a) * e.r * 0.6, Math.cos(a), Math.sin(a), D.ringSpeed, D.dmg, 0); }
  sfxBossShot();
}
function startErase() {
  const X = L.erase, n = Math.round(CELLS * E.frac);
  for (let i = 0; i < CELLS; i++) X.order[i] = i;
  for (let i = CELLS - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0, t = X.order[i]; X.order[i] = X.order[j]; X.order[j] = t; }
  X.cells.fill(0);
  for (let i = 0; i < n; i++) X.cells[X.order[i]] = 1;
  X.tell = E.tell; X.life = E.life;
  showBanner('¡BORRADO MASIVO!', 'Dispara al suelo: tu pintura fresca te protege', 1.6);
  sfxCharge(true);
}
function onShotLand(x, y, color) {   // projectiles.js: una gota de Kromi cae al suelo → pintura fresca (solo con el Borrado)
  if (!L.on || (L.erase.life <= 0 && L.erase.tell <= 0)) return;
  const p = paint.find((q) => !q.on) || paint.reduce((a, b) => (a.t < b.t ? a : b));
  Object.assign(p, { on: true, x, y, t: E.paintLife, c: color || COLORS.mint });
}
const cellW = () => (area.w - area.wall * 2) / E.cols, cellH = () => (area.h - area.wall * 2) / E.rows;
function erasedAt(x, y) {
  const cx = Math.floor((x - area.wall) / cellW()), cy = Math.floor((y - area.wall) / cellH());
  if (cx < 0 || cy < 0 || cx >= E.cols || cy >= E.rows || !L.erase.cells[cy * E.cols + cx]) return false;
  for (const p of paint) if (p.on && (p.x - x) ** 2 + ((p.y - y) * 1.4) ** 2 < E.paintR * E.paintR) return false;
  return true;
}
function startVortex(e, fast) {
  const V = LZ.vortex;
  L.vortex.tell = V.tell; L.vortex.life = V.life; L.vortex.a = rand(0, TAU); L.vortex.spin = (fast ? V.spinP4 : V.spin) * (e.phase === 4 ? V.p4Mul : 1);
  setSt(e, 'vortexTell', V.tell);
  sfxCharge(true);
}
function rainMark(pl, i) {
  const m = marks.find((q) => !q.on);
  if (!m) return;
  const R = LZ.rain, a = rand(0, TAU), d = i === 0 ? 0 : rand(40, 220);
  m.on = true; m.x = clamp(pl.x + Math.cos(a) * d + pl.vx * 0.25, area.wall + 40, area.w - area.wall - 40);
  m.y = clamp(pl.y + Math.sin(a) * d * 0.7 + pl.vy * 0.25, area.wall + 40, area.h - area.wall - 40);
  m.t = m.dur = R.mark;
}

// Jaula de Escudos: 4 escudos de porcelana rodean a Kromi y se cierran. Parry (Escudo o Dash justo al
// cerrarse) la rompe y quita 1 capa de Coraza; si no, golpe fuerte. Se esquiva saliendo antes de que cierre.
function startCage(e, pl) {
  const C = LZ.cage;
  cage.tell = C.tell; cage.t = C.time; cage.x = pl.x; cage.y = pl.y; cage.R = C.R0; cage.a = rand(0, TAU);
  setSt(e, 'cageCast', C.tell + 0.4);
  showBanner('¡JAULA DE ESCUDOS!', 'Sal antes de que cierre o haz Parry al cerrarse', 1.4);
  sfxCharge(false);
}
function updateCage(e, dt, pl) {
  const C = LZ.cage;
  if (cage.tell > 0) { cage.tell -= dt; return; }
  if (cage.t <= 0) return;
  cage.t -= dt; cage.a += dt * 1.6;
  cage.R = C.hitR + (C.R0 - C.hitR) * Math.max(0, cage.t / C.time);
  if (cage.t > 0) return;
  burst(cage.x, cage.y - 20, PORCELAIN, 18, 360, { size: 5, life: 0.45 }); addShake(0.45); sfxSlam();
  if (pl.dead || (pl.x - cage.x) ** 2 + (pl.y - cage.y) ** 2 > (C.hitR + 40) ** 2) return;
  if (pl.dashT > 0 || shieldUp()) { shoutText(cage.x, cage.y - 140, '¡JAULA ROTA!', '#FFFFFF', GOLD); parryPulse(e, pl); return; }
  hurtPlayer(C.dmg, 0, 0, 1.4);
}

// Panel DEV: empezar directo en una fase (frac = vida inicial; 0.74 → F2, 0.44 → F3, 0.19 → F4)
export function devLienzoPhase(e, f) {
  e.hp = Math.round(e.max * f);
  let n = 1;
  while (PH[n] && f <= PH[n].at) n++;
  if (n > 1) { e.phase = n; e.p2 = true; e.layerMax = n === 4 ? G.layersP4 : G.layers; e.layers = e.layerMax; e.absT = n === 4 ? 0.8 : LZ.absorb.every; e.cd.vortex = 1.5; e.cd.combo = 3; e.cd.erase = 2.5; }
}

// ---------- Update ----------
export function updateLienzo(e, dt, pl) {
  const T = e.T;
  e.bt -= dt; e.clock += dt;
  if (e.bs !== 'intro') e.fightT += dt;
  e.beamCd = Math.max(0, e.beamCd - dt);
  e.guardT = Math.max(0, e.guardT - dt);
  e.immT = Math.max(0, e.immT - dt * 3);
  e.layerFlash = Math.max(0, e.layerFlash - dt * 2);
  const dx = pl.x - e.x, dy = pl.y - e.y, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d;
  const slowK = e.frozen > 0 ? 0.35 : e.slow > 0 ? 0.6 : 1;
  let tx = 0, ty = 0;

  // Camino de Kromi (el Clon lo repite con 0,6 s de retraso)
  if ((L.trailT -= dt) <= 0) { L.trailT = 0.04; L.trailI = (L.trailI + 1) % trail.length; trail[L.trailI].x = pl.x; trail[L.trailI].y = pl.y; L.trailN = Math.min(trail.length, L.trailN + 1); }

  // Cambio de fase en el umbral (nunca durante otro cambio)
  const next = PH[e.phase];
  if (next && frac(e) <= next.at && e.bs !== 'shift' && e.bs !== 'intro') phaseShift(e, e.phase + 1, pl);

  // Absorción de color: P1 el más usado cada 7 s · P4 rota cada 5 s
  if ((e.phase === 1 || e.phase === 4) && e.bs !== 'intro' && e.bs !== 'shift' && (e.absT -= dt) <= 0) {
    let best = null;
    if (e.phase === 1) { let n = 0; for (const k in e.hitsBy) if (e.hitsBy[k] > n) { n = e.hitsBy[k]; best = k; } for (const k in e.hitsBy) e.hitsBy[k] = 0; }
    else { const keys = PIGMENT_KEYS.length ? PIGMENT_KEYS : ['red', 'cyan', 'gold']; best = keys[(keys.indexOf(e.absorb) + 1) % keys.length]; }
    e.absorb = best || PIGMENT_KEYS[(Math.random() * PIGMENT_KEYS.length) | 0] || null;
    e.absT = e.phase === 4 ? LZ.absorb.everyP4 : LZ.absorb.every;
    if (e.absorb) { e.guardT = 0.5; burst(e.x, e.y - 120, ELEM[e.absorb], 16, 300, { size: 5 }); shoutText(e.x, e.y - 270, `¡ABSORBE EL ${ELEM_NAME[e.absorb]}!`, '#FFFFFF', ELEM[e.absorb]); }
  }

  const cd = e.cd;
  switch (e.bs) {
    case 'intro': case 'shift':
      e.hit = Math.max(e.hit, 0.3 + 0.3 * Math.sin(e.bt * 30));
      if (e.bt <= 0) { e.invul = false; setSt(e, 'walk', 0); }
      break;
    case 'walk': {
      const want = d > 430 ? 1 : d < 280 ? -1 : 0;
      tx = (nx * want - ny * e.drift * 0.55) * T.speed * slowK; ty = (ny * want + nx * e.drift * 0.55) * T.speed * slowK;
      if (Math.random() < dt * 0.3) e.drift = -e.drift;
      for (const k in cd) cd[k] -= dt;
      chooseAttack(e, pl, d);
      break;
    }
    case 'sweepTell':
      if (e.bt > e.tellDur * 0.35) e.swA = Math.atan2(ny, nx);   // apunta hasta el último tercio del aviso
      if (e.bt <= 0) { strikeSweep(e, pl); setSt(e, 'sweep', 0.3); if (e.chain === 'ring') { e.ringT = LZ.dsweep.gap; } }
      break;
    case 'sweep':
      if (e.bt <= 0) { e.rec = 'sweep'; setSt(e, 'recover', 0.45 * LZ.pace); }
      break;
    case 'fanTell':
      if (e.bt <= 0) { fan(e, pl); e.rec = 'fan'; setSt(e, 'recover', 0.5 * LZ.pace); }
      break;
    case 'crackTell':
      if (e.bt <= 0) { addShake(0.4); sfxSlam(); e.rec = 'crack'; setSt(e, 'recover', 0.4 * LZ.pace); }
      break;
    case 'cloneCast': case 'rainCast':
      if (e.bs === 'rainCast' && e.rainLeft > 0 && (e.rainT -= dt) <= 0) { rainMark(pl, LZ.rain.n - e.rainLeft); e.rainLeft--; e.rainT = LZ.rain.gap; }
      if (e.bt <= 0) setSt(e, 'walk', 0);
      break;
    case 'cageCast':
      if (e.bt <= 0) setSt(e, 'walk', 0);
      break;
    case 'eraseTell':
      if (e.bt <= 0) { e.rec = 'erase'; setSt(e, 'recover', 0.8 * LZ.pace); }
      break;
    case 'vortexTell':
      if (e.bt <= 0) { setSt(e, 'vortex', LZ.vortex.life); addShake(0.5); sfxDash(); }
      break;
    case 'vortex':
      if (!pl.dead) { const k = LZ.vortex.pull * dt; pl.vx -= nx * k * 6; pl.vy -= ny * k * 6; }
      if (e.bt <= 0 || L.vortex.life <= 0) { L.vortex.life = 0; e.rec = 'vortex'; setSt(e, 'recover', 0.6 * LZ.pace); }
      break;
    case 'combo':   // Combo Final: anillo exterior apagado → clon → barrido rápido → vórtice acelerado
      if (e.comboT > 0 && (e.comboT -= dt) <= 0) { spawnClone(pl); spawnClone(pl, true); }   // 2 clones en ángulos opuestos
      if (e.bt <= 0) { e.chain = 'vortex'; e.swA = Math.atan2(ny, nx); L.sweep.fast = true; setSt(e, 'sweepTell', LZ.sweep.fastTell); sfxCharge(false); }
      break;
    case 'stunned':
      e.stunT = Math.max(0, e.bt);
      if (e.bt <= 0) wake(e, pl);
      break;
    case 'wake':
      if (e.bt <= 0) setSt(e, 'walk', 0);
      break;
    case 'recover':
      if (e.ringT > 0 && (e.ringT -= dt) <= 0) ringShot(e);
      if (e.bt <= 0) {
        const ch = e.chain;
        e.chain = null; L.sweep.fast = false;
        if (ch === 'vortex') startVortex(e, true);
        else setSt(e, 'walk', 0);
      }
      break;
  }
  updateHazards(e, dt, pl);
  updateCage(e, dt, pl);

  // Movimiento
  if (e.bs !== 'walk') tx = ty = 0;
  const k = 1 - Math.exp(-T.accel * dt);
  e.vx += (tx - e.vx) * k; e.vy += (ty - e.vy) * k;
  e.x += e.vx * dt; e.y += e.vy * dt;
  e.x = clamp(e.x, area.wall + 70, area.w - area.wall - 70);
  e.y = clamp(e.y, area.wall + 330, area.h - area.wall - 50);   // la cabeza (≈ 200 u) nunca sale por arriba
  collideWalls(e, 0, e.r * 0.8);
  if (e.atkCd <= 0 && !pl.dead && e.bs !== 'stunned' && d < e.r + pl.r + 6) { if (hurtPlayer(T.dmg, nx, ny, 2)) e.atkCd = 1; }
  if (e.bs === 'sweepTell' || e.bs === 'sweep') e.face = Math.cos(e.swA) >= 0 ? 1 : -1;
  else if (Math.abs(dx) > 16 && e.bs !== 'stunned') e.face = dx > 0 ? 1 : -1;
}

function chooseAttack(e, pl, d) {
  const cd = e.cd, P = e.phase;
  const sweep = (chain = null) => { if (P === 2 || P === 3) spawnClone(pl); e.chain = chain; e.swA = Math.atan2(pl.y - e.y, pl.x - e.x); setSt(e, 'sweepTell', LZ.sweep.tell); sfxCharge(false); };
  if (P === 4 && cd.combo <= 0) {
    cd.combo = LZ.combo.cd;
    L.ring.tell = LZ.ring.tell; L.ring.life = 7.5;
    e.comboT = 0.6; setSt(e, 'combo', 1.2);
    showBanner('¡COMBO FINAL!', 'El borde se apaga: ¡quédate dentro!', 1.6);
    sfxCharge(true);
    return;
  }
  if ((P === 1 || P === 3) && cd.cage <= 0 && d < 700 && cage.t <= 0) { cd.cage = LZ.cage.cd; startCage(e, pl); return; }
  if (P === 3 && cd.erase <= 0) { cd.erase = E.cd; startErase(); setSt(e, 'eraseTell', E.tell); return; }
  if (P >= 3 && cd.vortex <= 0 && L.vortex.life <= 0) { cd.vortex = LZ.vortex.cd; startVortex(e, false); return; }
  if (P === 2 && cd.clone <= 0) { cd.clone = LZ.clone.cd; spawnClone(pl); setSt(e, 'cloneCast', 0.6); return; }
  if (P === 2 && cd.cracks <= 0) { cd.cracks = LZ.cracks.cd; spawnCracks(pl); setSt(e, 'crackTell', LZ.cracks.tell); return; }
  if (P === 2 && cd.dsweep <= 0 && d < 520) { cd.dsweep = LZ.dsweep.cd; cd.sweep = Math.max(cd.sweep, 2); sweep('ring'); return; }
  if (P >= 3 && cd.rain <= 0) { cd.rain = LZ.rain.cd * (P === 4 ? 0.8 : 1); e.rainLeft = LZ.rain.n; e.rainT = 0; setSt(e, 'rainCast', LZ.rain.n * LZ.rain.gap + 0.4); sfxCharge(false); return; }
  if (P !== 2 && cd.sweep <= 0 && d < 440) { cd.sweep = LZ.sweep.cd * (P === 4 ? 0.75 : 1); sweep(); return; }
  if (cd.fan <= 0 && d < 900) { cd.fan = LZ.fan.cd * (P === 2 ? 1.4 : 1); setSt(e, 'fanTell', LZ.fan.tell); sfxCharge(false); }
}

function wake(e, pl) {
  e.stunT = 0;
  if (!e.exposed) { e.layers = e.layerMax; e.layerHp = 1; e.combo.length = 0; e.sameN = 0; }
  push(e, pl, LZ.stun.push, 340);   // empujón inofensivo
  burst(e.x, e.y - 100, PORCELAIN, 18, 360, { size: 5, life: 0.5 });
  burst(e.x, e.y - 60, '#ffffff', 1, 0, { kind: 2, size: 300, life: 0.35 });
  addShake(0.4);
  if (!e.exposed) shoutText(e.x, e.y - 260, '¡CORAZA RESTAURADA!', '#FFFFFF', GOLD);
  setSt(e, 'wake', 0.5);
}

function segHit(px, py, x1, y1, x2, y2, R) {
  const vx = x2 - x1, vy = y2 - y1, L2 = vx * vx + vy * vy || 1;
  const t = clamp(((px - x1) * vx + (py - y1) * vy) / L2, 0, 1), qx = x1 + vx * t - px, qy = y1 + vy * t - py;
  return qx * qx + qy * qy < R * R;
}

function updateHazards(e, dt, pl) {
  const live = !pl.dead;
  // Abanico de Tinta: trayectorias curvas
  for (const b of bolts) {
    if (!b.on) continue;
    b.life -= dt; b.a += b.w * dt; b.x += Math.cos(b.a) * b.sp * dt; b.y += Math.sin(b.a) * b.sp * dt;
    if (Math.random() < 0.3) emit(b.x, b.y, COLORS.ink, { vx: rand(-20, 20), vy: rand(-20, 20), life: 0.3, size: 3, drag: 4 });
    if (b.life <= 0 || b.x < area.wall || b.y < area.wall || b.x > area.w - area.wall || b.y > area.h - area.wall) { b.on = false; continue; }
    if (live && (pl.x - b.x) ** 2 + (pl.y - b.y) ** 2 < (pl.r * 0.8 + 10) ** 2) { b.on = false; hurtPlayer(b.dmg, Math.cos(b.a), Math.sin(b.a), 1.2); burst(b.x, b.y, COLORS.ink, 6, 140, { size: 3.5 }); }
  }
  // Grietas de Borrador
  for (const c of cracks) {
    if (!c.on) continue;
    if (c.tell > 0) { c.tell -= dt; if (c.tell <= 0) { addShake(0.25); burst((c.x1 + c.x2) / 2, (c.y1 + c.y2) / 2, ERASE, 10, 260, { size: 4 }); } continue; }
    c.life -= dt;
    if (c.life <= 0) { c.on = false; continue; }
    if (live && segHit(pl.x, pl.y, c.x1, c.y1, c.x2, c.y2, LZ.cracks.w / 2 + pl.r * 0.5)) hurtPlayer(LZ.cracks.dmg, 0, 0, 0.6);
  }
  // Clon de Boceto: repite tu camino con retraso y detona en cruz
  const C = LZ.clone, back = Math.round(C.delay / 0.04);
  for (const c of clones) {
    if (!c.on) continue;
    c.t += dt;
    if (!c.frozen) {
      if (c.t >= C.life - C.crossTell) { c.frozen = true; sfxCharge(false); }
      else if (L.trailN > back) {
        const s = trail[(L.trailI - back + trail.length * 4) % trail.length], sx = c.mir ? mirX(s.x) : s.x, sy = c.mir ? mirY(s.y) : s.y;
        c.x += (sx - c.x) * Math.min(1, dt * 14); c.y += (sy - c.y) * Math.min(1, dt * 14);
      }
    }
    if (c.t >= C.life) {
      c.on = false;
      const f = flashes.find((q) => !q.on); if (f) Object.assign(f, { on: true, x: c.x, y: c.y, t: 0.3 });
      burst(c.x, c.y - 30, PORCELAIN, 18, 380, { size: 5.5, life: 0.5 });
      addShake(0.5); sfxSlam();
      const ax = Math.abs(pl.x - c.x), ay = Math.abs(pl.y - c.y);
      if (live && ((ax < C.w / 2 + pl.r * 0.5 && ay < C.len) || (ay < C.w / 2 + pl.r * 0.5 && ax < C.len))) hurtPlayer(C.dmg, Math.sign(pl.x - c.x) || 1, 0, 1.6);
    }
  }
  for (const f of flashes) if (f.on && (f.t -= dt) <= 0) f.on = false;
  // Borrado Masivo
  const X = L.erase;
  if (X.tell > 0) { X.tell -= dt; if (X.tell <= 0) { addShake(0.6); sfxSlam(); } }
  else if (X.life > 0) { X.life -= dt; if (live && erasedAt(pl.x, pl.y)) hurtPlayer(E.dmg, 0, 0, 0.4); }
  for (const p of paint) if (p.on && (p.t -= dt) <= 0) p.on = false;
  // Vórtice de Color: 4 brazos láser giratorios
  const V = L.vortex;
  if (V.tell > 0) V.tell -= dt;
  else if (V.life > 0) {
    V.life -= dt; V.a += V.spin * dt;
    if (live) for (let i = 0; i < LZ.vortex.arms; i++) {
      const a = V.a + (i / LZ.vortex.arms) * TAU, ox = e.x, oy = e.y - 40;
      if (segHit(pl.x, pl.y - 20, ox, oy, ox + Math.cos(a) * LZ.vortex.len, oy + Math.sin(a) * LZ.vortex.len * 0.75, LZ.vortex.w / 2 + pl.r * 0.5)) { hurtPlayer(LZ.vortex.dmg, Math.cos(a + Math.PI / 2), Math.sin(a + Math.PI / 2), 1.4); break; }
    }
  }
  // Lluvia de Pinceladas
  for (const m of marks) {
    if (!m.on || (m.t -= dt) > 0) continue;
    m.on = false;
    burst(m.x, m.y - 10, RAINBOW[(Math.random() * RAINBOW.length) | 0], 10, 260, { size: 5, life: 0.4 });
    burst(m.x, m.y, '#ffffff', 1, 0, { kind: 2, size: LZ.rain.R * 2, life: 0.25 });
    if (live && (pl.x - m.x) ** 2 + ((pl.y - m.y) * 1.3) ** 2 < (LZ.rain.R + pl.r * 0.4) ** 2) hurtPlayer(LZ.rain.dmg, pl.x - m.x > 0 ? 1 : -1, 0, 1.2);
  }
  // Anillo exterior apagado (Combo Final)
  const R = L.ring;
  if (R.tell > 0) R.tell -= dt;
  else if (R.life > 0) {
    R.life -= dt;
    const b = LZ.ring.band;
    if (live && (pl.x < area.wall + b || pl.x > area.w - area.wall - b || pl.y < area.wall + b || pl.y > area.h - area.wall - b)) hurtPlayer(LZ.ring.dmg, 0, 0, 0.5);
  }
}

// ---------- HUD ----------
// "capas/máx|fracción de la capa actual|c1,c2,c3|absorbido|estado" (texto: el HUD solo repinta si cambia)
export function lienzoGuardKey(e) {
  if (!e?.alive) return null;
  const nodes = [0, 1, 2].map((i) => e.combo[i]?.c || '').join(',');
  const st = e.exposed ? 'x' : e.stunT > 0 ? 's' : '';
  return `${e.layers}/${e.layerMax}|${e.layers > 0 ? Math.max(0, e.layerHp).toFixed(2) : 0}|${nodes}|${e.absorb || ''}|${st}`;
}
export const lienzoTime = (e) => e?.fightT || 0;

// ---------- Dibujo ----------
const FPS = { idle: 5, vortex: 9, stun: 3 };
function pose(e, time) {
  if (!e.alive) return ['phase_shift', 3];
  const k = e.tellDur > 0 ? 1 - Math.max(0, e.bt) / e.tellDur : 1;
  if (e.guardT > 0 && (e.bs === 'walk' || e.bs === 'recover')) return ['guard', Math.min(2, ((1 - e.guardT / 0.5) * 3) | 0)];
  switch (e.bs) {
    case 'intro': return ['phase_shift', ((time * 6) | 0) % 4];
    case 'shift': return ['phase_shift', Math.min(3, (k * 4) | 0)];
    case 'stunned': return ['stun', ((time * FPS.stun) | 0) % 2];
    case 'wake': return ['guard', 2];
    case 'sweepTell': return ['sweep', k < 0.5 ? 0 : 1];
    case 'sweep': return ['sweep', 2];
    case 'fanTell': return ['erase', 0];
    case 'crackTell': return ['erase', k < 0.6 ? 0 : 1];
    case 'eraseTell': return ['erase', k < 0.5 ? 0 : 1];
    case 'cloneCast': case 'combo': return ['phase_shift', k < 0.5 ? 1 : 2];
    case 'rainCast': return ['vortex', 2];
    case 'cageCast': return ['guard', k < 0.5 ? 0 : 1];
    case 'vortexTell': return ['vortex', 0];
    case 'vortex': return ['vortex', ((time * FPS.vortex) | 0) % 4];
    case 'recover':
      if (e.rec === 'sweep') return ['sweep', 3];
      if (e.rec === 'fan') return ['erase', 2];
      if (e.rec === 'crack' || e.rec === 'erase') return ['erase', 1];
      if (e.rec === 'vortex') return ['vortex', 3];
  }
  return ['idle', ((time * FPS.idle) | 0) % 4];
}

export function drawLienzoShadow(ctx, e) {
  const a = e.alive ? 1 : e.an.alpha;
  floorShadow(ctx, e.x, e.y + e.r * e.T.base, e.r * 1.25 * a, e.r * 0.34 * a);
}

export function drawLienzo(ctx, e, time) {
  const [anim, i] = pose(e, time);
  const list = lienzoFrames[anim] || lienzoFrames.idle, fr = list?.[Math.min(i, list.length - 1)];
  const by = e.y + e.r * e.T.base;
  const g = e.alive ? Math.max(0.01, Math.min(1, e.grow * 1.2)) : 1;
  const A0 = e.alive ? 1 : Math.max(0, e.an.alpha);
  const sx = g * (1 + 0.05 * e.hit), sy = g * (1 - 0.04 * e.hit);
  ctx.save();
  ctx.translate(e.x, by);
  ctx.scale(e.face * sx, sy);
  ctx.globalAlpha = A0;
  if (fr) {
    const P = LIENZO_PIVOT, W = fr.w * SCALE, H = fr.h * SCALE, X = -P.x * SCALE, Y = -P.y * SCALE;
    ctx.drawImage(fr.cv, X, Y, W, H);
    const tell = /Tell$/.test(e.bs) ? 0.25 + 0.25 * Math.sin(time * 18) : 0;
    if (tell > 0) { ctx.globalAlpha = A0 * tell; ctx.drawImage(silhouette(fr, '#FF4FA3'), X, Y, W, H); }
    if (e.immT > 0 && e.absorb) { ctx.globalAlpha = A0 * e.immT * 0.45; ctx.drawImage(silhouette(fr, ELEM[e.absorb]), X, Y, W, H); }
    if (e.flash > 0) { ctx.globalAlpha = A0 * Math.min(1, e.flash * 1.1); ctx.drawImage(silhouette(fr, '#ffffff'), X, Y, W, H); }
  } else drawFallback(ctx, e);
  ctx.restore();
}
// Respaldo procedural (si faltan los cuadros): caballero de porcelana con halo dorado
function drawFallback(ctx, e) {
  ctx.lineWidth = OUTLINE_W; ctx.strokeStyle = OUT; ctx.lineJoin = 'round';
  ctx.fillStyle = VOID;
  ctx.beginPath(); ctx.moveTo(-60, 0); ctx.lineTo(-40, -120); ctx.lineTo(40, -120); ctx.lineTo(60, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = PORCELAIN;
  ctx.beginPath(); ctx.ellipse(0, -140, 44, 50, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0, -205, 28, 32, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(0, -215, 42, 0, TAU); ctx.stroke();
  ctx.fillStyle = '#29C5F6';
  ctx.fillRect(-14, -210, 9, 5); ctx.fillRect(5, -210, 9, 5);
}

// Suelo: avisos y zonas (antes de las entidades)
export function drawLienzoGround(ctx, e, time) {
  if (!L.on) return;
  // Sello del lienzo en el centro de la arena
  ctx.save();
  ctx.translate(area.w / 2, area.h / 2 + 30); ctx.scale(1, 0.55);
  ctx.strokeStyle = 'rgba(232,194,90,0.22)'; ctx.lineWidth = 4; ctx.setLineDash([22, 14]); ctx.lineDashOffset = -time * 12;
  ctx.beginPath(); ctx.arc(0, 0, 300, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  ctx.restore();
  // Borrado Masivo
  const X = L.erase, cw = cellW(), ch = cellH();
  if (X.tell > 0 || X.life > 0) {
    const warn = X.tell > 0;
    ctx.save();
    for (let i = 0; i < CELLS; i++) {
      if (!X.cells[i]) continue;
      const x = area.wall + (i % E.cols) * cw, y = area.wall + ((i / E.cols) | 0) * ch;
      if (warn) {
        ctx.globalAlpha = 0.25 + 0.25 * Math.sin(time * 16);
        ctx.fillStyle = ERASE; ctx.fillRect(x + 4, y + 4, cw - 8, ch - 8);
        ctx.globalAlpha = 0.9; ctx.strokeStyle = '#FF4D6D'; ctx.lineWidth = 3; ctx.setLineDash([12, 8]); ctx.strokeRect(x + 6, y + 6, cw - 12, ch - 12); ctx.setLineDash([]);
      } else {
        ctx.globalAlpha = 0.62; ctx.fillStyle = ERASE; ctx.fillRect(x, y, cw, ch);
        ctx.globalAlpha = 0.35; ctx.strokeStyle = OUT; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x + cw * 0.2, y + ch * 0.3); ctx.lineTo(x + cw * 0.8, y + ch * 0.7); ctx.stroke();
      }
    }
    ctx.restore();
  }
  for (const p of paint) {   // pintura fresca: islas seguras
    if (!p.on) continue;
    ctx.save();
    ctx.globalAlpha = Math.min(1, p.t / 0.6) * 0.85;
    ctx.translate(p.x, p.y); ctx.scale(1, 0.72);
    ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(0, 0, E.paintR, 0, TAU); ctx.fill();
    ctx.lineWidth = OUTLINE_W; ctx.strokeStyle = OUT; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.ellipse(-E.paintR * 0.3, -E.paintR * 0.35, E.paintR * 0.35, E.paintR * 0.14, -0.3, 0, TAU); ctx.fill();
    ctx.restore();
  }
  // Grietas
  for (const c of cracks) {
    if (!c.on) continue;
    ctx.save();
    if (c.tell > 0) {
      ctx.globalAlpha = 0.5 + 0.4 * Math.sin(time * 20); ctx.strokeStyle = '#FF4D6D'; ctx.lineWidth = 4; ctx.setLineDash([18, 12]); ctx.lineDashOffset = -time * 90;
      ctx.beginPath(); ctx.moveTo(c.x1, c.y1); ctx.lineTo(c.x2, c.y2); ctx.stroke();
    } else {
      const a = Math.min(1, c.life / 0.4);
      ctx.globalAlpha = a; ctx.lineCap = 'round';
      ctx.strokeStyle = OUT; ctx.lineWidth = LZ.cracks.w + 7; ctx.beginPath(); ctx.moveTo(c.x1, c.y1); ctx.lineTo(c.x2, c.y2); ctx.stroke();
      ctx.strokeStyle = ERASE; ctx.lineWidth = LZ.cracks.w; ctx.stroke();
      ctx.strokeStyle = 'rgba(155,93,229,0.5)'; ctx.lineWidth = 4; ctx.stroke();
    }
    ctx.restore();
  }
  // Barrido Prismático: abanico de 180°
  if (e?.alive && e.bs === 'sweepTell') {
    const k = 1 - Math.max(0, e.bt) / e.tellDur, R = LZ.sweep.R;
    ctx.save();
    ctx.translate(e.x, e.y); ctx.scale(1, 0.75);
    ctx.fillStyle = `rgba(255,79,163,${0.12 + 0.22 * k})`;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, e.swA - Math.PI / 2, e.swA + Math.PI / 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = `rgba(255,255,255,${0.25 * k})`;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R * k, e.swA - Math.PI / 2, e.swA + Math.PI / 2); ctx.closePath(); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = '#FF4FA3'; ctx.setLineDash([16, 10]); ctx.lineDashOffset = -time * 80;
    ctx.beginPath(); ctx.arc(0, 0, R, e.swA - Math.PI / 2, e.swA + Math.PI / 2); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
  }
  // Lluvia: marcas que se cierran
  for (const m of marks) {
    if (!m.on) continue;
    const k = 1 - m.t / m.dur;
    ctx.save(); ctx.translate(m.x, m.y); ctx.scale(1, 0.6);
    ctx.fillStyle = `rgba(255,77,109,${0.12 + 0.25 * k})`; ctx.beginPath(); ctx.arc(0, 0, LZ.rain.R, 0, TAU); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = '#FF4D6D'; ctx.beginPath(); ctx.arc(0, 0, LZ.rain.R * (1.6 - 0.6 * k), 0, TAU); ctx.stroke();
    ctx.restore();
  }
  // Clon: aviso de la cruz
  for (const c of clones) {
    if (!c.on || !c.frozen) continue;
    const C = LZ.clone;
    ctx.save(); ctx.globalAlpha = 0.25 + 0.25 * Math.sin(time * 22); ctx.fillStyle = '#FF4D6D';
    ctx.fillRect(c.x - C.len, c.y - C.w / 2, C.len * 2, C.w); ctx.fillRect(c.x - C.w / 2, c.y - C.len, C.w, C.len * 2);
    ctx.restore();
  }
  // Vórtice: aviso y anillo de atracción
  const V = L.vortex;
  if (e?.alive && (V.tell > 0 || V.life > 0)) {
    ctx.save(); ctx.translate(e.x, e.y - 40);
    ctx.strokeStyle = V.tell > 0 ? '#FF4FA3' : 'rgba(155,93,229,0.55)'; ctx.lineWidth = 4; ctx.setLineDash([14, 12]); ctx.lineDashOffset = time * 60;
    ctx.save(); ctx.scale(1, 0.6); ctx.beginPath(); ctx.arc(0, 0, 220 + 30 * Math.sin(time * 6), 0, TAU); ctx.stroke(); ctx.restore();
    if (V.tell > 0) for (let i = 0; i < LZ.vortex.arms; i++) {
      const a = V.a + (i / LZ.vortex.arms) * TAU;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * LZ.vortex.len, Math.sin(a) * LZ.vortex.len * 0.75); ctx.stroke();
    }
    ctx.setLineDash([]); ctx.restore();
  }
  // Anillo exterior apagado
  const R = L.ring, b = LZ.ring.band;
  if (R.tell > 0 || R.life > 0) {
    const x0 = area.wall, y0 = area.wall, w = area.w - area.wall * 2, h = area.h - area.wall * 2;
    ctx.save();
    ctx.globalAlpha = R.tell > 0 ? 0.25 + 0.2 * Math.sin(time * 18) : 0.55;
    ctx.fillStyle = ERASE;
    ctx.beginPath(); ctx.rect(x0, y0, w, h); ctx.rect(x0 + b, y0 + b, w - b * 2, h - b * 2); ctx.fill('evenodd');
    ctx.globalAlpha = 0.9; ctx.strokeStyle = R.tell > 0 ? '#FF4D6D' : OUT; ctx.lineWidth = 4; ctx.setLineDash([16, 10]);
    ctx.strokeRect(x0 + b, y0 + b, w - b * 2, h - b * 2); ctx.setLineDash([]);
    ctx.restore();
  }
}

// Sobre las entidades: brazos del vórtice, proyectiles curvos, clones y la etiqueta de color absorbido
export function drawLienzoFx(ctx, e, time) {
  if (!L.on) return;
  if (cage.tell > 0 || cage.t > 0) {   // Jaula de Escudos: 4 escudos de porcelana que giran y se cierran
    const R = cage.tell > 0 ? LZ.cage.R0 : cage.R, warn = cage.t > 0 && cage.t < 0.45;
    ctx.save(); ctx.translate(cage.x, cage.y);
    ctx.save(); ctx.scale(1, 0.6); ctx.strokeStyle = warn ? '#FF4D6D' : 'rgba(232,194,90,0.7)'; ctx.lineWidth = 4; ctx.setLineDash([14, 10]); ctx.lineDashOffset = -time * 60;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
    for (let i = 0; i < 4; i++) {
      const a = cage.a + (i / 4) * TAU, x = Math.cos(a) * R, y = Math.sin(a) * R * 0.6 - 30;
      ctx.save(); ctx.translate(x, y); ctx.globalAlpha = cage.tell > 0 ? 0.5 : 1;
      ctx.beginPath(); ctx.moveTo(0, -30); ctx.quadraticCurveTo(22, -26, 20, 0); ctx.quadraticCurveTo(16, 22, 0, 32); ctx.quadraticCurveTo(-16, 22, -20, 0); ctx.quadraticCurveTo(-22, -26, 0, -30); ctx.closePath();
      ctx.fillStyle = PORCELAIN; ctx.fill(); ctx.lineWidth = OUTLINE_W; ctx.strokeStyle = OUT; ctx.stroke();
      ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(0, -2, 6, 0, TAU); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  const V = L.vortex;
  if (e?.alive && V.tell <= 0 && V.life > 0) {
    ctx.save(); ctx.translate(e.x, e.y - 40); ctx.lineCap = 'round';
    for (let i = 0; i < LZ.vortex.arms; i++) {
      const a = V.a + (i / LZ.vortex.arms) * TAU, x = Math.cos(a) * LZ.vortex.len, y = Math.sin(a) * LZ.vortex.len * 0.75;
      ctx.strokeStyle = OUT; ctx.lineWidth = LZ.vortex.w + 6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(x, y); ctx.stroke();
      ctx.strokeStyle = RAINBOW[(i + ((time * 8) | 0)) % RAINBOW.length]; ctx.lineWidth = LZ.vortex.w; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = LZ.vortex.w * 0.3; ctx.stroke();
    }
    ctx.restore();
  }
  for (const b of bolts) {
    if (!b.on) continue;
    ctx.beginPath(); ctx.arc(b.x, b.y, 10, 0, TAU);
    ctx.fillStyle = COLORS.ink; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = OUT; ctx.stroke();
    ctx.fillStyle = '#9B5DE5'; ctx.beginPath(); ctx.arc(b.x - 3, b.y - 3, 3.5, 0, TAU); ctx.fill();
  }
  const idle = lienzoFrames.idle?.[0];
  for (const c of clones) {
    if (!c.on) continue;
    ctx.save();
    ctx.globalAlpha = (c.frozen ? 0.6 + 0.3 * Math.sin(time * 30) : 0.5) * Math.min(1, c.t * 4);
    ctx.translate(c.x, c.y + 20);
    if (idle) { const s = 0.62; ctx.drawImage(silhouette(idle, PORCELAIN), -LIENZO_PIVOT.x * s, -LIENZO_PIVOT.y * s, idle.w * s, idle.h * s); }
    else { ctx.fillStyle = PORCELAIN; ctx.beginPath(); ctx.ellipse(0, -70, 34, 70, 0, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  for (const f of flashes) {
    if (!f.on) continue;
    const C = LZ.clone;
    ctx.save(); ctx.globalAlpha = f.t / 0.3; ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(f.x - C.len, f.y - C.w / 2, C.len * 2, C.w); ctx.fillRect(f.x - C.w / 2, f.y - C.len, C.w, C.len * 2);
    ctx.restore();
  }
  if (e?.alive && e.absorb && e.bs !== 'shift') {   // color absorbido: orbe + INMUNE sobre la cabeza
    const x = e.x, y = e.y + e.r * e.T.base - 248, col = ELEM[e.absorb];
    ctx.save();
    ctx.font = '900 17px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const label = `INMUNE: ${ELEM_NAME[e.absorb]}`, w = ctx.measureText(label).width + 46;
    ctx.fillStyle = OUT; ctx.beginPath(); ctx.roundRect(x - w / 2, y - 15, w, 30, 15); ctx.fill();
    ctx.beginPath(); ctx.arc(x - w / 2 + 16, y, 9 + 2 * e.immT, 0, TAU); ctx.fillStyle = col; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#ffffff'; ctx.stroke();
    ctx.fillStyle = '#FFFFFF'; ctx.fillText(label, x + 10, y + 1);
    ctx.restore();
  }
}
