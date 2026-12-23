// La Reina de Cristal (boss-reina-atlas): jefa de la Sala 7 del Jardín de Cristal (Mundo 2).
// Es un enemigo más de enemies.js (recibe disparos, Rayo y Alquimias) con IA propia de 2 fases:
//  Fase 1 (100–50 %): flota a media distancia; abanico de 3 esquirlas y Rayo Prisma con carril de aviso
//                     (la dirección se fija al empezar el aviso: se esquiva saliendo del carril).
//  Fase 2 (<50 %):    más rápida; suma la Nova (círculo de aviso → estallido cercano + anillo de esquirlas)
//                     e invoca Prismatos (máx. 3). v3.8: Rayo más largo y rápido, y Escudo de Cristal al 50 %
//                     (absorbe ~14 % de su vida; las Reacciones Cromáticas le hacen el doble de daño).
// Telegrafiados: carril/círculo lila en el piso (capa de suelo) y el rayo encima de todo (drawQueenFx).
import { ENEMY, COLORS, RAINBOW, OUTLINE_W } from './config.js';
import { REINA } from './data/bosses.js';
import { diff, scaledAi, tellK } from './difficulty.js';
import { TAU, rand, clamp, distToSegment } from './utils/math.js';
import { area } from './world.js';
import { collideWalls } from './walls.js';
import { fireInk, INK_ORB } from './projectiles.js';
import { hurtPlayer } from './player.js';
import { postureHit } from './posture.js';
import { shieldUp } from './shield.js';
import { enemies, spawnEnemy } from './enemies.js';
import { burst, sparkles, haptic, emit } from './fx.js';
import { addShake } from './camera.js';
import { showBanner } from './hud.js';
import { shoutText } from './reactions.js';
import { OUT } from './render/toon.js';
import { atlases, silhouette } from './assets.js';
import { sfxRoar, sfxCharge, sfxBossShot, sfxShieldBreak, sfxShieldTink } from './audio.js';

// La Reina escalada por Maestría (difficulty.js): ritmo, avisos, abanicos/novas/barridos y esbirros
const Q_SPEC = {
  cd: ['fanCd', 'beamCd', 'novaCd', 'summonCd', 'bounceCd', 'mirrorCd', 'sweepCd', 'wallCd', 'mirrorFanCd'],
  tell: ['fanTell', 'beamTell', 'novaTell', 'bounceTell', 'sweepTell', 'wallTell'],
  shots: ['fanN', 'novaN', 'sweepN'], adds: ['maxAdds'],
};
let Q = scaledAi(REINA.ai, Q_SPEC);
const LILAC = '#B79CFF', ICE = '#8FE3FF';

export function initQueen(e) {
  Q = scaledAi(REINA.ai, Q_SPEC);
  Object.assign(e, {
    bs: 'intro', bt: 1.2, tellDur: 1, p2: false, invul: true, z: 0, rec: '', beamLen: Q.beamLen, qshield: 0, qshieldMax: 0, qshieldHit: 0,
    cdFan: 1.6, cdBeam: 3, cdNova: 2.5, cdSummon: 5, ddx: 0, ddy: 1, beamHit: false, beamT: 0, drift: Math.random() < 0.5 ? 1 : -1,
    // Parte 3: Rayo Rebotante, Trío de Espejos, Barrido de Estalactitas y Muro de Cristal
    cdBounce: 4.5, cdMirror: 1.5, cdSweep: 3.5, cdWall: 4, exposed: 0, sweepLeft: 0, sweepT: 0, sweepA: 0, gapA: 0, gapB: 0,
  });
  queenRef = e;
  clearQueenExtras();
  for (let i = 0; i < 3; i++) raisePillar(i);
}

// ---------- Parte 3 · objetos del duelo (fijos, sin asignaciones por frame) ----------
let queenRef = null;
// Parche de Balance: Pilares Espejo destructibles (3 en F1, 4 en F2). El Rayo Rebotante salta entre ellos:
// 1 rebote en F1, 2 en F2, +1 y división en «Y» con ★★★. Dispararles los rompe y corta la cadena.
const PIL = { hp: 40, respawn: 9, tell: 0.85, ySplit: 0.32 };
const PIL_POS = [[0.2, 0], [0.8, 0], [0.3, 1], [0.7, 1]];   // x relativa · 0 = arriba, 1 = abajo
const pillars = PIL_POS.map(() => ({ on: false, x: 0, y: 0, hp: 0, re: 0, hit: 0, use: false }));
const path = Array.from({ length: 7 }, () => ({ x: 0, y: 0, pil: -1 }));
const yEnd = { on: false, x: 0, y: 0 };
let pathN = 0;
// Trío de Espejos: 2 reflejos ilusorios que disparan en abanico
const mirrors = [{ on: false, x: 0, y: 0, t: 0, fan: 0, hit: 0 }, { on: false, x: 0, y: 0, t: 0, fan: 0, hit: 0 }];
// Muro de Cristal
const wall = { on: false, x: 0, dir: 1, hit: false, t: 0 };
export function clearQueenExtras() { for (const m of mirrors) m.on = false; for (const q of pillars) { q.on = false; q.use = false; } wall.on = false; pathN = 0; yEnd.on = false; }
const mirrorsUp = () => mirrors[0].on || mirrors[1].on;
function raisePillar(i) {
  const q = pillars[i], [fx, row] = PIL_POS[i];
  Object.assign(q, { on: true, use: true, x: area.w * fx, y: row ? area.h - area.wall - 120 : area.wall + 170, hp: PIL.hp, re: 0, hit: 0 });
  burst(q.x, q.y - 40, ICE, 10, 220, { size: 4.5 });
}
function breakPillar(q) {
  q.on = false; q.re = PIL.respawn;
  burst(q.x, q.y - 40, ICE, 18, 340, { size: 5, life: 0.5 });
  burst(q.x, q.y - 40, '#ffffff', 1, 0, { kind: 2, size: 120, life: 0.3 });
  shoutText(q.x, q.y - 110, '¡PILAR ROTO!', '#FFFFFF', '#5BB8E8');
  sfxShieldBreak(); haptic(14);
}
// Los disparos de Kromi golpean los Pilares (projectiles.js → setShotDeflect: 'kill' consume la gota)
function pillarHit(p) {
  for (const q of pillars) {
    if (!q.on || Math.abs(p.x - q.x) > 26 + p.r || p.y < q.y - 84 || p.y > q.y + 14) continue;
    q.hp -= p.type === 'red' ? PIL.hp : 10 * (p.mul || 1);
    q.hit = 1;
    burst(p.x, p.y, '#E6F8FF', 4, 150, { size: 3.5, life: 0.3 });
    if (q.hp <= 0) breakPillar(q); else sfxShieldTink();
    return true;
  }
  return false;
}
// Daño a la Reina: reflejada (−40 %) mientras tiene espejos · expuesta (+30 %) tras romperlos
export function queenDmgMul(e) { return e.exposed > 0 ? Q.exposeMul : mirrorsUp() ? Q.mirrorTake : 1; }

// Rompe los espejos (Alquimia Nv. 2+ cerca o un orbe devuelto con Parry): expone su núcleo
export function shatterMirrors(e, x, y) {
  if (!e?.alive || !mirrorsUp()) return false;
  if (x != null && !mirrors.some((m) => m.on && Math.hypot(m.x - x, m.y - y) < 560) && Math.hypot(e.x - x, e.y - y) > 560) return false;
  for (const m of mirrors) {
    if (!m.on) continue;
    m.on = false;
    burst(m.x, m.y - 50, ICE, 20, 380, { size: 5.5, life: 0.6 });
    burst(m.x, m.y - 50, '#ffffff', 8, 300, { kind: 1, size: 9, life: 0.5 });
  }
  e.exposed = Q.expose;
  postureHit(e, Q.exposePst);
  shoutText(e.x, e.y - e.r * 2.6, '¡ESPEJOS ROTOS! · NÚCLEO EXPUESTO', '#FFFFFF', '#5BB8E8');
  sfxShieldBreak(); addShake(0.6); haptic([30, 20, 50]);
  return true;
}
export function queenParried(e) { shatterMirrors(e); }
// Los espejos rebotan los disparos básicos de Kromi (projectiles.js → setShotDeflect)
export function mirrorDeflect(p) {
  if (queenRef?.alive && pillarHit(p)) return 'kill';
  if (!queenRef?.alive || !mirrorsUp()) return false;
  for (const m of mirrors) {
    if (!m.on) continue;
    const dx = p.x - m.x, dy = p.y - (m.y - 50), d = Math.hypot(dx, dy) || 1;
    if (d > Q.mirrorR + p.r) continue;
    const nx = dx / d, ny = dy / d, dot = p.vx * nx + p.vy * ny;
    p.vx -= 2 * dot * nx; p.vy -= 2 * dot * ny;
    p.life = Math.min(p.life, 0.5);
    m.hit = 1;
    burst(p.x, p.y, '#E6F8FF', 4, 160, { kind: 1, size: 6, life: 0.3 });
    sfxShieldTink();
    return true;
  }
  return false;
}

function updateExtras(e, dt, pl) {
  e.exposed = Math.max(0, e.exposed - dt);
  if (e.p2 && !pillars[3].use) raisePillar(3);   // Fase 2: 4.º pilar
  for (const q of pillars) {
    q.hit = Math.max(0, q.hit - dt * 4);
    if (q.on || !q.use) continue;
    if (q.re > 0) q.re -= dt;
    if (q.re <= 0 && e.bs !== 'bounceTell' && e.bs !== 'bounce') raisePillar(pillars.indexOf(q));   // se rehace tras 9 s
  }
  for (const m of mirrors) {
    if (!m.on) continue;
    m.hit = Math.max(0, m.hit - dt * 4);
    if ((m.t -= dt) <= 0) { m.on = false; burst(m.x, m.y - 50, LILAC, 10, 200, { size: 4 }); continue; }
    if ((m.fan -= dt) <= 0) {   // abanico de 3 esquirlas desde cada reflejo
      m.fan = Q.mirrorFanCd;
      const a0 = Math.atan2(pl.y - m.y, pl.x - m.x);
      // La central es un orbe dorado parriable (siempre, aun sin Maestría de Parry): devolverla rompe los espejos
      for (let i = -1; i <= 1; i++) { const a = a0 + i * Q.fanSpread; fireInk(m.x + Math.cos(a) * 30, m.y - 50 + Math.sin(a) * 20, Math.cos(a), Math.sin(a), Q.shardSpeed * 0.9, Q.shardDmg, i === 0 ? INK_ORB : 1); }
    }
  }
  if (wall.on) {
    wall.x += wall.dir * Q.wallSpeed * dt;
    const lim = wall.dir > 0 ? area.w - area.wall - 20 : area.wall + 20;
    if ((wall.dir > 0 && wall.x >= lim) || (wall.dir < 0 && wall.x <= lim)) { wall.on = false; burst(wall.x, area.h / 2, ICE, 16, 260, { size: 5 }); }
    else if (!pl.dead) {
      const ahead = (pl.x - wall.x) * wall.dir, reach = Q.wallW + pl.r * 0.6;
      // Se atraviesa con el Dash o con el Escudo Prismático; si no, empuja a Kromi hacia la esquina
      if (ahead > -reach && ahead < reach && !(pl.dashT > 0) && !shieldUp()) {
        const to = wall.x + wall.dir * reach, edge = wall.dir > 0 ? area.w - area.wall - pl.r : area.wall + pl.r;
        if (!wall.hit && hurtPlayer(Q.wallDmg, wall.dir, 0, 0.6)) wall.hit = true;
        if ((to - edge) * wall.dir >= 0) {
          // Kromi quedó contra el muro de la arena: el cristal se quiebra (sin el temblor de empujar contra la pared)
          pl.x = edge; pl.vx = 0;
          wall.on = false;
          burst(wall.x, pl.y, ICE, 18, 280, { size: 5 }); sfxShieldTink(); addShake(0.25);
        } else {
          pl.x = to;
          pl.vx = wall.dir * Math.max(Math.abs(pl.vx), Q.wallSpeed);
        }
      }
    }
  }
}

const addsAlive = () => { let n = 0; for (const e of enemies) if (e.alive && e.type === 'prismato') n++; return n; };
// Muro de Cristal: nace siempre dentro de la arena y con recorrido por delante (si la Reina está pegada a un
// lado, el muro se lanza hacia el lado abierto en vez de nacer fuera o desaparecer al instante)
const wallLo = () => area.wall + Q.wallW + 30, wallHi = () => area.w - area.wall - Q.wallW - 30;
const wallSpawnX = (e) => clamp(e.x + e.ddx * (e.r + 40), wallLo(), wallHi());
function wallDir(e, pl) {   // al iniciar el aviso: hacia Kromi, salvo que no quede recorrido por ese lado
  e.ddx = pl.x >= e.x ? 1 : -1;
  const x = wallSpawnX(e);
  if ((e.ddx > 0 ? wallHi() - x : x - wallLo()) < 220) e.ddx = -e.ddx;
}
function setState(e, s, t) { e.bs = s; e.bt = t; e.tellDur = t; }

function fan(e, nx, ny) {
  const a0 = Math.atan2(ny, nx), n = Q.fanN;
  for (let i = 0; i < n; i++) {
    const a = a0 + (i - (n - 1) / 2) * Q.fanSpread;
    fireInk(e.x + Math.cos(a) * e.r * 0.7, e.y - e.r * 0.4 + Math.sin(a) * e.r * 0.5, Math.cos(a), Math.sin(a), Q.shardSpeed, Q.shardDmg, 1);
  }
  e.hit = 0.6;
  sfxBossShot();
}

function nova(e, pl) {
  const off = rand(0, TAU);
  for (let i = 0; i < Q.novaN; i++) {
    const a = off + (i / Q.novaN) * TAU;
    fireInk(e.x + Math.cos(a) * e.r, e.y - e.r * 0.3 + Math.sin(a) * e.r * 0.6, Math.cos(a), Math.sin(a), Q.novaSpeed, Q.shardDmg, 1);
  }
  const dx = pl.x - e.x, dy = pl.y - e.y, d = Math.hypot(dx, dy) || 1;
  if (!pl.dead && d < Q.novaR + pl.r * 0.5) hurtPlayer(Q.novaDmg, dx / d, dy / d, 2.2);
  burst(e.x, e.y - e.r * 0.4, LILAC, 22, 420, { size: 6, life: 0.6 });
  burst(e.x, e.y - e.r * 0.4, ICE, 12, 360, { size: 5, life: 0.5 });
  burst(e.x, e.y, '#ffffff', 1, 0, { kind: 2, size: Q.novaR * 2, life: 0.4 });
  sparkles(e.x, e.y - e.r * 0.4, 8, 360);
  addShake(0.7); haptic([40, 30, 50]);
  sfxShieldBreak();
}

function summon(e) {
  const n = 2 + diff.extraAdds;   // Maestría: esbirros extra por invocación
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1, row = i >> 1;
    const x = clamp(e.x + side * (e.r + 90 + row * 50), area.wall + 60, area.w - area.wall - 60), y = clamp(e.y + 60 + row * 60, area.wall + 80, area.h - area.wall - 60);
    const s = spawnEnemy('prismato', x, y);
    if (s) { burst(x, y, LILAC, 12, 220, { size: 4.5, up: 90 }); sparkles(x, y, 3, 180); }
  }
  e.hit = 0.8;
}

// Rayo Rebotante: salta de pilar en pilar (el más cercano sin usar) y el último tramo va hacia Kromi
const bounceCount = (e) => (e.p2 ? 2 : 1) + diff.bounce;
function bounceAim(e, pl) {
  const set = (i, x, y, pil = -1) => { path[i].x = x; path[i].y = y; path[i].pil = pil; };
  set(0, e.x, e.y - e.r * 0.5);
  pathN = 1;
  const used = new Set();
  for (let b = 0; b < bounceCount(e); b++) {
    const o = path[pathN - 1];
    let best = -1, bd = Infinity;
    pillars.forEach((q, i) => { if (!q.on || used.has(i)) return; const d = Math.hypot(q.x - o.x, q.y - 40 - o.y); if (d < bd) { bd = d; best = i; } });
    if (best < 0) break;
    used.add(best);
    set(pathN++, pillars[best].x, pillars[best].y - 40, best);
  }
  const B = path[pathN - 1], a = Math.atan2(pl.y - B.y, pl.x - B.x);
  const split = diff.bounce > 0 && pathN > 1;   // ★★★: el último tramo se abre en «Y»
  const a1 = split ? a - PIL.ySplit : a;
  set(pathN++, B.x + Math.cos(a1) * Q.bounceLen, B.y + Math.sin(a1) * Q.bounceLen);
  yEnd.on = split;
  if (split) { yEnd.x = B.x + Math.cos(a + PIL.ySplit) * Q.bounceLen; yEnd.y = B.y + Math.sin(a + PIL.ySplit) * Q.bounceLen; }
}
// Al disparar: si rompiste un pilar de la cadena, el rayo muere ahí
function bounceTruncate() {
  for (let i = 1; i < pathN; i++) {
    const k = path[i].pil;
    if (k >= 0 && !pillars[k].on) { pathN = i + 1; yEnd.on = false; burst(path[i].x, path[i].y, ICE, 10, 240, { size: 4.5 }); return; }
  }
}
function bounceTouches(pl) {
  const R = Q.beamW * 0.5 + pl.r * 0.6;
  for (let i = 0; i < pathN - 1; i++) if (distToSegment(pl.x, pl.y, path[i].x, path[i].y, path[i + 1].x, path[i + 1].y) < R) return true;
  if (yEnd.on) { const B = path[pathN - 2]; if (distToSegment(pl.x, pl.y, B.x, B.y, yEnd.x, yEnd.y) < R) return true; }
  return false;
}
// Barrido de Estalactitas: abanico con 2 pasillos claros (se fijan en el aviso y se mantienen en las 3 oleadas)
function sweepAim(e, nx, ny) {
  e.sweepA = Math.atan2(ny, nx);
  const n = Q.sweepN;
  e.gapA = 2 + ((Math.random() * (n / 2 - 3)) | 0);
  e.gapB = Math.floor(n / 2) + 1 + ((Math.random() * (n / 2 - 3)) | 0);
}
const sweepDir = (e, i) => e.sweepA + (i / (Q.sweepN - 1) - 0.5) * Q.sweepArc;
const isGap = (e, i) => i === e.gapA || i === e.gapA + 1 || i === e.gapB || i === e.gapB + 1;
function sweepWave(e) {
  for (let i = 0; i < Q.sweepN; i++) {
    if (isGap(e, i)) continue;
    const a = sweepDir(e, i);
    fireInk(e.x + Math.cos(a) * e.r * 0.8, e.y - e.r * 0.4 + Math.sin(a) * e.r * 0.5, Math.cos(a), Math.sin(a), Q.sweepSpeed, Q.shardDmg, 1);
  }
  e.hit = 0.5; sfxBossShot();
}
function spawnMirrors(e) {
  for (let i = 0; i < 2; i++) {
    const m = mirrors[i], s = i ? 1 : -1;
    Object.assign(m, { on: true, x: clamp(e.x + s * 240, area.wall + 70, area.w - area.wall - 70), y: clamp(e.y + 20, area.wall + 120, area.h - area.wall - 60), t: Q.mirrorTime, fan: 0.8 + i * 0.5, hit: 0 });
    burst(m.x, m.y - 50, LILAC, 14, 260, { size: 5 });
    sparkles(m.x, m.y - 50, 4, 200);
  }
  shoutText(e.x, e.y - e.r * 2.6, '¡TRÍO DE ESPEJOS!', '#FFFFFF', '#B79CFF');
  showBanner('¡TRÍO DE ESPEJOS!', 'Rómpelos con Alquimia Nv. 2 o devolviendo un orbe con Parry', 1.8);
  sfxRoar();
}

export function updateQueen(e, dt, pl) {
  const T = ENEMY.reina;
  Q = scaledAi(REINA.ai, Q_SPEC);
  e.bt -= dt;
  queenRef = e;
  updateExtras(e, dt, pl);
  const dx = pl.x - e.x, dy = pl.y - e.y, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d;
  const slowK = e.frozen > 0 ? 0.35 : e.slow > 0 ? 0.6 : 1;
  const speed = (e.p2 ? Q.speed2 : T.speed) * slowK;
  let tx = 0, ty = 0;

  // Cambio de fase: grito de cristal, onda que empuja y breve invulnerabilidad
  if (!e.p2 && e.hp <= e.max * 0.5) {   // inmediato (bossGates.js)
    e.p2 = true; e.invul = true;
    setState(e, 'roar', Q.roar);
    showBanner('¡FASE 2!', 'La Reina se hace añicos… ¡y se rehace!', 1.8);
    sfxRoar(); addShake(0.9); haptic([60, 40, 60]);
    for (const c of RAINBOW) burst(e.x, e.y, c, 2, 300, { size: 5 });
    burst(e.x, e.y, LILAC, 24, 420, { size: 6, life: 0.7 });
    if (d < 300 && !pl.dead) { pl.vx += nx * 520; pl.vy += ny * 520; }
    // Escudo de Cristal (enemies.js → damageEnemy lo descuenta primero)
    e.qshield = e.qshieldMax = Math.round(e.max * Q.shield.frac);
    e.beamLen = Q.beamLen * Q.beam2.len;
    shoutText(e.x, e.y - e.r * 2.4, '¡ESCUDO DE CRISTAL!', '#FFFFFF', '#5BB8E8');
  }
  e.qshieldHit = Math.max(0, e.qshieldHit - dt * 4);

  switch (e.bs) {
    case 'intro':
    case 'roar':
      e.hit = Math.max(e.hit, 0.5 + 0.5 * Math.sin(e.bt * 30));
      if (e.bt <= 0) { e.invul = false; setState(e, 'walk', 0); }
      break;
    case 'walk': {
      // Flota a media distancia (≈300) rodeando a Kromi
      const want = d > 360 ? 1 : d < 240 ? -1 : 0;
      tx = (nx * want - ny * e.drift * 0.6) * speed; ty = (ny * want + nx * e.drift * 0.6) * speed;
      if (Math.random() < dt * 0.25) e.drift = -e.drift;
      e.cdFan -= dt; e.cdBeam -= dt; e.cdBounce -= dt; e.cdSweep -= dt;
      if (e.p2) { e.cdNova -= dt; e.cdSummon -= dt; e.cdMirror -= dt; e.cdWall -= dt; }
      if (e.p2 && e.cdMirror <= 0 && !mirrorsUp()) { e.cdMirror = Q.mirrorCd; setState(e, 'mirrorTell', tellK(0.9)); sfxCharge(false); }
      else if (e.p2 && e.cdWall <= 0 && !wall.on) { e.cdWall = Q.wallCd; setState(e, 'wallTell', Q.wallTell); sfxCharge(false); wallDir(e, pl); }
      else if (e.cdBounce <= 0 && d < 900) { e.cdBounce = Q.bounceCd; bounceAim(e, pl); setState(e, 'bounceTell', PIL.tell); sfxCharge(false); }
      else if (e.cdSweep <= 0 && d < 760) { e.cdSweep = Q.sweepCd; sweepAim(e, nx, ny); setState(e, 'sweepTell', Q.sweepTell); }
      else if (e.p2 && e.cdSummon <= 0 && addsAlive() < Q.maxAdds) { e.cdSummon = Q.summonCd; summon(e); }
      else if (e.p2 && e.cdNova <= 0 && d < 420) { setState(e, 'novaTell', Q.novaTell); sfxCharge(false); }
      else if (e.cdBeam <= 0 && d < 780) {
        e.ddx = nx; e.ddy = ny;           // dirección fija desde el aviso: se esquiva saliendo del carril
        setState(e, 'beamTell', Q.beamTell * (e.p2 ? Q.beam2.tell : 1));
        sfxCharge(false);
      } else if (e.cdFan <= 0 && d < 680) setState(e, 'fanTell', Q.fanTell);
      break;
    }
    case 'fanTell':
      if (e.bt <= 0) { fan(e, nx, ny); e.cdFan = Q.fanCd * (e.p2 ? 0.8 : 1); e.rec = 'beam'; setState(e, 'recover', 0.35); }
      break;
    case 'beamTell':
      if (Math.random() < 0.5) emit(e.x + e.ddx * e.r, e.y - e.r * 0.5 + e.ddy * e.r * 0.5, ICE, { vx: rand(-60, 60), vy: rand(-60, 60), life: 0.3, size: 4, drag: 3 });
      if (e.bt <= 0) { e.beamHit = false; e.beamT = 0; setState(e, 'beam', Q.beamTime); sfxCharge(true); addShake(0.4); }
      break;
    case 'beam': {
      e.beamT += dt;
      const ox = e.x, oy = e.y - e.r * 0.5;
      if (!e.beamHit && !pl.dead && distToSegment(pl.x, pl.y, ox, oy, ox + e.ddx * e.beamLen, oy + e.ddy * e.beamLen) < Q.beamW * 0.5 + pl.r * 0.6) {
        if (hurtPlayer(Q.beamDmg, -e.ddy, e.ddx, 2)) e.beamHit = true;
      }
      if (Math.random() < 0.6) { const k = rand(0.1, 1); burst(ox + e.ddx * e.beamLen * k, oy + e.ddy * e.beamLen * k, Math.random() < 0.5 ? ICE : LILAC, 1, 160, { size: 4, life: 0.3 }); }
      if (e.bt <= 0) { e.cdBeam = Q.beamCd * (e.p2 ? Q.beam2.cd : 1); e.rec = 'beam'; setState(e, 'recover', 0.55); }
      break;
    }
    case 'bounceTell':
      if (e.bt <= 0) { bounceTruncate(); e.beamHit = false; e.beamT = 0; setState(e, 'bounce', Q.bounceTime); sfxCharge(true); addShake(0.4); }
      break;
    case 'bounce': {   // Rayo Rebotante: Reina → pilar(es) → hacia donde estaba Kromi (y en «Y» con ★★★)
      e.beamT += dt;
      if (!e.beamHit && !pl.dead && bounceTouches(pl)) {
        if (shieldUp()) {   // Escudo Prismático: parry del rayo → contraataque a la Postura y sin daño
          e.beamHit = true;
          postureHit(e, 30); e.hit = 1;
          shoutText(pl.x, pl.y - pl.r * 2.6, '¡REFLEJADO!', '#FFFFFF', '#5BB8E8');
          burst(pl.x, pl.y - 20, ICE, 14, 300, { size: 5 }); sfxShieldTink(); haptic(20);
        } else if (hurtPlayer(Q.beamDmg, 0, 1, 2)) e.beamHit = true;
      }
      if (e.bt <= 0) { e.rec = 'beam'; setState(e, 'recover', 0.5); }
      break;
    }
    case 'sweepTell':
      if (e.bt <= 0) { e.sweepLeft = Q.sweepWaves; e.sweepT = 0; setState(e, 'sweep', Q.sweepWaves * Q.sweepGap + 0.2); }
      break;
    case 'sweep':
      if (e.sweepLeft > 0 && (e.sweepT -= dt) <= 0) { e.sweepT = Q.sweepGap; e.sweepLeft--; sweepWave(e); }
      if (e.bt <= 0) { e.rec = 'beam'; setState(e, 'recover', 0.4); }
      break;
    case 'mirrorTell':
      if (e.bt <= 0) { spawnMirrors(e); e.rec = 'nova'; setState(e, 'recover', 0.5); }
      break;
    case 'wallTell':
      if (e.bt <= 0) {
        Object.assign(wall, { on: true, x: wallSpawnX(e), dir: e.ddx, hit: false, t: 0 });
        shoutText(e.x, e.y - e.r * 2.4, '¡MURO DE CRISTAL!', '#FFFFFF', '#5BB8E8');
        sfxShieldBreak(); addShake(0.4);
        e.rec = 'nova'; setState(e, 'recover', 0.5);
      }
      break;
    case 'novaTell':
      e.hit = Math.max(e.hit, 0.3 * (1 - e.bt / e.tellDur));
      if (e.bt <= 0) { nova(e, pl); e.cdNova = Q.novaCd; setState(e, 'nova', 0.3); }
      break;
    case 'nova':
      if (e.bt <= 0) { e.rec = 'nova'; setState(e, 'recover', 0.6); }
      break;
    case 'recover':
      if (e.bt <= 0) setState(e, 'walk', 0);
      break;
  }

  const k = 1 - Math.exp(-T.accel * dt);
  e.vx += (tx - e.vx) * k; e.vy += (ty - e.vy) * k;
  e.x = clamp(e.x + e.vx * dt, area.wall + 50, area.w - area.wall - 50);
  e.y = clamp(e.y + e.vy * dt, area.wall + 90, area.h - area.wall - 40);
  collideWalls(e, 0, e.r * 0.8);
  if (e.atkCd <= 0 && !pl.dead && d < e.r + pl.r + 6) { if (hurtPlayer(T.dmg, nx, ny, 2)) e.atkCd = 1; }
  if (e.bs === 'beamTell' || e.bs === 'beam') e.face = e.ddx >= 0 ? 1 : -1;
  else if (Math.abs(dx) > 16) e.face = dx > 0 ? 1 : -1;
}

// ---------- Dibujo ----------
// Capa de suelo: carril del Rayo Prisma y círculo de la Nova
export function drawQueenGround(ctx, e, time) {
  if (!e || !e.alive) return;
  // Cristales del Rayo Rebotante (siempre a la vista durante el duelo)
  for (const q of pillars) if (q.on) crystalPylon(ctx, q.x, q.y, time, e.bs === 'bounceTell' || e.bs === 'bounce', q);
  if (e.bs === 'bounceTell' && pathN > 1) {   // línea quebrada de aviso: muestra cada rebote (y la «Y» con ★★★)
    const k = 1 - e.bt / e.tellDur;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = `rgba(183,156,255,${0.18 + 0.3 * k})`; ctx.lineWidth = Q.beamW * 1.2;
    bouncePath(ctx); ctx.stroke();
    ctx.strokeStyle = LILAC; ctx.lineWidth = 4; ctx.setLineDash([16, 10]); ctx.lineDashOffset = -time * 80;
    bouncePath(ctx); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
  if (e.bs === 'sweepTell') {   // abanico de líneas rojas con 2 pasillos verdes
    ctx.save();
    ctx.translate(e.x, e.y + e.r * 0.4);
    for (let i = 0; i < Q.sweepN; i++) {
      const a = sweepDir(e, i), gap = isGap(e, i);
      ctx.strokeStyle = gap ? 'rgba(74,227,181,0.75)' : 'rgba(255,77,109,0.45)';
      ctx.lineWidth = gap ? 10 : 4;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * 60, Math.sin(a) * 40); ctx.lineTo(Math.cos(a) * 520, Math.sin(a) * 360); ctx.stroke();
    }
    ctx.restore();
  }
  if (e.bs === 'wallTell') {   // dónde nacerá el Muro
    const x = wallSpawnX(e);
    ctx.fillStyle = `rgba(143,227,255,${0.15 + 0.2 * Math.sin(time * 20) ** 2})`;
    ctx.fillRect(x - Q.wallW, area.wall, Q.wallW * 2, area.h - area.wall * 2);
  }
  if (e.bs === 'beamTell') {
    const L = e.beamLen, W = Q.beamW * 1.3, k = 1 - e.bt / e.tellDur;
    ctx.save();
    ctx.translate(e.x, e.y + e.r * 0.4);
    ctx.rotate(Math.atan2(e.ddy, e.ddx));
    ctx.fillStyle = `rgba(183,156,255,${0.14 + 0.22 * k})`;
    ctx.beginPath(); ctx.roundRect(0, -W / 2, L, W, W / 2); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = LILAC; ctx.setLineDash([16, 10]); ctx.lineDashOffset = -time * 80; ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = LILAC;
    for (let i = 0; i < 6; i++) {
      const x = (time * 300 + i * 150) % L;
      ctx.beginPath(); ctx.moveTo(x, -W * 0.25); ctx.lineTo(x + 22, 0); ctx.lineTo(x, W * 0.25); ctx.lineTo(x + 8, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  if (e.bs === 'novaTell') {
    const k = 1 - e.bt / e.tellDur, R = Q.novaR;
    ctx.save();
    ctx.translate(e.x, e.y + e.r * 0.5);
    ctx.scale(1, 0.62);
    ctx.fillStyle = 'rgba(183,156,255,0.16)';
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(143,227,255,0.3)';
    ctx.beginPath(); ctx.arc(0, 0, R * k, 0, TAU); ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = LILAC; ctx.setLineDash([18, 12]); ctx.lineDashOffset = -time * 60;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
  }
}

// Daño al Escudo de Cristal (enemies.js → damageEnemy): devuelve el daño que pasa a la vida
export function queenShieldAbsorb(e, amt, o) {
  if (!(e.qshield > 0)) return amt;
  const mul = o.reaction ? Q.shield.reactMul : 1;
  const take = Math.min(e.qshield, amt * mul);
  e.qshield -= take; e.qshieldHit = 1;
  if (Math.random() < 0.3) burst(e.x + rand(-e.r, e.r), e.y - e.r * rand(0.4, 1.4), ICE, 2, 160, { size: 4 });
  if (e.qshield <= 0) {
    e.qshield = 0;
    shoutText(e.x, e.y - e.r * 2.4, '¡ESCUDO ROTO!', '#FFFFFF', '#5BB8E8');
    burst(e.x, e.y - e.r * 0.6, ICE, 26, 420, { size: 6, life: 0.7 });
    burst(e.x, e.y - e.r * 0.6, '#ffffff', 1, 0, { kind: 2, size: e.r * 4, life: 0.4 });
    sfxShieldBreak(); addShake(0.5); haptic([30, 20, 40]);
  }
  return amt - take / mul;
}

// Burbuja facetada del Escudo de Cristal (encima de la Reina)
function drawQueenShield(ctx, e, time) {
  const R = e.r * 1.45, k = e.qshield / (e.qshieldMax || 1), n = 8;
  ctx.save();
  ctx.translate(e.x, e.y - e.r * 0.55);
  ctx.rotate(time * 0.4);
  ctx.beginPath();
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU; ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R * 1.08); }
  ctx.closePath();
  ctx.fillStyle = `rgba(143,227,255,${0.12 + 0.18 * e.qshieldHit})`; ctx.fill();
  ctx.lineWidth = 3 + 3 * k; ctx.strokeStyle = `rgba(190,240,255,${0.45 + 0.4 * k})`; ctx.stroke();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.beginPath(); ctx.arc(0, 0, R * 0.78, -2.4, -1.6); ctx.stroke();
  ctx.restore();
}

// Sobre las entidades: el Rayo Prisma (cinta de cristal con contorno, núcleo blanco y destellos) y el escudo
function crystalPylon(ctx, x, y, time, lit, q) {
  const h = 74, w = 26;
  ctx.save();
  ctx.translate(x + (q?.hit ? Math.sin(time * 90) * 3 * q.hit : 0), y);
  ctx.fillStyle = 'rgba(35,33,54,0.25)';
  ctx.beginPath(); ctx.ellipse(0, 8, w * 1.2, 9, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0, -h); ctx.lineTo(w, -h * 0.45); ctx.lineTo(w * 0.7, 6); ctx.lineTo(-w * 0.7, 6); ctx.lineTo(-w, -h * 0.45); ctx.closePath();
  ctx.fillStyle = lit ? '#E6F8FF' : '#B9E9FF'; ctx.fill();
  ctx.lineWidth = OUTLINE_W; ctx.strokeStyle = OUT; ctx.stroke();
  ctx.fillStyle = lit ? `rgba(183,156,255,${0.5 + 0.4 * Math.sin(time * 18)})` : 'rgba(183,156,255,0.45)';
  ctx.beginPath(); ctx.moveTo(0, -h); ctx.lineTo(w * 0.35, -h * 0.45); ctx.lineTo(0, 4); ctx.lineTo(-w * 0.35, -h * 0.45); ctx.closePath(); ctx.fill();
  if (q && q.hp < PIL.hp) {   // grietas según el daño
    ctx.strokeStyle = OUT; ctx.lineWidth = 2.5; ctx.beginPath();
    ctx.moveTo(-w * 0.5, -h * 0.55); ctx.lineTo(-w * 0.1, -h * 0.4); ctx.lineTo(-w * 0.3, -h * 0.2);
    if (q.hp < PIL.hp * 0.5) { ctx.moveTo(w * 0.55, -h * 0.35); ctx.lineTo(w * 0.15, -h * 0.25); ctx.lineTo(w * 0.3, -h * 0.05); }
    ctx.stroke();
  }
  ctx.restore();
}
function bouncePath(ctx) {
  ctx.beginPath(); ctx.moveTo(path[0].x, path[0].y);
  for (let i = 1; i < pathN; i++) ctx.lineTo(path[i].x, path[i].y);
  if (yEnd.on) { const B = path[pathN - 2]; ctx.moveTo(B.x, B.y); ctx.lineTo(yEnd.x, yEnd.y); }
}
// Reflejo ilusorio: el cuadro de la Reina, translúcido y teñido de lila (o un espejo facetado sin atlas)
function drawMirror(ctx, m, e, time) {
  const A = atlases.reina, a = Math.min(1, m.t * 2, (Q.mirrorTime - m.t) * 4) * (0.55 + 0.15 * Math.sin(time * 6));
  ctx.save();
  ctx.globalAlpha = a;
  if (A?.move?.[0]) {
    const fr = A.move[0], k = (e.r * e.T.sw) / A.refW, W = fr.w * k, H = fr.h * k;
    ctx.translate(m.x, m.y + e.r * e.T.base + e.r * 0.04); ctx.scale(m.x < e.x ? 1 : -1, 1);
    ctx.drawImage(fr.cv, -fr.ax * k, -fr.ay * k, W, H);
    ctx.globalAlpha = a * (0.45 + 0.4 * m.hit);
    ctx.drawImage(silhouette(fr, LILAC), -fr.ax * k, -fr.ay * k, W, H);
  } else {
    ctx.translate(m.x, m.y);
    ctx.beginPath(); ctx.moveTo(0, -110); ctx.lineTo(34, -50); ctx.lineTo(0, 10); ctx.lineTo(-34, -50); ctx.closePath();
    ctx.fillStyle = LILAC; ctx.fill(); ctx.lineWidth = OUTLINE_W; ctx.strokeStyle = OUT; ctx.stroke();
  }
  ctx.restore();
}
function drawWall(ctx, time) {
  const W = Q.wallW, y0 = area.wall + 10, H = area.h - area.wall * 2 - 20;
  ctx.save();
  ctx.fillStyle = 'rgba(143,227,255,0.55)';
  ctx.fillRect(wall.x - W, y0, W * 2, H);
  ctx.lineWidth = OUTLINE_W; ctx.strokeStyle = OUT; ctx.strokeRect(wall.x - W, y0, W * 2, H);
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3;
  for (let y = y0 + ((time * 120) % 60); y < y0 + H; y += 60) { ctx.beginPath(); ctx.moveTo(wall.x - W + 4, y); ctx.lineTo(wall.x + W - 4, y - 24); ctx.stroke(); }
  ctx.restore();
}

export function drawQueenFx(ctx, e, time) {
  if (e?.alive) for (const m of mirrors) if (m.on) drawMirror(ctx, m, e, time);
  if (e?.alive && wall.on) drawWall(ctx, time);
  if (e?.alive && e.bs === 'bounce') drawBounce(ctx, e, time);
  if (e?.alive && e.exposed > 0) {   // núcleo expuesto: rombo brillante en el pecho
    const y = e.y - e.r * 1.1;
    ctx.save(); ctx.translate(e.x, y); ctx.rotate(time * 3);
    ctx.globalAlpha = 0.6 + 0.4 * Math.sin(time * 12);
    ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(12, 0); ctx.lineTo(0, 16); ctx.lineTo(-12, 0); ctx.closePath(); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#FFB82E'; ctx.stroke();
    ctx.restore();
  }
  if (e?.alive && e.qshield > 0) drawQueenShield(ctx, e, time);
  if (!e || !e.alive || e.bs !== 'beam') return;
  const a = Math.min(1, e.beamT * 10, e.bt * 6), L = e.beamLen, W = Q.beamW * (0.75 + 0.25 * a);
  ctx.save();
  ctx.translate(e.x + e.ddx * e.r * 0.6, e.y - e.r * 0.5 + e.ddy * e.r * 0.4);
  ctx.rotate(Math.atan2(e.ddy, e.ddx));
  ctx.globalAlpha = a;
  ctx.fillStyle = OUT;
  ctx.beginPath(); ctx.roundRect(0, -W / 2 - 4, L, W + 8, (W + 8) / 2); ctx.fill();
  ctx.fillStyle = LILAC;
  ctx.beginPath(); ctx.roundRect(0, -W / 2, L, W, W / 2); ctx.fill();
  ctx.fillStyle = ICE;
  ctx.beginPath(); ctx.roundRect(0, -W * 0.3, L, W * 0.6, W * 0.3); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.roundRect(0, -W * 0.12, L, W * 0.24, W * 0.12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 3; ctx.setLineDash([30, 22]); ctx.lineDashOffset = -time * 500;
  ctx.beginPath(); ctx.moveTo(10, -W * 0.36); ctx.lineTo(L - 20, -W * 0.36); ctx.stroke(); ctx.setLineDash([]);
  ctx.lineWidth = OUTLINE_W;
  ctx.globalAlpha = 1;
  ctx.restore();
}

// Rayo Rebotante encendido: cinta de cristal por los 3 tramos
function drawBounce(ctx, e, time) {
  const a = Math.min(1, e.beamT * 10, e.bt * 6), W = Q.beamW * (0.75 + 0.25 * a);
  ctx.save();
  ctx.globalAlpha = a; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const line = (w, c) => { ctx.lineWidth = w; ctx.strokeStyle = c; bouncePath(ctx); ctx.stroke(); };
  line(W + 8, OUT); line(W, LILAC); line(W * 0.6, ICE); line(W * 0.24, '#ffffff');
  ctx.restore();
  if (pathN > 1 && Math.random() < 0.5) { const i = (Math.random() * (pathN - 1)) | 0, k = Math.random(); burst(path[i].x + (path[i + 1].x - path[i].x) * k, path[i].y + (path[i + 1].y - path[i].y) * k, ICE, 1, 140, { size: 4, life: 0.3 }); }
  void time;
}
