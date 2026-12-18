// Lienzo Cero — Jefe Secreto (Kromi v1.0). Enemigo de enemies.js con IA propia en 2 fases (datos: data/lienzo.js).
//  Fase 1 «El Soberano» (100 → 45 %): flota (idle_0..3).
//    · Absorción de Pigmento (pasiva): cada 10 s toma el color que más daño le hizo, tiñe su aura, muestra
//      «INMUNE: [COLOR]» en su barra y rebota los disparos de ese pigmento. Las Reacciones de Alquimia de los
//      otros colores (y el Rayo Arcoíris) le hacen daño completo.
//    · Barrido Prismático (beam_0..2): abanico de 7 cristales → 0,7 s de carga con línea guía → rayo que gira 110°.
//    · Jaula de Escudos: 4 escudos en cruz se cierran sobre Kromi. Un Escudo Prismático (parry) rompe el patrón
//      y le quita el 35 % de la Postura.
//  Transición (45 %): 1,6 s invulnerable, empujón sin daño (phase_0..2) y el título «NÚCLEO DESATADO».
//  Fase 2 (< 45 %): +20 % velocidad y cadencia · Absorción cada 8 s (2 colores bajo el 20 %).
//    · Borrado de Lienzo (erase_0..3): 3 zonas grandes de vacío durante 7 s (12 PV/s). La pintura fresca de
//      Kromi es isla segura y limpia el vacío.
//    · Torbellino del Vacío (vortex_0..3, < 30 %, cada 15 s): succión → láser rápido → anillo giratorio →
//      estallido radial de 16 prismas + pulso que se bloquea con el Escudo Prismático.
// Pools fijos (3 zonas de vacío, 1 jaula, 1 pulso): nada se crea por cuadro.
import { LIENZO } from '../data/lienzo.js';
import { COLORS, RAINBOW, OUTLINE_W } from '../config.js';
import { TAU, rand, clamp, distToSegment } from '../utils/math.js';
import { area, freshPaintAt } from '../world.js';
import { fireInk } from '../projectiles.js';
import { hurtPlayer } from '../player.js';
import { shield } from '../shield.js';
import { postureHit } from '../posture.js';
import { burst, emit, haptic, sparkles, damageNumber } from '../fx.js';
import { addShake } from '../camera.js';
import { showBanner, bossBarName, bossTag } from '../hud.js';
import { shoutText } from '../reactions.js';
import { cdK, tellK, diff } from '../difficulty.js';
import { lienzoFrames, loadLienzoFrames, silhouette } from '../assets.js';
import { OUT, floorShadow } from '../render/toon.js';
import { sfxRoar, sfxCharge, sfxBossShot, sfxShieldBreak, sfxShieldTink, sfxSlam, sfxDash } from '../audio.js';

const A = LIENZO.ai;
const PORCELAIN = '#F4F1FF', VOID = '#120E1E', PRISM = '#BDEFFF';
export const LIENZO_ELEM = {
  red: { c: COLORS.red, n: 'ROJO' }, cyan: { c: COLORS.cyan, n: 'CIAN' }, gold: { c: COLORS.gold, n: 'ORO' },
  violet: { c: COLORS.violet, n: 'VIOLETA' }, emerald: { c: COLORS.emerald, n: 'ESMERALDA' },
};
const voids = Array.from({ length: A.erase.n }, () => ({ on: false, x: 0, y: 0, R: 0, R0: 0, t: 0, life: 0, tell: 0, acc: 0 }));
const cage = { on: false, x: 0, y: 0, R: 0, t: 0, tell: 0, hit: false };
const pulse = { on: false, x: 0, y: 0, R: 0, hit: false };

export function initLienzo(e) {
  loadLienzoFrames();
  Object.assign(e, {
    bs: 'intro', bt: 1.3, tellDur: 1.3, phase: 1, p2: false, invul: true, z: 0, at: 0, hov: 16, drift: 1,
    absT: A.absorb.every, dmgBy: {}, immune: [], immHit: 0, bounceT: 0,
    cdSweep: 2.6, cdCage: 6, cdErase: 3, cdVortex: 2,
    fanDone: false, sweepA0: 0, sweepA: 0, sweepDir: 1, sweepHit: false,
    laserA: 0, laserHit: false, ringLeft: 0, ringT: 0, ringA: 0, voidAcc: 0,
  });
  clearLienzo();
}
export function clearLienzo() {
  for (const v of voids) v.on = false;
  cage.on = false; pulse.on = false;
}
function setSt(e, s, t) { e.bs = s; e.bt = t; e.tellDur = t; }
const k2 = (e) => (e.phase === 2 ? A.p2Mul : 1);
const chest = (e) => e.y - e.r * 1.7 - e.hov;

// Panel DEV: Lienzo Cero aparece ya en esa fracción de vida (fase 2 / Torbellino)
export function devLienzoPhase(e, frac) {
  e.hp = Math.max(1, Math.round(e.max * frac));
  if (frac <= A.p2) { e.phase = 2; e.p2 = true; e.cdVortex = 1; bossBarName(LIENZO.hpBarName2); }
}

// ---------- Absorción de Pigmento ----------
function absorb(e) {
  e.absT = e.phase === 2 ? A.absorb.every2 : A.absorb.every;
  const n = e.hp / e.max <= A.dual ? 2 : 1;
  const ranked = Object.entries(e.dmgBy).filter(([k, v]) => v > 0 && LIENZO_ELEM[k]).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => k);
  e.dmgBy = {};
  if (!ranked.length) return;   // nadie le pegó con color: conserva lo que tenía
  e.immune = ranked;
  const names = ranked.map((k) => LIENZO_ELEM[k].n).join(' + '), col = LIENZO_ELEM[ranked[0]].c;
  bossTag(`INMUNE: ${names}`, col);
  shoutText(e.x, chest(e) - e.r * 1.6, `¡ABSORBE ${names}!`, '#FFFFFF', col);
  for (const k of ranked) burst(e.x, chest(e), LIENZO_ELEM[k].c, 18, 340, { size: 5.5, life: 0.6 });
  burst(e.x, chest(e), '#ffffff', 1, 0, { kind: 2, size: e.r * 4, life: 0.4 });
  sfxShieldTink();
}

// enemies.js → damageEnemy (antes de la Postura): registra el color y rebota el pigmento absorbido
export function lienzoAbsorb(e, amt, o, pl) {
  if (o.elem) e.dmgBy[o.elem] = (e.dmgBy[o.elem] || 0) + amt;
  if (!o.elem || o.reaction || o.beam || !e.immune.includes(o.elem)) return amt;
  e.immHit = 1;
  o.numColor = '#8A84A0';
  if (e.bounceT <= 0 && pl && !pl.dead) {   // rebote: un prisma vuelve hacia Kromi (con tope de cadencia)
    e.bounceT = 0.4;
    const ox = e.x, oy = chest(e), dx = pl.x - ox, dy = pl.y - oy, d = Math.hypot(dx, dy) || 1;
    fireInk(ox + (dx / d) * e.r, oy + (dy / d) * e.r, dx / d, dy / d, 330, A.absorb.bounceDmg, 1);
    if (!o.quiet) sfxShieldTink();
  }
  return 0;
}

// ---------- Patrones ----------
function startSweep(e, pl) {
  e.fanDone = false;
  e.sweepDir = Math.random() < 0.5 ? 1 : -1;
  setSt(e, 'sweepFan', A.sweep.fanT / k2(e));
  sfxCharge(false);
}
function fireFan(e, pl) {
  const S = A.sweep, ox = e.x, oy = chest(e), a0 = Math.atan2(pl.y - oy, pl.x - ox);
  for (let i = 0; i < S.fanN; i++) {
    const a = a0 + (i / (S.fanN - 1) - 0.5) * S.fanArc;
    fireInk(ox + Math.cos(a) * e.r, oy + Math.sin(a) * e.r * 0.6, Math.cos(a), Math.sin(a), S.fanSpeed, S.fanDmg, 1);
  }
  sfxBossShot();
}
function startCage(e, pl) {
  Object.assign(cage, { on: true, x: pl.x, y: pl.y, R: A.cage.R0, t: 0, tell: tellK(A.cage.tell), hit: false });
  setSt(e, 'cage', cage.tell + A.cage.time / k2(e) + 0.2);
  shoutText(pl.x, pl.y - 120, '¡JAULA DE ESCUDOS!', '#FFFFFF', '#7FDBFF');
  sfxCharge(false);
}
function breakCage(e, pl) {
  cage.on = false;
  postureHit(e, e.pstMax * A.cage.breakPst);
  shoutText(pl.x, pl.y - 110, '¡JAULA ROTA!', '#FFFFFF', '#5BB8E8');
  for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2, x = cage.x + Math.cos(a) * cage.R, y = cage.y + Math.sin(a) * cage.R * 0.7; burst(x, y, PRISM, 12, 300, { size: 5, life: 0.5 }); }
  sfxShieldBreak(); addShake(0.5); haptic([20, 30, 50]);
  e.cdCage = cdK(A.cage.cd);
  if (e.bs === 'cage') setSt(e, 'recover', 0.5);
}
function updateCage(e, dt, pl) {
  if (!cage.on) return;
  cage.t += dt;
  if (cage.t < cage.tell) return;
  const k = Math.min(1, (cage.t - cage.tell) / (A.cage.time / k2(e)));
  cage.R = A.cage.R0 * (1 - k * k * 0.6 - k * 0.4);
  // Parry: con el Escudo Prismático arriba mientras los escudos se acercan, la jaula se rompe
  if (shield.t > 0 && cage.R < A.cage.breakR && Math.hypot(pl.x - cage.x, pl.y - cage.y) < cage.R + 60) { breakCage(e, pl); return; }
  if (!cage.hit && !pl.dead) {
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2, x = cage.x + Math.cos(a) * cage.R, y = cage.y + Math.sin(a) * cage.R * 0.7;
      if (Math.hypot(pl.x - x, pl.y - y) < A.cage.hitR + pl.r * 0.7) {
        const d = Math.hypot(pl.x - x, pl.y - y) || 1;
        if (hurtPlayer(A.cage.dmg, (pl.x - x) / d, (pl.y - y) / d, 1.8)) cage.hit = true;
        break;
      }
    }
  }
  if (k >= 1) {
    cage.on = false;
    burst(cage.x, cage.y, PRISM, 18, 320, { size: 5, life: 0.5 });
    burst(cage.x, cage.y, '#ffffff', 1, 0, { kind: 2, size: 120, life: 0.35 });
    addShake(0.3); sfxSlam();
    e.cdCage = cdK(A.cage.cd);
  }
}

function startPhase2(e, pl) {
  e.phase = 2; e.p2 = true; e.invul = true;
  cage.on = false;
  setSt(e, 'phase', A.transition.time);
  const dx = pl.x - e.x, dy = pl.y - e.y, d = Math.hypot(dx, dy) || 1;
  if (!pl.dead && d < 460) { pl.vx += (dx / d) * A.transition.push; pl.vy += (dy / d) * A.transition.push; }   // empujón sin daño
  bossBarName(LIENZO.hpBarName2);
  showBanner('¡NÚCLEO DESATADO!', 'Lienzo Cero borra el suelo: tu pintura fresca es tu refugio', 2.2);
  for (const c of RAINBOW) burst(e.x, chest(e), c, 6, 460, { size: 6, life: 0.8 });
  burst(e.x, chest(e), '#ffffff', 1, 0, { kind: 2, size: 520, life: 0.5 });
  sfxRoar(); addShake(1); haptic([60, 40, 90]);
  e.cdErase = 2.6; e.cdVortex = 2; e.absT = Math.min(e.absT, A.absorb.every2);
}

// Borrado de Lienzo: 3 zonas (una bajo Kromi y dos a sus lados), con aviso
function planVoids(pl) {
  const E = A.erase, M = area.wall + 90;
  voids.forEach((v, i) => {
    const a = rand(0, TAU), d = i === 0 ? rand(0, 50) : rand(230, 330);
    const R = rand(E.R[0], E.R[1]);
    Object.assign(v, { on: true, x: clamp(pl.x + Math.cos(a + i * 2.1) * d, M, area.w - M), y: clamp(pl.y + Math.sin(a + i * 2.1) * d * 0.7, M + 40, area.h - M), R, R0: R, t: 0, life: E.life, tell: tellK(E.tell) });
  });
}
function voidAt(x, y) {
  for (const v of voids) if (v.on && v.t >= v.tell && v.R > 8 && ((x - v.x) / v.R) ** 2 + ((y - v.y) / (v.R * 0.62)) ** 2 < 1) return true;
  return false;
}
// Mundo: zonas de vacío, jaula y pulso (corre aunque el jefe esté aturdido)
export function lienzoWorld(e, dt, pl) {
  if (e.pstun > 0 && cage.on) cage.on = false;
  for (const v of voids) {
    if (!v.on) continue;
    v.t += dt;
    if (v.t < v.tell) continue;
    if (v.t > v.tell + v.life) { v.on = false; continue; }
    // La pintura fresca de Kromi limpia el vacío: muestreo de 8 puntos del borde interno
    let painted = 0;
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + v.t, r = v.R * 0.65; if (freshPaintAt(v.x + Math.cos(a) * r, v.y + Math.sin(a) * r * 0.62)) painted++; }
    if (freshPaintAt(v.x, v.y)) painted += 2;
    if (painted) v.R = Math.max(0, v.R - (painted / 10) * A.erase.clean * dt);
    if (v.R < 10) { v.on = false; burst(v.x, v.y, '#ffffff', 10, 220, { size: 4.5 }); sparkles(v.x, v.y, 3, 200); }
  }
  // 12 PV/s sobre el vacío, salvo sobre pintura fresca (isla segura)
  const feetY = pl.y + pl.r * 0.6;
  if (!pl.dead && voidAt(pl.x, feetY) && !freshPaintAt(pl.x, feetY)) {
    const d = A.erase.dps * diff.dmg * dt;
    e.voidAcc += d;
    if (pl.hp - d <= 0) { pl.invuln = 0; hurtPlayer(Math.ceil(d) + 1, 0, 0, 0); }
    else pl.hp -= d;
    if (Math.random() < dt * 14) emit(pl.x + rand(-14, 14), pl.y - pl.r * 0.5, '#6B3FA8', { vx: rand(-30, 30), vy: -rand(40, 100), life: 0.4, size: 4, drag: 2 });
    if (e.voidAcc >= 6) { damageNumber(pl.x, pl.y - pl.r * 1.6, Math.round(e.voidAcc), '#B57BFF', false); e.voidAcc = 0; }
  }
  updateCage(e, dt, pl);
  if (pulse.on) {
    const V = A.vortex;
    pulse.R += V.pulseSpeed * dt;
    const dd = Math.hypot(pl.x - pulse.x, (pl.y - pulse.y) / 0.7);
    if (!pulse.hit && !pl.dead && Math.abs(dd - pulse.R) < V.pulseW * 0.5 + pl.r * 0.5) {
      pulse.hit = true;
      const nx = (pl.x - pulse.x) / (dd || 1), ny = (pl.y - pulse.y) / (dd || 1);
      if (shield.t > 0) {   // Parry: el Escudo Prismático lo bloquea y le arranca Postura
        hurtPlayer(V.pulseDmg, nx, ny, 0);
        postureHit(e, e.pstMax * V.pulsePst);
        shoutText(pl.x, pl.y - 110, '¡PULSO BLOQUEADO!', '#FFFFFF', '#5BB8E8');
      } else hurtPlayer(V.pulseDmg, nx, ny, 2.2);
    }
    if (pulse.R > 1500) pulse.on = false;
  }
}

// Torbellino del Vacío: succión → láser → anillo giratorio → estallido radial + pulso
function startVortex(e) {
  setSt(e, 'vPull', A.vortex.pull);
  showBanner('¡TORBELLINO DEL VACÍO!', 'Resiste la succión · bloquea el pulso final con el Escudo', 2);
  sfxCharge(true); addShake(0.5);
}
function laserHit(e, pl) {
  const V = A.vortex, ox = e.x, oy = chest(e), L = 1100;
  const d = distToSegment(pl.x, pl.y - pl.r * 0.3, ox, oy, ox + Math.cos(e.laserA) * L, oy + Math.sin(e.laserA) * L);
  if (d < V.laserW * 0.5 + pl.r * 0.6) {
    const nx = -Math.sin(e.laserA), ny = Math.cos(e.laserA);
    if (hurtPlayer(V.laserDmg, nx, ny, 2)) e.laserHit = true;
  }
}

export function updateLienzo(e, dt, pl) {
  const T = e.T;
  e.bt -= dt; e.at += dt; e.bounceT -= dt;
  e.immHit = Math.max(0, e.immHit - dt * 4);
  e.hov = 16 + Math.sin(e.at * 2.2) * 7;
  const dx = pl.x - e.x, dy = pl.y - e.y, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d;
  const slowK = e.frozen > 0 ? 0.35 : e.slow > 0 ? 0.6 : 1;
  const frac = e.hp / e.max;
  if (e.bs !== 'intro' && e.bs !== 'phase') { e.absT -= dt; if (e.absT <= 0) absorb(e); }
  if (e.phase === 1 && frac <= A.p2 && (e.bs === 'float' || e.bs === 'recover' || e.bs === 'cage')) startPhase2(e, pl);
  let tx = 0, ty = 0;
  switch (e.bs) {
    case 'intro': case 'phase':
      e.hit = Math.max(e.hit, 0.4 + 0.4 * Math.sin(e.bt * 30));
      if (e.bt <= 0) { e.invul = false; setSt(e, 'float', 0); }
      break;
    case 'float': {
      const want = d > A.hover + 70 ? 1 : d < A.hover - 70 ? -1 : 0, sp = T.speed * k2(e) * slowK;
      tx = (nx * want - ny * e.drift * 0.7) * sp; ty = (ny * want + nx * e.drift * 0.7) * sp;
      if (Math.random() < dt * 0.35) e.drift = -e.drift;
      const c = dt * k2(e);
      e.cdSweep -= c; e.cdCage -= c;
      if (e.phase === 2) { e.cdErase -= c; if (frac <= A.ultAt) e.cdVortex -= c; }
      if (e.phase === 2 && frac <= A.ultAt && e.cdVortex <= 0) startVortex(e);
      else if (e.phase === 2 && e.cdErase <= 0) { planVoids(pl); setSt(e, 'eraseTell', tellK(A.erase.tell)); sfxCharge(true); }
      else if (e.cdCage <= 0 && d < 760) startCage(e, pl);
      else if (e.cdSweep <= 0 && d < 950) startSweep(e, pl);
      break;
    }
    case 'sweepFan':
      if (!e.fanDone) { e.fanDone = true; fireFan(e, pl); }
      if (e.bt <= 0) {
        e.sweepA0 = Math.atan2(pl.y - chest(e), pl.x - e.x) - e.sweepDir * (A.sweep.arc * Math.PI / 180) * 0.5;
        e.sweepA = e.sweepA0;
        setSt(e, 'sweepTell', tellK(A.sweep.tell));
        sfxCharge(true);
      }
      break;
    case 'sweepTell':
      if (e.bt <= 0) { setSt(e, 'sweep', A.sweep.time / k2(e)); e.sweepHit = false; sfxDash(); addShake(0.35); }
      break;
    case 'sweep': {
      const S = A.sweep, k = 1 - Math.max(0, e.bt) / e.tellDur;
      e.sweepA = e.sweepA0 + e.sweepDir * (S.arc * Math.PI / 180) * k;
      const ox = e.x, oy = chest(e);
      if (!e.sweepHit && !pl.dead && distToSegment(pl.x, pl.y - pl.r * 0.3, ox, oy, ox + Math.cos(e.sweepA) * S.len, oy + Math.sin(e.sweepA) * S.len) < S.w * 0.5 + pl.r * 0.6) {
        if (hurtPlayer(S.dmg, -Math.sin(e.sweepA) * e.sweepDir, Math.cos(e.sweepA) * e.sweepDir, 2)) e.sweepHit = true;
      }
      if (Math.random() < 0.8) { const r = rand(80, S.len), c = RAINBOW[(Math.random() * RAINBOW.length) | 0]; emit(ox + Math.cos(e.sweepA) * r, oy + Math.sin(e.sweepA) * r, c, { vx: rand(-40, 40), vy: -rand(20, 70), life: 0.35, size: 4, drag: 2 }); }
      if (e.bt <= 0) { e.cdSweep = cdK(S.cd); setSt(e, 'recover', 0.5); }
      break;
    }
    case 'cage':
      tx = -nx * T.speed * 0.4; ty = -ny * T.speed * 0.4;   // se aleja mientras la jaula se cierra
      if (!cage.on && e.bt > 0.2) e.bt = Math.min(e.bt, 0.2);
      if (e.bt <= 0) { cage.on = false; setSt(e, 'recover', 0.4); }
      break;
    case 'eraseTell':
      if (e.bt <= 0) {
        for (const v of voids) if (v.on) burst(v.x, v.y, VOID, 16, 260, { size: 6, life: 0.6 });
        addShake(0.5); sfxSlam(); haptic([30, 30, 50]);
        e.cdErase = cdK(A.erase.cd);
        setSt(e, 'eraseCast', 0.6);
      }
      break;
    case 'eraseCast':
      if (e.bt <= 0) setSt(e, 'recover', 0.3);
      break;
    case 'vPull': {
      const f = A.vortex.pullF * (1 - Math.max(0, e.bt) / e.tellDur * 0.4);
      if (!pl.dead && d > e.r + 30) { pl.vx -= nx * f * dt * 2.2; pl.vy -= ny * f * dt * 2.2; }
      if (Math.random() < 0.9) { const a = rand(0, TAU), R = rand(160, 520); emit(e.x + Math.cos(a) * R, chest(e) + Math.sin(a) * R * 0.7, Math.random() < 0.5 ? VOID : '#6B3FA8', { vx: -Math.cos(a) * R * 1.6, vy: -Math.sin(a) * R * 1.1, life: 0.55, size: 4.5, drag: 0.5 }); }
      if (e.bt <= 0) { e.laserA = Math.atan2(pl.y - chest(e), pl.x - e.x); e.laserHit = false; setSt(e, 'vLaserTell', tellK(A.vortex.laserTell)); sfxCharge(false); }
      break;
    }
    case 'vLaserTell':
      if (e.bt > e.tellDur * 0.3) e.laserA = Math.atan2(pl.y - chest(e), pl.x - e.x);   // fija la mira al final del aviso
      if (e.bt <= 0) { setSt(e, 'vLaser', A.vortex.laserT); sfxDash(); addShake(0.45); }
      break;
    case 'vLaser':
      if (!e.laserHit && !pl.dead) laserHit(e, pl);
      if (e.bt <= 0) { e.ringLeft = A.vortex.ringWaves; e.ringT = 0; e.ringA = rand(0, TAU); setSt(e, 'vRing', A.vortex.ring); }
      break;
    case 'vRing': {
      const V = A.vortex;
      if (e.ringLeft > 0 && (e.ringT -= dt) <= 0) {
        e.ringT = V.ring / V.ringWaves; e.ringLeft--; e.ringA += 0.32;
        for (let i = 0; i < V.ringN; i++) { const a = e.ringA + (i / V.ringN) * TAU; fireInk(e.x + Math.cos(a) * e.r, chest(e) + Math.sin(a) * e.r * 0.6, Math.cos(a), Math.sin(a), V.ringSpeed, V.ringDmg, 1); }
        sfxBossShot();
      }
      if (e.bt <= 0) setSt(e, 'vBurst', tellK(0.55));
      break;
    }
    case 'vBurst':
      if (e.bt <= 0) {
        const V = A.vortex, a0 = rand(0, TAU);
        for (let i = 0; i < V.burstN; i++) { const a = a0 + (i / V.burstN) * TAU; fireInk(e.x + Math.cos(a) * e.r, chest(e) + Math.sin(a) * e.r * 0.6, Math.cos(a), Math.sin(a), V.burstSpeed, V.burstDmg, 1); }
        Object.assign(pulse, { on: true, x: e.x, y: e.y + e.r * 0.4, R: e.r, hit: false });
        for (const c of RAINBOW) burst(e.x, chest(e), c, 6, 520, { size: 6, life: 0.7 });
        burst(e.x, chest(e), '#ffffff', 1, 0, { kind: 2, size: 420, life: 0.45 });
        addShake(1); haptic([60, 30, 90]); sfxSlam(); sfxShieldBreak();
        e.cdVortex = cdK(A.vortex.cd);
        setSt(e, 'recover', 1);
      }
      break;
    case 'stunned':
      if (e.bt <= 0) setSt(e, 'float', 0);
      break;
    case 'recover':
      if (e.bt <= 0) setSt(e, 'float', 0);
      break;
  }
  const still = e.bs === 'stunned' || e.bs === 'phase' || e.bs[0] === 'v' || e.bs === 'eraseTell' || e.bs === 'sweep' || e.bs === 'sweepTell';
  if (still) tx = ty = 0;
  const k = 1 - Math.exp(-T.accel * dt);
  e.vx += (tx - e.vx) * k; e.vy += (ty - e.vy) * k;
  e.x = clamp(e.x + e.vx * dt, area.wall + 70, area.w - area.wall - 70);
  e.y = clamp(e.y + e.vy * dt, area.wall + 210, area.h - area.wall - 50);
  if (e.atkCd <= 0 && !pl.dead && d < e.r + pl.r + 4) { if (hurtPlayer(T.dmg, nx, ny, 2)) e.atkCd = 1; }
  if (Math.abs(dx) > 16) e.face = dx > 0 ? 1 : -1;
}

// ---------- Dibujo ----------
// Cuadro según el estado: idle (flota) · beam (Barrido) · phase (transición) · erase (Borrado) · vortex (Torbellino)
function frameOf(e, time) {
  const F = lienzoFrames;
  const prog = (n) => Math.min(n - 1, Math.floor((1 - Math.max(0, e.bt) / (e.tellDur || 1)) * n));
  switch (e.bs) {
    case 'phase': return F.phase[prog(3)];
    case 'sweepFan': return F.beam[0];
    case 'sweepTell': return F.beam[1];
    case 'sweep': return F.beam[1 + (((time * 12) | 0) % 2)];
    case 'eraseTell': return F.erase[prog(3)];
    case 'eraseCast': return F.erase[3];
    case 'vPull': return F.vortex[0];
    case 'vLaserTell': case 'vLaser': return F.vortex[1];
    case 'vRing': return F.vortex[2];
    case 'vBurst': return F.vortex[3];
    default: return F.idle[((time * (e.bs === 'stunned' ? 3 : 7)) | 0) % 4];
  }
}
export const lienzoBaseY = (e) => e.y + e.r * e.T.base;

export function drawLienzoShadow(ctx, e) {
  const a = e.alive ? 1 : Math.min(1, e.dieT / 0.8);
  floorShadow(ctx, e.x, lienzoBaseY(e), e.r * 1.1 * a, e.r * 0.3 * a);
}
export function drawLienzo(ctx, e, time) {
  const alpha = e.alive ? Math.max(0.01, Math.min(1, e.grow * 1.4)) : Math.max(0, Math.min(1, e.dieT / 1.2));
  if (alpha <= 0) return;
  const base = lienzoBaseY(e) - e.hov, H = e.r * 4.4;
  // Aura del pigmento absorbido (o porcelana si aún no absorbe nada)
  const col = e.immune.length ? LIENZO_ELEM[e.immune[0]].c : PORCELAIN;
  ctx.save();
  ctx.globalAlpha = alpha * (0.22 + 0.12 * Math.sin(time * 4) + 0.3 * e.immHit);
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.ellipse(e.x, base - H * 0.42, e.r * 1.7, e.r * 1.9, 0, 0, TAU); ctx.fill();
  if (e.immune[1]) { ctx.strokeStyle = LIENZO_ELEM[e.immune[1]].c; ctx.lineWidth = 8; ctx.stroke(); }
  ctx.restore();
  const fr = lienzoFrames.ready ? frameOf(e, time) || lienzoFrames.idle[0] : null;
  const sx = 1 + 0.08 * e.hit, sy = 1 - 0.06 * e.hit;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(e.x, base);
  ctx.scale(sx, sy);
  if (fr) {
    const W = H * fr.aspect;
    ctx.drawImage(fr.cv, -W / 2, -H, W, H);
    if (e.flash > 0) { ctx.globalAlpha = alpha * Math.min(1, e.flash * 1.25); ctx.drawImage(silhouette(fr, '#ffffff'), -W / 2, -H, W, H); }
    if (e.frozen > 0) { ctx.globalAlpha = 0.5; ctx.drawImage(silhouette(fr, '#CDEFFF'), -W / 2, -H, W, H); }
  } else drawFallback(ctx, e, time);
  ctx.restore();
}
// Respaldo procedural: rombo de porcelana con vetas prismáticas y contorno grueso
function drawFallback(ctx, e, time) {
  const r = e.r;
  ctx.lineJoin = 'round'; ctx.lineWidth = OUTLINE_W; ctx.strokeStyle = OUT;
  ctx.beginPath(); ctx.moveTo(0, -r * 3.6); ctx.lineTo(r * 1.1, -r * 2); ctx.lineTo(0, -r * 0.3); ctx.lineTo(-r * 1.1, -r * 2); ctx.closePath();
  ctx.fillStyle = PORCELAIN; ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -r * 2, r * 0.42, 0, TAU);
  ctx.fillStyle = RAINBOW[((time * 3) | 0) % RAINBOW.length]; ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.ellipse(-r * 0.35, -r * 2.8, r * 0.18, r * 0.36, -0.4, 0, TAU); ctx.fill();
}

// Capa de suelo: zonas de vacío (aviso → vacío), aviso de la jaula y líneas guía
export function drawLienzoGround(ctx, e, time) {
  for (const v of voids) {
    if (!v.on) continue;
    ctx.save();
    ctx.translate(v.x, v.y); ctx.scale(1, 0.62);
    if (v.t < v.tell) {
      const k = v.t / v.tell;
      ctx.globalAlpha = 0.18 + 0.3 * k; ctx.fillStyle = VOID;
      ctx.beginPath(); ctx.arc(0, 0, v.R0 * k, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1; ctx.lineWidth = 6; ctx.strokeStyle = '#B57BFF'; ctx.setLineDash([22, 14]); ctx.lineDashOffset = -time * 70;
      ctx.beginPath(); ctx.arc(0, 0, v.R0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    } else {
      const fade = Math.min(1, (v.tell + v.life - v.t) * 2);
      ctx.globalAlpha = 0.86 * fade; ctx.fillStyle = VOID;
      ctx.beginPath(); ctx.arc(0, 0, v.R, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.5 * fade; ctx.fillStyle = '#2A2342';
      ctx.beginPath(); ctx.arc(Math.sin(time * 2) * v.R * 0.1, 0, v.R * 0.62, 0, TAU); ctx.fill();
      ctx.globalAlpha = fade; ctx.lineWidth = 5; ctx.strokeStyle = '#6B3FA8';
      ctx.beginPath(); ctx.arc(0, 0, v.R, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }
  if (cage.on && cage.t < cage.tell) {   // aviso: la cruz de la jaula alrededor de Kromi
    ctx.save();
    ctx.translate(cage.x, cage.y); ctx.scale(1, 0.7);
    ctx.lineWidth = 5; ctx.strokeStyle = '#7FDBFF'; ctx.setLineDash([16, 10]); ctx.lineDashOffset = -time * 80;
    ctx.beginPath(); ctx.arc(0, 0, A.cage.R0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
  }
  if (!e?.alive) return;
  const ox = e.x, oy = chest(e);
  if (e.bs === 'sweepTell') {   // línea guía del Barrido y su arco de recorrido
    const S = A.sweep, k = 1 - e.bt / e.tellDur, a1 = e.sweepA0 + e.sweepDir * (S.arc * Math.PI / 180);
    ctx.save();
    ctx.globalAlpha = 0.25 + 0.5 * k; ctx.lineWidth = 4; ctx.strokeStyle = '#FFFFFF'; ctx.setLineDash([20, 12]); ctx.lineDashOffset = -time * 90;
    ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + Math.cos(e.sweepA0) * S.len, oy + Math.sin(e.sweepA0) * S.len); ctx.stroke();
    ctx.globalAlpha = 0.15 + 0.2 * k; ctx.fillStyle = '#BDEFFF'; ctx.setLineDash([]);
    ctx.beginPath(); ctx.moveTo(ox, oy); ctx.arc(ox, oy, S.len * 0.55, Math.min(e.sweepA0, a1), Math.max(e.sweepA0, a1)); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  if (e.bs === 'vLaserTell') {
    const k = 1 - e.bt / e.tellDur;
    ctx.save();
    ctx.globalAlpha = 0.3 + 0.6 * k; ctx.lineWidth = 3 + 6 * k; ctx.strokeStyle = k > 0.7 ? '#FF4D6D' : '#B57BFF';
    ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + Math.cos(e.laserA) * 1100, oy + Math.sin(e.laserA) * 1100); ctx.stroke();
    ctx.restore();
  }
}

// Sobre las entidades: rayo prismático, láser, escudos de la jaula y pulso
export function drawLienzoFx(ctx, e, time) {
  if (cage.on && cage.t >= cage.tell) {
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2, x = cage.x + Math.cos(a) * cage.R, y = cage.y + Math.sin(a) * cage.R * 0.7;
      ctx.save();
      ctx.translate(x, y - 30); ctx.rotate(a + Math.PI / 2);
      ctx.beginPath(); ctx.roundRect(-34, -12, 68, 24, 8);
      ctx.fillStyle = 'rgba(189,239,255,0.85)'; ctx.fill();
      ctx.lineWidth = OUTLINE_W; ctx.strokeStyle = OUT; ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(-24, -6, 22, 4);
      ctx.restore();
    }
  }
  if (pulse.on) {
    ctx.save();
    ctx.translate(pulse.x, pulse.y); ctx.scale(1, 0.7);
    ctx.globalAlpha = Math.max(0, 1 - pulse.R / 1500);
    ctx.lineWidth = A.vortex.pulseW; ctx.strokeStyle = 'rgba(107,63,168,0.55)';
    ctx.beginPath(); ctx.arc(0, 0, pulse.R, 0, TAU); ctx.stroke();
    ctx.lineWidth = 6; ctx.strokeStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(0, 0, pulse.R, 0, TAU); ctx.stroke();
    ctx.restore();
  }
  if (!e?.alive) return;
  const ox = e.x, oy = chest(e);
  if (e.bs === 'sweep' || e.bs === 'vLaser') {
    const L = e.bs === 'sweep' ? A.sweep.len : 1100, W = e.bs === 'sweep' ? A.sweep.w : A.vortex.laserW, a = e.bs === 'sweep' ? e.sweepA : e.laserA;
    ctx.save();
    ctx.translate(ox, oy); ctx.rotate(a);
    ctx.globalAlpha = 0.9;
    RAINBOW.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(0, -W / 2 + (i * W) / RAINBOW.length, L, W / RAINBOW.length + 0.5); });
    ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.8 + 0.2 * Math.sin(time * 40);
    ctx.fillRect(0, -W * 0.16, L, W * 0.32);
    ctx.globalAlpha = 1; ctx.lineWidth = 4; ctx.strokeStyle = OUT; ctx.strokeRect(0, -W / 2, L, W);
    ctx.restore();
  }
}
