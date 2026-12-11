// Disparos por color (pool, estilo caricatura), bolas de tinta enemigas (pool) y Rayo Arcoíris.
import { cosPerk } from './customization.js';
import { hitsProp } from './props.js';
import { barrelAt, barrelsInRadius, damageBarrel } from './barrels.js';
import { TUNING, COLORS, RAINBOW, LIMITS, OUTLINE_W } from './config.js';
import { area } from './world.js';
import { hitsWall } from './walls.js';
import { hurtPlayer, player, swallowInk } from './player.js';
import { parryUnlocked } from './alchemy.js';
import { run, perk } from './blessings.js';
import { pas } from './passives.js';
import { cleanInkAt, inkLanded } from './inkpools.js';
import { dropAcid } from './acid.js';
import { Pool } from './utils/pool.js';
import { TAU, rand, pick, angleDamp, distToSegment, shade } from './utils/math.js';
import { emit, burst, stamp, splash, haptic, sparkles } from './fx.js';
import { enemies as targets, damageEnemy as damageTarget, nearestEnemy as nearestTarget } from './enemies.js';
import { addShake, camera } from './camera.js';
import { puzzleAt, puzzlesInRadius, hitPuzzle } from './puzzles.js';
const pzTmp = [];
import { OUT, floorShadow, sparklePath } from './render/toon.js';

export const SHOT = {
  mint: { speed: 520, r: 7, dmg: 10, life: 0.75, cd: 0.32, cost: 0, recoil: 30, kick: 3.5, trail: 0.05, color: COLORS.mint },
  red: { speed: 330, r: 10, dmg: 0, life: 0.85, cd: 0.55, cost: 6, aoe: 64, aoeDmg: 32, recoil: 70, kick: 6, trail: 0.035, color: COLORS.red },
  cyan: { speed: 760, r: 6, dmg: 7, life: 0.5, cd: 0.11, cost: 2, knock: 240, slow: 1.2, spread: 0.07, recoil: 12, kick: 1.8, trail: 0.06, color: COLORS.cyan },
  gold: { speed: 640, r: 7, dmg: 16, life: 0.8, cd: 0.28, cost: 4, bounces: 2, recoil: 35, kick: 3.5, trail: 0.04, color: COLORS.gold },
  // Mundo 2: Violeta perfora (hasta 3 enemigos) · Esmeralda deja un charco ácido que derrite escudos
  violet: { speed: 640, r: 7, dmg: 14, life: 0.8, cd: 0.3, cost: 4, pierce: 3, recoil: 28, kick: 3, trail: 0.035, color: COLORS.violet },
  emerald: { speed: 440, r: 9, dmg: 8, life: 0.62, cd: 0.5, cost: 6, recoil: 40, kick: 4.5, trail: 0.04, color: COLORS.emerald },
};

const pool = new Pool(LIMITS.projectiles, () => ({
  type: 'mint', x: 0, y: 0, vx: 0, vy: 0, r: 6, life: 0, bounces: 0, lastHit: null, trailT: 0, color: '#ffffff', spin: 0, mul: 1, hits: [],
}));


export function fireShot(type, x, y, dx, dy) {
  const d = SHOT[type];
  const p = pool.get();
  if (!p) return;
  p.type = type; p.x = x; p.y = y;
  const sp = d.speed * cosPerk.shotMul();   // + Cyber Arcade
  p.vx = dx * sp; p.vy = dy * sp;
  p.r = d.r * perk.shotSize(); p.life = d.life; p.bounces = (d.bounces || 0) + (type === 'gold' ? pas.goldBounce() : 0); p.mul = perk.shotDmg();
  p.lastHit = null; p.trailT = 0; p.color = d.color; p.spin = rand(0, TAU); p.hits.length = 0;
  burst(x, y, d.color, 4, 150, { size: 3.5, life: 0.25 });
}

function explode(x, y, mul = 1) {
  const d = SHOT.red, R = d.aoe * Math.sqrt(perk.shotSize()) * pas.redMul();
  mul *= pas.redMul();   // Fresa Coral: +15 % daño y radio
  for (const pz of puzzlesInRadius(x, y, R, pzTmp)) hitPuzzle(pz, 'red');
  cleanInkAt(x, y + 10, R * 0.8);
  barrelsInRadius(x, y + 10, R, (b) => damageBarrel(b, d.aoeDmg * mul));
  for (const t of targets) {
    if (!t.alive) continue;
    const dx = t.x - x, dy = t.y - y, dist = Math.hypot(dx, dy) || 1;
    if (dist < R + t.r) {
      const f = 1 - Math.max(0, dist - t.r) / R;
      const amt = d.aoeDmg * (0.5 + 0.5 * f) * mul;
      damageTarget(t, amt, dx / dist, dy / dist, { knock: 220 * f, color: COLORS.red, quiet: true, crit: amt >= 30, elem: 'red' });
    }
  }
  splash(x, y, 34, COLORS.red);
  burst(x, y, COLORS.red, 14, 320, { life: 0.5, size: 5 });
  burst(x, y, COLORS.gold, 6, 240, { life: 0.4, size: 4 });
  burst(x, y, '#ffffff', 1, 0, { kind: 2, size: d.aoe, life: 0.3 });
  burst(x, y, '#ffffff', 5, 120, { kind: 3, size: 9, life: 0.35 });
  sparkles(x, y, 3, 220);
  addShake(0.2);
}

// Onda de daño sin color (Dash Explosivo, Cristales Volátiles): no marca ni reacciona.
export function blast(x, y, R, dmg, color = '#ffffff') {
  cleanInkAt(x, y + 10, R * 0.8);
  for (const t of targets) {
    if (!t.alive || t.grow < 0.5) continue;
    const dx = t.x - x, dy = t.y - y, dist = Math.hypot(dx, dy) || 1;
    if (dist < R + t.r) damageTarget(t, dmg, dx / dist, dy / dist, { knock: 260, color, numColor: '#FFFFFF', quiet: true, crit: dmg >= 30 });
  }
  burst(x, y, color, 14, 320, { size: 5, life: 0.45 });
  burst(x, y, '#ffffff', 1, 0, { kind: 2, size: R, life: 0.3 });
  burst(x, y, '#ffffff', 4, 140, { kind: 3, size: 9, life: 0.3 });
  addShake(0.25);
}

// Devuelve true si el proyectil muere.
function onHit(p, t) {
  const d = SHOT[p.type];
  const sp = Math.hypot(p.vx, p.vy) || 1, nx = p.vx / sp, ny = p.vy / sp;
  switch (p.type) {
    case 'red':
      explode(p.x, p.y, p.mul);
      return true;
    case 'cyan':
      damageTarget(t, d.dmg * p.mul, nx, ny, { knock: d.knock, slow: d.slow, color: p.color, numColor: '#BDEFFF', elem: 'cyan' });
      return true;
    case 'gold': {
      damageTarget(t, d.dmg * p.mul, nx, ny, { knock: 60, color: p.color, numColor: COLORS.gold, elem: 'gold' });
      splash(p.x, p.y, 10, p.color);
      if (p.bounces > 0) {
        const n = nearestTarget(t.x, t.y, TUNING.goldBounceRange, t);
        if (n) {
          const dx = n.x - p.x, dy = n.y - p.y, dd = Math.hypot(dx, dy) || 1;
          p.vx = (dx / dd) * d.speed * cosPerk.shotMul(); p.vy = (dy / dd) * d.speed * cosPerk.shotMul();
          p.bounces--; p.lastHit = t; p.life = d.life;
          sparkles(p.x, p.y, 3, 200);
          return false;
        }
      }
      return true;
    }
    case 'violet':   // perforante: sigue de largo hasta su 3.er enemigo
      damageTarget(t, d.dmg * p.mul, nx, ny, { knock: 50, color: p.color, numColor: '#D9C2FF', elem: 'violet' });
      p.hits.push(t);
      burst(p.x, p.y, p.color, 4, 150, { size: 3.5, life: 0.25 });
      return p.hits.length >= d.pierce;
    case 'emerald':
      damageTarget(t, d.dmg * p.mul, nx, ny, { knock: 40, color: p.color, numColor: '#B6F25A', elem: 'emerald' });
      dropAcid(t.x, t.y + t.r * 0.5);   // el charco nace a los pies del enemigo
      return true;
    default:
      damageTarget(t, d.dmg * p.mul, nx, ny, { knock: 80, color: p.color });
      splash(p.x, p.y, 9, p.color);
      return true;
  }
}

export function updateProjectiles(dt) {
  const it = pool.items;
  for (let i = pool.count - 1; i >= 0; i--) {
    const p = it[i];
    const d = SHOT[p.type];
    p.life -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.spin += dt * 10;
    p.trailT -= dt;
    if (p.trailT <= 0) {
      p.trailT = d.trail;
      emit(p.x, p.y, p.color, { vx: rand(-25, 25) - p.vx * 0.05, vy: rand(-25, 25) - p.vy * 0.05, life: 0.25, size: p.r * 0.45, drag: 5 });
      if (p.type === 'cyan') stamp(p.x + rand(-3, 3), p.y + 12, rand(3, 5), p.color);
    }
    let dead = false;
    const W = area.wall;
    cleanInkAt(p.x, p.y + 12, p.r + 6);   // disparar sobre un charco de tinta lo limpia
    const pz = puzzleAt(p.x, p.y + 10, p.r);
    if (pz) { // obstáculo de puzle: solo cuenta el color correcto
      if (p.type === 'red') explode(p.x, p.y, p.mul); else { hitPuzzle(pz, p.type); burst(p.x, p.y, p.color, 4, 120, { size: 3 }); }
      pool.kill(i);
      continue;
    }
    const bar = barrelAt(p.x, p.y + 10, p.r);
    if (bar && p.type !== 'red') {   // barril: recibe el golpe del disparo (el rojo estalla y lo daña en área)
      const sp = Math.hypot(p.vx, p.vy) || 1;
      damageBarrel(bar, (d.dmg || 10) * p.mul, p.vx / sp, p.vy / sp);
      stamp(p.x, p.y + 8, p.r * 0.9, p.color); burst(p.x, p.y, p.color, 3, 90, { size: 3, life: 0.25 });
      dead = true;
    } else if (p.life <= 0 || p.x < W || p.y < W || p.x > area.w - W || p.y > area.h - W || hitsProp(p.x, p.y + 10, p.r) || hitsWall(p.x, p.y + 10, p.r * 0.6)) {
      if (p.type === 'red') explode(p.x, p.y, p.mul);
      else if (p.type === 'emerald') dropAcid(p.x, p.y + 12);
      else { stamp(p.x, p.y + 8, p.r * 0.9, p.color); burst(p.x, p.y, p.color, 3, 90, { size: 3, life: 0.25 }); }
      dead = true;
    } else {
      for (const t of targets) {
        if (!t.alive || t === p.lastHit || (p.hits.length && p.hits.includes(t))) continue;
        const dx = t.x - p.x, dy = t.y - p.y, rr = t.r + p.r;
        if (dx * dx + dy * dy < rr * rr) { dead = onHit(p, t); break; }
      }
    }
    if (dead) pool.kill(i);
  }
}

export function drawProjectiles(ctx) {
  const it = pool.items;
  for (let i = 0; i < pool.count; i++) floorShadow(ctx, it[i].x, it[i].y + 16, it[i].r * 0.9, it[i].r * 0.35);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (let i = 0; i < pool.count; i++) {
    const p = it[i];
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.type === 'cyan' || p.type === 'mint' || p.type === 'violet') {
      // Gota alargada en la dirección del vuelo
      ctx.rotate(Math.atan2(p.vy, p.vx));
      const r = p.r;
      ctx.beginPath();
      ctx.moveTo(r * 1.1, 0);
      ctx.bezierCurveTo(r * 1.1, -r * 1.05, -r * 0.4, -r, -r * 2.4, 0);
      ctx.bezierCurveTo(-r * 0.4, r, r * 1.1, r * 1.05, r * 1.1, 0);
      ctx.closePath();
      ctx.fillStyle = p.color; ctx.fill();
      ctx.lineWidth = OUTLINE_W * 0.85; ctx.strokeStyle = OUT; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath(); ctx.ellipse(r * 0.1, -r * 0.4, r * 0.5, r * 0.2, 0, 0, TAU); ctx.fill();
    } else {
      const r = p.type === 'red' ? p.r * (1 + 0.1 * Math.sin(p.spin * 2)) : p.r;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
      ctx.fillStyle = shade(p.color, -0.18);
      ctx.beginPath(); ctx.arc(r * 0.18, r * 0.22, r * 0.75, 0.1, Math.PI * 0.9); ctx.fill();
      ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU);
      ctx.lineWidth = OUTLINE_W * 0.85; ctx.strokeStyle = OUT; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath(); ctx.ellipse(-r * 0.32, -r * 0.38, r * 0.32, r * 0.18, -0.6, 0, TAU); ctx.fill();
      if (p.type === 'gold') {
        sparklePath(ctx, r * 1.1, -r * 1.1, r * 0.9, p.spin * 0.3);
        ctx.fillStyle = '#ffffff'; ctx.fill();
      }
    }
    ctx.restore();
  }
}

export function clearProjectiles() { pool.clear(); ink.clear(); beam.active = false; }

// ---------- Proyectiles enemigos: bolas de tinta (kind 0) y esquirlas de cristal (kind 1, Mundo 2) ----------
const ink = new Pool(LIMITS.ink, () => ({ x: 0, y: 0, vx: 0, vy: 0, r: 10, life: 0, dmg: 0, t: 0, kind: 0 }));
const SHARD = '#C9B6FF', SHARD_LIGHT = '#EAF6FF';

export function fireInk(x, y, dx, dy, speed, dmg, kind = 0) {
  const b = ink.get();
  if (!b) return;
  b.x = x; b.y = y; b.vx = dx * speed; b.vy = dy * speed; b.r = kind ? 9 : 10; b.life = 2.6; b.dmg = dmg; b.t = 0; b.kind = kind;
  if (kind) { burst(x, y, SHARD, 5, 150, { size: 3.5, life: 0.25 }); burst(x, y, '#ffffff', 2, 110, { kind: 1, size: 7, life: 0.25 }); return; }
  burst(x, y, COLORS.ink, 6, 140, { size: 4, life: 0.3 });
  burst(x, y, '#9B5DE5', 3, 110, { size: 3, life: 0.25 });
}

function inkSplat(b) {
  if (b.kind) {   // la esquirla se hace añicos (no deja charco)
    burst(b.x, b.y, SHARD, 7, 170, { size: 3.5, life: 0.3 });
    burst(b.x, b.y, '#ffffff', 2, 120, { kind: 1, size: 7, life: 0.3 });
    return;
  }
  splash(b.x, b.y + 10, 13, COLORS.ink);
  inkLanded(b.x, b.y);
  burst(b.x, b.y, COLORS.ink, 7, 160, { size: 4, life: 0.35 });
  burst(b.x, b.y, '#9B5DE5', 3, 120, { size: 3, life: 0.3 });
}

export function updateInk(dt) {
  const it = ink.items, W = area.wall;
  for (let i = ink.count - 1; i >= 0; i--) {
    const b = it[i];
    b.life -= dt; b.t += dt;
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (Math.random() < 0.35) emit(b.x, b.y, b.kind ? SHARD : COLORS.ink, { vx: rand(-20, 20), vy: rand(-20, 20), life: 0.3, size: 3, drag: 4 });
    let dead = b.life <= 0 || b.x < W || b.y < W || b.x > area.w - W || b.y > area.h - W || hitsWall(b.x, b.y + 10, 4) || hitsProp(b.x, b.y + 10, 4);
    if (!dead && !player.dead) {
      const dx = player.x - b.x, dy = player.y - b.y, rr = player.r * 0.8 + b.r;
      const sr = player.r * 1.35 + b.r;   // el Dash "traga" con un margen generoso
      if (player.dashT > 0 && parryUnlocked() && dx * dx + dy * dy < sr * sr) { swallowInk(b.x, b.y); ink.kill(i); continue; }
      if (dx * dx + dy * dy < rr * rr) {
        const sp = Math.hypot(b.vx, b.vy) || 1;
        hurtPlayer(b.dmg, b.vx / sp, b.vy / sp, 1.2);
        dead = true;
      }
    }
    if (dead) { if (b.life > 0) inkSplat(b); ink.kill(i); }
  }
}

export function drawInk(ctx) {
  const it = ink.items;
  for (let i = 0; i < ink.count; i++) floorShadow(ctx, it[i].x, it[i].y + 18, it[i].r * 0.9, it[i].r * 0.35);
  for (let i = 0; i < ink.count; i++) {
    const b = it[i], r = b.r, w = 1 + 0.12 * Math.sin(b.t * 22);
    if (b.kind) { drawShard(ctx, b); continue; }
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(Math.atan2(b.vy, b.vx));
    ctx.scale(w * 1.12, 1 / w);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU);
    ctx.fillStyle = '#4B3470'; ctx.fill();
    ctx.fillStyle = COLORS.inkDark;
    ctx.beginPath(); ctx.arc(r * 0.15, r * 0.2, r * 0.78, 0.1, Math.PI * 0.95); ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU);
    ctx.lineWidth = OUTLINE_W; ctx.strokeStyle = OUT; ctx.stroke();
    ctx.fillStyle = '#C9A8FF';
    ctx.beginPath(); ctx.ellipse(-r * 0.3, -r * 0.38, r * 0.34, r * 0.18, -0.5, 0, TAU); ctx.fill();
    ctx.restore();
  }
}

// Esquirla de cristal: rombo alargado lila con faceta clara, gira un poco al volar
function drawShard(ctx, b) {
  const r = b.r;
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(Math.atan2(b.vy, b.vx) + Math.sin(b.t * 18) * 0.12);
  ctx.beginPath(); ctx.moveTo(r * 1.9, 0); ctx.lineTo(0, -r * 0.75); ctx.lineTo(-r * 1.3, 0); ctx.lineTo(0, r * 0.75); ctx.closePath();
  ctx.fillStyle = SHARD; ctx.fill();
  ctx.lineWidth = OUTLINE_W * 0.85; ctx.lineJoin = 'round'; ctx.strokeStyle = OUT; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(r * 1.9, 0); ctx.lineTo(0, -r * 0.75); ctx.lineTo(-r * 0.2, 0); ctx.closePath();
  ctx.fillStyle = SHARD_LIGHT; ctx.fill();
  ctx.restore();
}

// ---------- Rayo Arcoíris ----------
export const beam = { active: false, t: 0, dur: TUNING.rainbowDur, angle: 0, len: TUNING.beamLen, x: 0, y: 0, paintAcc: 0, ringT: 0, ringK: 0 };

export function startBeam(angle) {
  beam.active = true;
  beam.t = beam.dur = player.beamDur;   // Chorro Arcoíris alarga el rayo
  beam.angle = angle;
  beam.paintAcc = 0;
  beam.ringT = 0; beam.ringK = 0;
}

// Arcoíris 360°: anillo de gotas Cian/Oro alrededor de Kromi (sí marcan: ¡combo de Tormentas!)
function ringShots(x, y) {
  const n = perk.ringN(), a0 = beam.ringK * 0.3;
  for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU; fireShot(i % 2 ? 'gold' : 'cyan', x + Math.cos(a) * 24, y + Math.sin(a) * 24, Math.cos(a), Math.sin(a)); }
  beam.ringK++;
}

export function updateBeam(dt, ox, oy, desired, time) {
  if (!beam.active) return;
  beam.t -= dt;
  if (beam.t <= 0) { beam.active = false; haptic(20); return; }
  beam.angle = angleDamp(beam.angle, desired, 7, dt);
  beam.x = ox; beam.y = oy;
  if (run.ring360 && (beam.ringT -= dt) <= 0) { beam.ringT = 0.75; ringShots(player.x, player.y); }
  const ca = Math.cos(beam.angle), sa = Math.sin(beam.angle);
  const ex = ox + ca * beam.len, ey = oy + sa * beam.len;
  const col = RAINBOW[((time * 10) | 0) % RAINBOW.length];

  for (const t of targets) {
    if (t.alive && distToSegment(t.x, t.y, ox, oy, ex, ey) < t.r + TUNING.beamWidth * 0.5) {
      damageTarget(t, TUNING.rainbowDps * player.beamDpsMul * dt, ca, sa, { knock: 300 * dt, color: col, quiet: true, numColor: COLORS.gold, beam: true });
      if (Math.random() < 0.25) sparkles(t.x, t.y, 1, 220);
    }
  }
  // El Rayo no abre puzles (cada obstáculo pide su color)
  for (let k = 1; k <= 5; k++) { const pz = puzzleAt(ox + ca * beam.len * k / 5, oy + sa * beam.len * k / 5 + 10, 24); if (pz) { hitPuzzle(pz, 'beam'); break; } }
  // Pinta el terreno a lo largo de la cinta
  beam.paintAcc += dt;
  while (beam.paintAcc > 0.035) {
    beam.paintAcc -= 0.035;
    const d = rand(40, beam.len);
    splash(ox + ca * d + rand(-12, 12), oy + sa * d + rand(-12, 12), rand(9, 16), pick(RAINBOW));
  }
  // Gotas y chispas que saltan a los lados
  for (let k = 0; k < 2; k++) {
    const d = rand(20, beam.len), side = (Math.random() < 0.5 ? -1 : 1) * rand(120, 260);
    emit(ox + ca * d, oy + sa * d, pick(RAINBOW), { vx: -sa * side + ca * 80, vy: ca * side + sa * 80 - 60, grav: 500, life: 0.5, size: rand(3.5, 6), drag: 2 });
  }
  if (Math.random() < 0.4) {
    const d = rand(20, beam.len);
    emit(ox + ca * d + rand(-25, 25), oy + sa * d + rand(-25, 25), '#ffffff', { kind: 1, life: 0.4, size: 8 });
  }
  camera.trauma = Math.max(camera.trauma, 0.28);
}

export function drawBeam(ctx, time) {
  if (!beam.active) return;
  const D = beam.dur;
  const a = Math.min(1, (D - beam.t) * 7, beam.t * 4);
  const L = beam.len, W = TUNING.beamWidth * a, n = RAINBOW.length, bw = W / n;
  const STEP = 16;
  const wave = (x) => Math.sin(x * 0.028 - time * 14) * 5 * Math.min(1, x / 90);
  const widen = (x) => 0.55 + 0.45 * Math.min(1, x / 70);

  ctx.save();
  ctx.translate(beam.x, beam.y);
  ctx.rotate(beam.angle);
  ctx.lineJoin = 'round';

  // Contorno: cinta oscura gruesa
  ctx.fillStyle = OUT;
  ctx.beginPath();
  for (let x = 0; x <= L; x += STEP) ctx.lineTo(x, wave(x) - (W * widen(x)) / 2 - 4);
  for (let x = L; x >= 0; x -= STEP) ctx.lineTo(x, wave(x) + (W * widen(x)) / 2 + 4);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath(); ctx.arc(L, wave(L), W / 2 + 4, 0, TAU); ctx.fill();

  // Bandas de color planas con bordes definidos
  for (let k = 0; k < n; k++) {
    ctx.fillStyle = RAINBOW[k];
    ctx.beginPath();
    for (let x = 0; x <= L; x += STEP) { const w = W * widen(x); ctx.lineTo(x, wave(x) - w / 2 + (w / n) * k); }
    for (let x = L; x >= 0; x -= STEP) { const w = W * widen(x); ctx.lineTo(x, wave(x) - w / 2 + (w / n) * (k + 1) + 0.6); }
    ctx.closePath();
    ctx.fill();
  }
  // Brillo superior animado
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = Math.max(1, bw * 0.45);
  ctx.lineCap = 'round';
  ctx.setLineDash([34, 20]);
  ctx.lineDashOffset = -time * 260;
  ctx.beginPath();
  for (let x = 24; x <= L - 20; x += STEP) ctx.lineTo(x, wave(x) - (W * widen(x)) / 2 + bw * 0.55);
  ctx.stroke();
  ctx.setLineDash([]);

  // Estallido en la punta
  const tx = L, ty = wave(L), rot = time * 6;
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const ang = rot + (i / 16) * TAU, r = (i % 2 ? 16 : 30) * (0.7 + 0.3 * a);
    ctx.lineTo(tx + Math.cos(ang) * r, ty + Math.sin(ang) * r);
  }
  ctx.closePath();
  ctx.fillStyle = COLORS.gold; ctx.fill();
  ctx.lineWidth = OUTLINE_W; ctx.strokeStyle = OUT; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(tx, ty, 9 * a, 0, TAU); ctx.fill();
  ctx.restore();
}
