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
import { TAU, rand, clamp, distToSegment } from './utils/math.js';
import { area } from './world.js';
import { collideWalls } from './walls.js';
import { fireInk } from './projectiles.js';
import { hurtPlayer } from './player.js';
import { enemies, spawnEnemy } from './enemies.js';
import { burst, sparkles, haptic, emit } from './fx.js';
import { addShake } from './camera.js';
import { showBanner } from './hud.js';
import { shoutText } from './reactions.js';
import { OUT } from './render/toon.js';
import { sfxRoar, sfxCharge, sfxBossShot, sfxShieldBreak } from './audio.js';

const Q = REINA.ai;
const LILAC = '#B79CFF', ICE = '#8FE3FF';

export function initQueen(e) {
  Object.assign(e, {
    bs: 'intro', bt: 1.2, tellDur: 1, p2: false, invul: true, z: 0, rec: '', beamLen: Q.beamLen, qshield: 0, qshieldMax: 0, qshieldHit: 0,
    cdFan: 1.6, cdBeam: 3, cdNova: 2.5, cdSummon: 5, ddx: 0, ddy: 1, beamHit: false, beamT: 0, drift: Math.random() < 0.5 ? 1 : -1,
  });
}

const addsAlive = () => { let n = 0; for (const e of enemies) if (e.alive && e.type === 'prismato') n++; return n; };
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
  for (const side of [-1, 1]) {
    const x = clamp(e.x + side * (e.r + 90), area.wall + 60, area.w - area.wall - 60), y = clamp(e.y + 60, area.wall + 80, area.h - area.wall - 60);
    const s = spawnEnemy('prismato', x, y);
    if (s) { burst(x, y, LILAC, 12, 220, { size: 4.5, up: 90 }); sparkles(x, y, 3, 180); }
  }
  e.hit = 0.8;
}

export function updateQueen(e, dt, pl) {
  const T = ENEMY.reina;
  e.bt -= dt;
  const dx = pl.x - e.x, dy = pl.y - e.y, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d;
  const slowK = e.frozen > 0 ? 0.35 : e.slow > 0 ? 0.6 : 1;
  const speed = (e.p2 ? Q.speed2 : T.speed) * slowK;
  let tx = 0, ty = 0;

  // Cambio de fase: grito de cristal, onda que empuja y breve invulnerabilidad
  if (!e.p2 && e.hp <= e.max * 0.5 && e.bs !== 'beam') {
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
      e.cdFan -= dt; e.cdBeam -= dt;
      if (e.p2) { e.cdNova -= dt; e.cdSummon -= dt; }
      if (e.p2 && e.cdSummon <= 0 && addsAlive() < Q.maxAdds) { e.cdSummon = Q.summonCd; summon(e); }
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
export function drawQueenFx(ctx, e, time) {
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
