// Espectro Espejismo — mini-jefe v1.0 (tipo 'espectro_espejismo', marca e.es; su clon falso es 'espectro_clon').
// Aparece en las oleadas 3, 8, 13, 18… del Abismo y en las salas Élite de la Campaña desde el Mundo 2.
// Patrones (rotan en orden, con un respiro entre ellos):
//  1. Emboscada en X: se desvanece, una GRIETA DE ESPEJO (0,6 s, siempre visible) marca dónde reaparece y
//     dos carriles cruzados anuncian el corte en X; reaparece y corta.
//  2. Espejismo: se multiplica en clones semitransparentes que mueren de 1 golpe; el real brilla esmeralda.
//     Todos se lanzan contra Kromi tras su aviso.
//  3. Estallido: carga un anillo de esquirlas de espejo, lo dispara y se desvanece (grieta → reaparece).
// Nivel (1 Base · 2 Furioso · 3 Abisal, por ciclo del Abismo o Pesadilla): más vida, respiros más cortos,
// más esquirlas y un clon extra. Rendimiento: grietas y cortes en objetos fijos (sin reservas por frame).
import { ESPECTRO as ES } from '../data/espectro.js';
import { OUTLINE_W } from '../config.js';
import { TAU, rand, clamp } from '../utils/math.js';
import { area } from '../world.js';
import { collideWalls } from '../walls.js';
import { fireInk } from '../projectiles.js';
import { hurtPlayer } from '../player.js';
import { spawnEnemy, enemies } from '../enemies.js';
import { burst, haptic } from '../fx.js';
import { addShake } from '../camera.js';
import { cdK, tellK } from '../difficulty.js';
import { OUT, floorShadow } from '../render/toon.js';
import { espectroFrames, loadEspectroFrames, silhouette, ESPECTRO_PIVOT } from '../assets.js';
import { sfxDash, sfxBossShot, sfxCharge, sfxShieldBreak } from '../audio.js';

const EMERALD = '#3EE0A8', MIRROR = '#DDF6FF', SCALE = 0.7;
const PATTERNS = ['ambush', 'mirage', 'burst'];
// Grieta de espejo y corte en X (uno por Espectro activo: solo hay uno a la vez)
const crack = { on: false, x: 0, y: 0, t: 0, dur: 1 };
const xcut = { on: false, x: 0, y: 0, a: 0, t: 0, dur: 1, flash: 0 };

export function clearEspectro() {
  crack.on = false; xcut.on = false; xcut.flash = 0;
}

// ---------- Init ----------
export function initEspectro(e, o = {}) {
  loadEspectroFrames();
  if (e.T.clone) {
    Object.assign(e, { es: true, clone: true, bs: 'float', bt: rand(0.3, 0.6), life: ES.mirage.life, z: 0, owner: o.owner || null, dashHit: false, hidden: false });
    return;
  }
  clearEspectro();
  Object.assign(e, { es: true, clone: false, bs: 'intro', bt: 1.0, z: 0, pat: 0, tier: 1, dashHit: false, hidden: false, next: '', orbit: Math.random() < 0.5 ? 1 : -1 });
}
// Nivel del mini-jefe (1 Base · 2 Furioso · 3 Abisal): vida y ritmo
export function setEspectroTier(e, tier) {
  const t = clamp(tier | 0, 1, 3), T = ES.tiers[t];
  e.tier = t;
  e.max = e.hp = Math.round(e.max * T.hp);
}
const tierOf = (e) => ES.tiers[e.tier || 1];

// ---------- Update ----------
export function updateEspectro(e, dt, pl) {
  e.aggro = true;
  e.bt -= dt;
  if (e.clone) { updateClone(e, dt, pl); return; }
  const dx = pl.x - e.x, dy = pl.y - e.y, d = Math.hypot(dx, dy) || 1;
  if (Math.abs(dx) > 10) e.face = dx > 0 ? 1 : -1;
  const M = area.wall + 40, Tt = tierOf(e);
  switch (e.bs) {
    case 'intro': if (e.bt <= 0) idle(e); break;
    case 'idle': {   // flota en órbita a media distancia
      const want = 250, rad = (d - want) / want;
      const tx = (dx / d) * rad * e.T.speed - (dy / d) * e.orbit * e.T.speed * 0.55;
      const ty = (dy / d) * rad * e.T.speed + (dx / d) * e.orbit * e.T.speed * 0.55;
      const k = 1 - Math.exp(-e.T.accel * dt);
      e.vx += (tx - e.vx) * k; e.vy += (ty - e.vy) * k;
      move(e, dt, M);
      if (e.bt <= 0) startPattern(e, pl);
      break;
    }
    case 'vanish':   // se desvanece (intocable)
      slow(e, dt);
      if (e.bt <= 0) { e.hidden = true; e.bs = 'hidden'; e.bt = ES.ambush.hidden; }
      break;
    case 'hidden':
      if (e.bt <= 0) openCrack(e, pl);
      break;
    case 'crack':    // grieta de espejo: 0,6 s de aviso antes de reaparecer
      crack.t += dt;
      if (xcut.on) xcut.t += dt;
      if (e.bt <= 0) appear(e);
      break;
    case 'appear':
      if (e.bt <= 0) {
        if (e.next === 'slash') { e.bs = 'slash'; e.bt = 0.32; cutX(e, pl); }
        else idle(e);
      }
      break;
    case 'slash':
      if (e.bt <= 0) { e.bs = 'rec'; e.bt = ES.ambush.rec; }
      break;
    case 'rec':
      slow(e, dt);
      if (e.bt <= 0) idle(e);
      break;
    case 'mirageTell':   // aviso del Espejismo: los clones nacen al terminar
      slow(e, dt);
      if (e.bt <= 0) splitMirage(e, pl);
      break;
    case 'dashTell':
      slow(e, dt);
      if (e.bt <= 0) startDash(e, pl);
      break;
    case 'dash':
      move(e, dt, M);
      dashHit(e, pl, ES.mirage.dmg + 4);
      if (e.bt <= 0) { e.vx *= 0.25; e.vy *= 0.25; e.bs = 'rec'; e.bt = 0.55; }
      break;
    case 'burstTell':
      slow(e, dt);
      if (e.bt <= 0) fireBurst(e, Tt);
      break;
    case 'burst':
      if (e.bt <= 0) { e.next = 'idle'; vanish(e); }
      break;
    default: idle(e);
  }
  if (xcut.flash > 0) xcut.flash -= dt;
}

function move(e, dt, M) {
  e.x = clamp(e.x + e.vx * dt, M, area.w - M);
  e.y = clamp(e.y + e.vy * dt, M, area.h - M);
  collideWalls(e, 0, e.r * 0.8);
}
function slow(e, dt) { const k = 1 - Math.exp(-6 * dt); e.vx -= e.vx * k; e.vy -= e.vy * k; }

function idle(e) {
  const [a, b] = ES.idle;
  e.bs = 'idle'; e.bt = cdK(rand(a, b)) * tierOf(e).cd; e.invul = false; e.hidden = false; e.dashHit = false;
  if (Math.random() < 0.35) e.orbit = -e.orbit;
}
function startPattern(e, pl) {
  const p = PATTERNS[e.pat++ % PATTERNS.length];
  if (p === 'ambush') { e.next = 'slash'; vanish(e); }
  else if (p === 'mirage') { e.bs = 'mirageTell'; e.bt = tellK(ES.mirage.tell); sfxCharge(); }
  else { e.bs = 'burstTell'; e.bt = tellK(ES.burst.tell); e.tellDur = e.bt; sfxCharge(); }
}
function vanish(e) {
  e.bs = 'vanish'; e.bt = ES.ambush.vanish; e.invul = true;
  burst(e.x, e.y - 60, MIRROR, 10, 220, { size: 4, life: 0.45 });
  burst(e.x, e.y - 60, EMERALD, 6, 160, { size: 3.5, life: 0.4 });
  sfxDash();
}
// Grieta de espejo donde reaparecerá (detrás de Kromi en la emboscada; lejos en el estallido)
function openCrack(e, pl) {
  const M = area.wall + 70;
  let x, y;
  if (e.next === 'slash') {
    const a = rand(0, TAU);
    x = pl.x + Math.cos(a) * 150; y = pl.y + Math.sin(a) * 110;
    // Corte en X centrado en Kromi (se fija al abrir la grieta: hay que salir de los carriles)
    Object.assign(xcut, { on: true, x: pl.x, y: pl.y, a: rand(0.55, 0.95), t: 0, dur: ES.crackTell, flash: 0 });
  } else {
    const a = rand(0, TAU);
    x = pl.x + Math.cos(a) * 300; y = pl.y + Math.sin(a) * 210;
  }
  e.x = clamp(x, M, area.w - M); e.y = clamp(y, M + 30, area.h - M);
  e.vx = e.vy = 0;
  Object.assign(crack, { on: true, x: e.x, y: e.y + e.r * e.T.base, t: 0, dur: ES.crackTell });
  e.bs = 'crack'; e.bt = ES.crackTell;   // 0,6 s fijos: el aviso no se acorta con la dificultad
}
function appear(e) {
  crack.on = false;
  e.hidden = false; e.invul = false;
  e.bs = 'appear'; e.bt = 0.18;
  burst(e.x, e.y - 50, MIRROR, 14, 300, { size: 4.5, life: 0.5 });
  burst(e.x, e.y - 50, '#ffffff', 1, 0, { kind: 2, size: 120, life: 0.3 });
  sfxShieldBreak();
  addShake(0.25);
}
// Corte en X: dos carriles cruzados sobre el punto marcado
function cutX(e, pl) {
  const A = ES.ambush, L = A.len, W = A.width + (pl.r || 26);
  xcut.flash = 0.22; xcut.on = false;
  let hit = false;
  for (let s = -1; s <= 1; s += 2) {
    const ang = s * xcut.a, ux = Math.cos(ang), uy = Math.sin(ang);
    const rx = pl.x - xcut.x, ry = pl.y - xcut.y;
    const along = rx * ux + ry * uy, perp = Math.abs(-rx * uy + ry * ux);
    if (Math.abs(along) < L && perp < W) hit = true;
  }
  if (hit) {
    const dx = pl.x - e.x, dy = pl.y - e.y, d = Math.hypot(dx, dy) || 1;
    if (hurtPlayer(A.dmg, dx / d, dy / d, 2)) haptic(30);
  }
  burst(xcut.x, xcut.y, MIRROR, 16, 380, { size: 4, life: 0.4 });
  addShake(0.45);
  sfxDash();
}
// Espejismo: clones alrededor de Kromi; el real se cambia de sitio con uno de ellos
function splitMirage(e, pl) {
  const n = ES.mirage.clones + (e.tier >= 3 ? 1 : 0), M = area.wall + 70;
  const spots = n + 1, base = rand(0, TAU), realAt = (Math.random() * spots) | 0;
  for (let i = 0; i < spots; i++) {
    const a = base + (i / spots) * TAU;
    const x = clamp(pl.x + Math.cos(a) * 270, M, area.w - M), y = clamp(pl.y + Math.sin(a) * 190, M + 30, area.h - M);
    burst(x, y - 50, MIRROR, 8, 200, { size: 3.5, life: 0.4 });
    if (i === realAt) { e.x = x; e.y = y; e.vx = e.vy = 0; continue; }
    const c = spawnEnemy('espectro_clon', x, y, { owner: e });
    if (c) { c.grow = 1; c.aggro = true; c.bs = 'dashTell'; c.bt = tellK(0.55) + i * 0.12; }
  }
  e.bs = 'dashTell'; e.bt = tellK(0.55) + realAt * 0.12; e.tellDur = e.bt;
  sfxShieldBreak();
}
function startDash(e, pl) {
  const dx = pl.x - e.x, dy = pl.y - e.y, d = Math.hypot(dx, dy) || 1, sp = ES.mirage.dash;
  e.vx = (dx / d) * sp; e.vy = (dy / d) * sp;
  e.bs = 'dash'; e.bt = ES.mirage.dashT; e.dashHit = false;
  e.face = dx > 0 ? 1 : -1;
  sfxDash();
}
function dashHit(e, pl, dmg) {
  if (e.dashHit || pl.dead) return;
  const dx = pl.x - e.x, dy = pl.y - e.y, d = Math.hypot(dx, dy) || 1;
  if (d < e.r + (pl.r || 26) + 8 && hurtPlayer(dmg, dx / d, dy / d, e.T.mass)) e.dashHit = true;
}
// Estallido radial de esquirlas de espejo (antes de desvanecerse)
function fireBurst(e, Tt) {
  const B = ES.burst, n = B.shots + Tt.extra, off = rand(0, TAU), y = e.y - 50;
  for (let i = 0; i < n; i++) {
    const a = off + (i / n) * TAU;
    fireInk(e.x, y, Math.cos(a), Math.sin(a), B.speed, B.dmg, 1);
  }
  burst(e.x, y, EMERALD, 14, 320, { size: 4.5, life: 0.5 });
  burst(e.x, y, '#ffffff', 1, 0, { kind: 2, size: 150, life: 0.3 });
  sfxBossShot();
  addShake(0.35);
  e.bs = 'burst'; e.bt = 0.35;
}

// Clon falso: espera su turno, se lanza y luego flota hasta que se acaba (o cae el real)
function updateClone(e, dt, pl) {
  e.life -= dt;
  const o = e.owner;
  if (e.life <= 0 || !o || !o.alive) { shatter(e); return; }
  const dx = pl.x - e.x, dy = pl.y - e.y, d = Math.hypot(dx, dy) || 1;
  if (Math.abs(dx) > 10) e.face = dx > 0 ? 1 : -1;
  const M = area.wall + 40;
  if (e.bs === 'dashTell') { slow(e, dt); if (e.bt <= 0) startDash(e, pl); return; }
  if (e.bs === 'dash') {
    move(e, dt, M); dashHit(e, pl, e.T.dmg);
    if (e.bt <= 0) { e.vx *= 0.25; e.vy *= 0.25; e.bs = 'float'; e.bt = rand(1.4, 2.2); }
    return;
  }
  // flota cerca y repite la embestida (con el mismo aviso)
  const want = 220, rad = (d - want) / want;
  const k = 1 - Math.exp(-e.T.accel * dt);
  e.vx += ((dx / d) * rad * e.T.speed - e.vx) * k; e.vy += ((dy / d) * rad * e.T.speed - e.vy) * k;
  move(e, dt, M);
  if (e.bt <= 0) { e.bs = 'dashTell'; e.bt = tellK(0.55); e.tellDur = e.bt; }
}
// El clon se rompe sin premio (no cuenta como baja)
function shatter(e) {
  if (!e.alive) return;
  e.alive = false; e.remove = true; e.dieT = 0;
  burst(e.x, e.y - 40, MIRROR, 10, 240, { size: 3.5, life: 0.4 });
}
// Al caer el real, sus clones se quiebran
export function espectroDown() {
  clearEspectro();
  for (const c of enemies) if (c.alive && c.clone) shatter(c);
}

// ---------- Dibujo ----------
function pose(e, time) {
  if (!e.alive) return 'defeat_01';
  const k = (n) => (Math.floor(time * 6 + e.phase) % n);
  switch (e.bs) {
    case 'vanish': return e.bt > ES.ambush.vanish * 0.5 ? 'vanish_01' : 'vanish_02';
    case 'appear': return 'appear_01';
    case 'slash': return e.bt > 0.16 ? 'slash_01' : 'slash_02';
    case 'mirageTell': return 'mirage_01';
    case 'dashTell': return 'slash_01';
    case 'dash': return 'slash_02';
    case 'burstTell': return 'burst_01';
    case 'burst': return 'burst_02';
    default: return e.an.hurtT > 0 || e.hit > 0.7 ? 'hurt_01' : k(2) ? 'idle_02' : 'idle_01';
  }
}
export function drawEspectroShadow(ctx, e) {
  if (e.hidden || e.bs === 'crack') return;
  const a = (e.alive ? 1 : e.an.alpha) * (e.clone ? 0.5 : 1) * (e.bs === 'vanish' ? clamp(e.bt / ES.ambush.vanish, 0, 1) : 1);
  floorShadow(ctx, e.x, e.y + e.r * e.T.base, e.r * 1.15 * a, e.r * 0.32 * a);
}
export function drawEspectro(ctx, e, time) {
  if (e.hidden || e.bs === 'crack') return;
  const fr = espectroFrames[pose(e, time)] || espectroFrames.idle_01;
  const by = e.y + e.r * e.T.base, bob = e.alive ? Math.sin(time * 3 + e.phase) * 5 - 8 : 0;
  const g = e.alive ? Math.max(0.01, Math.min(1, e.grow * 1.2)) : 1;
  let A = (e.alive ? 1 : Math.max(0, e.an.alpha)) * (e.clone ? 0.5 : 1);
  if (e.bs === 'vanish') A *= clamp(e.bt / ES.ambush.vanish, 0, 1);
  ctx.save();
  ctx.translate(e.x, by + bob);
  ctx.scale(e.face * g * (1 + 0.05 * e.hit), g * (1 - 0.04 * e.hit));
  if (fr) {
    const P = ESPECTRO_PIVOT, W = fr.w * SCALE, H = fr.h * SCALE, X = -P.x * SCALE, Y = -P.y * SCALE;
    // Brillo esmeralda del real (más intenso mientras hay clones o en su aviso)
    if (!e.clone && e.alive) {
      const strong = e.bs === 'dashTell' || e.bs === 'mirageTell';
      ctx.globalAlpha = A * (strong ? 0.55 + 0.25 * Math.sin(time * 16) : 0.28 + 0.1 * Math.sin(time * 4));
      ctx.drawImage(silhouette(fr, EMERALD), X - 6, Y - 6, W + 12, H + 12);
    }
    ctx.globalAlpha = A;
    ctx.drawImage(fr.cv, X, Y, W, H);   // el clon: mismo sprite, semitransparente y sin brillo esmeralda
    const tell = /Tell$/.test(e.bs) ? 0.2 + 0.2 * Math.sin(time * 18) : 0;
    if (tell > 0) { ctx.globalAlpha = A * tell; ctx.drawImage(silhouette(fr, e.clone ? MIRROR : '#FF4FA3'), X, Y, W, H); }
    if (e.flash > 0) { ctx.globalAlpha = A * Math.min(1, e.flash * 1.1); ctx.drawImage(silhouette(fr, '#ffffff'), X, Y, W, H); }
  } else drawFallback(ctx, e, A);
  ctx.restore();
}
function drawFallback(ctx, e, A) {
  ctx.globalAlpha = A;
  ctx.lineWidth = OUTLINE_W; ctx.strokeStyle = OUT; ctx.lineJoin = 'round';
  ctx.fillStyle = '#4B3A78';
  ctx.beginPath(); ctx.moveTo(-46, 0); ctx.quadraticCurveTo(-40, -110, 0, -150); ctx.quadraticCurveTo(40, -110, 46, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = e.clone ? MIRROR : EMERALD;
  ctx.beginPath(); ctx.ellipse(-12, -112, 6, 4, 0, 0, TAU); ctx.ellipse(12, -112, 6, 4, 0, 0, TAU); ctx.fill();
}

// Suelo: grieta de espejo (0,6 s) y carriles del corte en X
export function drawEspectroGround(ctx, time) {
  if (crack.on) {
    const k = clamp(crack.t / crack.dur, 0, 1), R = 30 + 50 * k;
    ctx.save();
    ctx.translate(crack.x, crack.y); ctx.scale(1, 0.5);
    ctx.globalAlpha = 0.35 + 0.4 * k;
    ctx.fillStyle = 'rgba(62,224,168,0.25)';
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.strokeStyle = MIRROR; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + 0.3, r1 = R * (0.55 + 0.4 * ((i * 37) % 10) / 10);
      ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r1 * 0.5, Math.sin(a) * r1 * 0.5 + 6); ctx.lineTo(Math.cos(a + 0.12) * r1, Math.sin(a + 0.12) * r1);
    }
    ctx.stroke();
    ctx.strokeStyle = EMERALD; ctx.lineWidth = 3 + 3 * Math.sin(time * 20);
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
    ctx.restore();
  }
  if (xcut.on || xcut.flash > 0) {
    const L = ES.ambush.len, W = ES.ambush.width, on = xcut.on, k = on ? clamp(xcut.t / xcut.dur, 0, 1) : 1;
    ctx.save();
    ctx.translate(xcut.x, xcut.y);
    for (let s = -1; s <= 1; s += 2) {
      ctx.save();
      ctx.rotate(s * xcut.a);
      ctx.globalAlpha = on ? 0.18 + 0.32 * k : xcut.flash / 0.22;
      ctx.fillStyle = on ? '#FF4FA3' : '#FFFFFF';
      ctx.fillRect(-L, -W * (on ? k : 1), L * 2, W * 2 * (on ? k : 1));
      if (on) { ctx.globalAlpha = 0.7; ctx.strokeStyle = '#FF4FA3'; ctx.lineWidth = 2; ctx.strokeRect(-L, -W, L * 2, W * 2); }
      ctx.restore();
    }
    ctx.restore();
  }
}
