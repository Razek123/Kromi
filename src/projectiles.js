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
import { zapBolt, solarFire } from './reactions.js';
import { Pool } from './utils/pool.js';
import { diff, abyssK } from './difficulty.js';
import { TAU, rand, pick, angleDamp, distToSegment, shade } from './utils/math.js';
import { emit, burst, stamp, splash, haptic, sparkles } from './fx.js';
import { enemies as targets, damageEnemy as damageTarget, nearestEnemy as nearestTarget } from './enemies.js';
import { addShake, camera } from './camera.js';
import { puzzleAt, puzzlesInRadius, hitPuzzle } from './puzzles.js';
const pzTmp = [];
import { OUT, floorShadow, sparklePath } from './render/toon.js';
import { beamVfx } from './assets.js';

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
  type: 'mint', x: 0, y: 0, vx: 0, vy: 0, r: 6, life: 0, bounces: 0, lastHit: null, trailT: 0, color: '#ffffff', spin: 0, mul: 1, hits: [], zap: false, star: false,
}));


// o.zap: la gota encadena un rayo al impactar (Lluvia Eléctrica) · o.mul: multiplicador de daño por gota.
// La gota SIEMPRE es del color disparado (type): nunca se tiñe de otros colores ni de colores bloqueados.
export function fireShot(type, x, y, dx, dy, o = null) {
  const d = SHOT[type];
  const p = pool.get();
  if (!p) return;
  p.type = type; p.x = x; p.y = y;
  const sp = d.speed * cosPerk.shotMul();   // + Cyber Arcade
  p.vx = dx * sp; p.vy = dy * sp;
  p.r = d.r * perk.shotSize(); p.life = d.life; p.bounces = (d.bounces || 0) + (type === 'gold' ? pas.goldBounce() : 0); p.mul = perk.shotDmg() * (o?.mul || 1);
  p.lastHit = null; p.trailT = 0; p.color = d.color; p.spin = rand(0, TAU); p.hits.length = 0; p.zap = !!o?.zap; p.refl = false;
  burst(x, y, p.color, o ? 2 : 4, 150, { size: 3.5, life: 0.25 });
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

// ---------- Evoluciones ----------
// Lluvia Eléctrica: el impacto salta como rayo al enemigo vivo más cercano (sin marcar ni reaccionar)
const ZAP = { range: 170, dmg: 7 };
function chainZap(from, mul) {
  let best = null, bd = ZAP.range * ZAP.range;
  for (const e of targets) {
    if (!e.alive || e === from || e.grow < 0.5) continue;
    const d = (e.x - from.x) ** 2 + (e.y - from.y) ** 2;
    if (d < bd) { bd = d; best = e; }
  }
  if (!best) return;
  zapBolt(from.x, from.y - from.r * 0.5, best.x, best.y - best.r * 0.5);
  const dx = best.x - from.x, dy = best.y - from.y, d = Math.hypot(dx, dy) || 1;
  damageTarget(best, ZAP.dmg * mul, dx / d, dy / d, { knock: 60, color: '#7FE3FF', numColor: '#BDEFFF', quiet: true });
  burst(best.x, best.y - best.r * 0.4, '#7FE3FF', 3, 160, { size: 3, life: 0.25 });
}

// Cometa Solar: bola de fuego que sale con el Dash, golpea una vez a cada enemigo y deja fuego solar
const COMET = { speed: 880, life: 0.6, r: 22, dmg: 26, fireEvery: 0.1 };
const comets = Array.from({ length: 2 }, () => ({ on: false, x: 0, y: 0, vx: 0, vy: 0, t: 0, fireT: 0, hits: [] }));
export function launchComet(x, y, dx, dy) {
  const c = comets[0].on && !comets[1].on ? comets[1] : comets[0];
  Object.assign(c, { on: true, x, y, vx: dx * COMET.speed, vy: dy * COMET.speed, t: 0, fireT: 0 });
  c.hits.length = 0;
  burst(x, y, COLORS.orange, 10, 260, { size: 5, life: 0.4 });
}
function cometEnd(c) {
  c.on = false;
  blast(c.x, c.y, 90, 18, COLORS.orange);
  solarFire(c.x, c.y + 10, 62, 30, 1.2);
  burst(c.x, c.y, COLORS.gold, 12, 300, { size: 5, life: 0.5, up: 60 });
  burst(c.x, c.y, '#ffffff', 1, 0, { kind: 2, size: 80, life: 0.3 });
  addShake(0.25);
}
function updateComets(dt) {
  for (const c of comets) {
    if (!c.on) continue;
    c.t += dt;
    c.x += c.vx * dt; c.y += c.vy * dt;
    const W = area.wall;
    if (c.t >= COMET.life || c.x < W || c.y < W || c.x > area.w - W || c.y > area.h - W || hitsWall(c.x, c.y + 10, COMET.r * 0.5, true)) { cometEnd(c); continue; }
    if ((c.fireT -= dt) <= 0) { c.fireT = COMET.fireEvery * 2; solarFire(c.x, c.y + 12, 46, 26, 1.8); }
    emit(c.x, c.y, Math.random() < 0.5 ? COLORS.gold : COLORS.orange, { vx: -c.vx * 0.2 + rand(-60, 60), vy: -c.vy * 0.2 + rand(-60, 60), life: 0.35, size: rand(4, 7), drag: 3 });
    for (const t of targets) {
      if (!t.alive || c.hits.includes(t)) continue;
      const dx = t.x - c.x, dy = t.y - c.y, rr = t.r + COMET.r;
      if (dx * dx + dy * dy < rr * rr) {
        c.hits.push(t);
        const d = Math.hypot(dx, dy) || 1;
        damageTarget(t, COMET.dmg, dx / d, dy / d, { knock: 240, color: COLORS.orange, numColor: COLORS.gold, crit: true });
        burst(t.x, t.y, COLORS.orange, 6, 200, { size: 4, life: 0.3 });
      }
    }
  }
}
function drawComets(ctx, time) {
  for (const c of comets) {
    if (!c.on) continue;
    const a = Math.atan2(c.vy, c.vx), r = COMET.r;
    floorShadow(ctx, c.x, c.y + 26, r * 0.9, r * 0.3);
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(a);
    // Cola de fuego (3 capas planas) + núcleo con contorno
    for (const [col, k] of [[COLORS.red, 3.4], [COLORS.orange, 2.6], [COLORS.gold, 1.8]]) {
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.moveTo(r * 0.6, -r * 0.9); ctx.quadraticCurveTo(-r * k, -r * 0.5 + Math.sin(time * 30) * 4, -r * k * 1.15, 0);
      ctx.quadraticCurveTo(-r * k, r * 0.5 - Math.sin(time * 30) * 4, r * 0.6, r * 0.9); ctx.closePath(); ctx.fill();
    }
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU);
    ctx.fillStyle = '#FFE58A'; ctx.fill();
    ctx.lineWidth = OUTLINE_W; ctx.strokeStyle = OUT; ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.ellipse(r * 0.2, -r * 0.4, r * 0.42, r * 0.2, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
}
export function clearComets() { for (const c of comets) c.on = false; }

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

const STAR_C = ['#FFE680', '#FFFFFF', '#9FE8FF'];
export function updateProjectiles(dt) {
  updateComets(dt);
  const it = pool.items, stars = cosPerk.starTrail();
  for (let i = pool.count - 1; i >= 0; i--) {
    const p = it[i];
    const d = SHOT[p.type];
    p.life -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.spin += dt * 10;
    p.trailT -= dt;
    if (p.trailT <= 0) {
      p.trailT = d.trail;
      // Astro Prisma: una de cada dos gotas de estela es una chispa estelar (mismo número de partículas)
      if (stars && (p.star = !p.star)) emit(p.x, p.y, STAR_C[(p.spin * 3 | 0) % 3], { vx: rand(-30, 30) - p.vx * 0.06, vy: rand(-30, 30) - p.vy * 0.06, life: 0.32, size: 6, drag: 4, kind: 1 });
      else emit(p.x, p.y, p.color, { vx: rand(-25, 25) - p.vx * 0.05, vy: rand(-25, 25) - p.vy * 0.05, life: 0.25, size: p.r * 0.45, drag: 5 });
      if (p.type === 'cyan') stamp(p.x + rand(-3, 3), p.y + 12, rand(3, 5), p.color);
    }
    let dead = false;
    const W = area.wall;
    if (deflect && !p.refl) {   // Reina: rebote en un Espejo · 'kill' = la gota se rompe contra un Pilar Espejo
      const r = deflect(p);
      if (r === 'kill') { pool.kill(i); continue; }
      if (r) p.refl = true;
    }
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
    } else if (p.life <= 0 || p.x < W || p.y < W || p.x > area.w - W || p.y > area.h - W || hitsProp(p.x, p.y + 10, p.r) || hitsWall(p.x, p.y + 10, p.r * 0.6, true)) {
      if (p.type === 'red') explode(p.x, p.y, p.mul);
      else if (p.type === 'emerald') dropAcid(p.x, p.y + 12);
      else { stamp(p.x, p.y + 8, p.r * 0.9, p.color); burst(p.x, p.y, p.color, 3, 90, { size: 3, life: 0.25 }); }
      shotLand?.(p.x, p.y + 10, p.color);
      dead = true;
    } else {
      for (const t of targets) {
        if (!t.alive || t === p.lastHit || (p.hits.length && p.hits.includes(t))) continue;
        const dx = t.x - p.x, dy = t.y - p.y, rr = t.r + p.r;
        if (dx * dx + dy * dy < rr * rr) { dead = onHit(p, t); if (p.zap) chainZap(t, p.mul); break; }
      }
    }
    if (dead) pool.kill(i);
  }
}

export function drawProjectiles(ctx, time = performance.now() / 1000) {
  drawComets(ctx, time);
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

export function clearProjectiles() { pool.clear(); ink.clear(); beam.active = false; clearComets(); }

// ---------- Proyectiles enemigos: bolas de tinta (kind 0) y esquirlas de cristal (kind 1, Mundo 2) ----------
const ink = new Pool(LIMITS.ink, () => ({ x: 0, y: 0, vx: 0, vy: 0, r: 10, life: 0, dmg: 0, t: 0, kind: 0 }));
const SHARD = '#C9B6FF', SHARD_LIGHT = '#EAF6FF';
// Mundo 3: 2 = orbe dorada (parry) · 3 = Lanza del Vacío (sin parry) · 4 = lanza dorada (parry)
const AMBER = '#FFB82E', AMBER_LIGHT = '#FFE7A3';
export const INK_ORB = 2, INK_SPEAR = 3, INK_SPEAR_GOLD = 4;

export function fireInk(x, y, dx, dy, speed, dmg, kind = 0) {
  const b = ink.get();
  if (!b) return;
  speed *= diff.proj * abyssK.spd;   // Maestría y Abismo (+4 % cada 10 oleadas, tope +28 %)
  b.x = x; b.y = y; b.vx = dx * speed; b.vy = dy * speed; b.r = kind ? 9 : 10; b.life = 2.6; b.dmg = dmg; b.t = 0; b.kind = kind; b.slowed = false;
  if (kind >= 2) { b.r = kind === 2 ? 12 : 9; b.life = 3.2; burst(x, y, kind === 3 ? '#3A2F5C' : AMBER, 5, 150, { size: 3.5, life: 0.25 }); return; }
  if (kind) { burst(x, y, SHARD, 5, 150, { size: 3.5, life: 0.25 }); burst(x, y, '#ffffff', 2, 110, { kind: 1, size: 7, life: 0.25 }); return; }
  burst(x, y, COLORS.ink, 6, 140, { size: 4, life: 0.3 });
  burst(x, y, '#9B5DE5', 3, 110, { size: 3, life: 0.25 });
}

// Búho de Cristal (Compañero Activo): frena una vez los proyectiles enemigos cercanos. Devuelve cuántos.
export function slowInkNear(x, y, R, k) {
  const it = ink.items;
  let n = 0;
  for (let i = 0; i < ink.count; i++) {
    const b = it[i];
    if (b.slowed || (b.x - x) ** 2 + (b.y - y) ** 2 > R * R) continue;
    b.slowed = true; b.vx *= k; b.vy *= k; b.life += 1; n++;
    burst(b.x, b.y, '#BDEFFF', 2, 80, { size: 3, life: 0.3 });
  }
  return n;
}
// Escudo Prismático: borra los proyectiles enemigos que tocan la cúpula (devuelve cuántos)
export function eraseInkNear(x, y, R) {
  const it = ink.items;
  let n = 0;
  for (let i = ink.count - 1; i >= 0; i--) {
    const b = it[i];
    if ((b.x - x) ** 2 + (b.y - y) ** 2 > (R + b.r) ** 2) continue;
    burst(b.x, b.y, '#E6F8FF', 4, 140, { size: 3.5, life: 0.3 });
    ink.kill(i); n++;
  }
  return n;
}
// Espejos de la Reina (queen.js): rebotan los disparos básicos de Kromi. fn(p) → true si lo desvió.
let deflect = null;
export function setShotDeflect(fn) { deflect = fn; }
// Lienzo Cero (bosses/lienzoCero.js): una gota que cae al suelo deja «pintura fresca» durante el Borrado Masivo
let shotLand = null;
export function setShotLand(fn) { shotLand = fn; }

function inkSplat(b) {
  if (b.kind >= 2) { burst(b.x, b.y, b.kind === 3 ? '#3A2F5C' : AMBER, 8, 170, { size: 3.5, life: 0.3 }); return; }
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
    if (Math.random() < 0.35) emit(b.x, b.y, b.kind >= 2 ? (b.kind === 3 ? '#3A2F5C' : AMBER) : b.kind ? SHARD : COLORS.ink, { vx: rand(-20, 20), vy: rand(-20, 20), life: 0.3, size: 3, drag: 4 });
    let dead = b.life <= 0 || b.x < W || b.y < W || b.x > area.w - W || b.y > area.h - W || hitsWall(b.x, b.y + 10, 4, true) || hitsProp(b.x, b.y + 10, 4);
    if (!dead && !player.dead) {
      const dx = player.x - b.x, dy = player.y - b.y, rr = player.r * 0.8 + b.r;
      const sr = player.r * 1.35 + b.r;   // el Dash "traga" con un margen generoso
      if (player.dashT > 0 && b.kind !== 3 && (parryUnlocked() || b.kind >= 2) && dx * dx + dy * dy < sr * sr) { swallowInk(b.x, b.y, b.kind); ink.kill(i); continue; }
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
    if (b.kind >= 2) { drawW3Bolt(ctx, b); continue; }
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

// Mundo 3: orbe dorada (con aro blanco que avisa «¡dashea!») y lanzas (oscura sin parry / dorada con parry)
function drawW3Bolt(ctx, b) {
  const r = b.r;
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.lineWidth = OUTLINE_W; ctx.strokeStyle = OUT; ctx.lineJoin = 'round';
  if (b.kind === 2) {
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fillStyle = AMBER; ctx.fill(); ctx.stroke();
    ctx.fillStyle = AMBER_LIGHT; ctx.beginPath(); ctx.arc(-r * 0.25, -r * 0.3, r * 0.38, 0, TAU); ctx.fill();
    ctx.globalAlpha = 0.55 + 0.35 * Math.sin(b.t * 14);
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, 0, r * 1.45, 0, TAU); ctx.stroke();
  } else {
    ctx.rotate(Math.atan2(b.vy, b.vx));
    ctx.beginPath(); ctx.moveTo(r * 2.6, 0); ctx.lineTo(-r * 0.4, -r * 0.62); ctx.lineTo(-r * 1.8, 0); ctx.lineTo(-r * 0.4, r * 0.62); ctx.closePath();
    ctx.fillStyle = b.kind === 3 ? '#2A2342' : AMBER; ctx.fill(); ctx.stroke();
    ctx.fillStyle = b.kind === 3 ? '#6B5FA0' : AMBER_LIGHT;
    ctx.beginPath(); ctx.moveTo(r * 2, 0); ctx.lineTo(-r * 0.3, -r * 0.3); ctx.lineTo(-r * 0.6, 0); ctx.closePath(); ctx.fill();
    if (b.kind === 4) { ctx.globalAlpha = 0.5 + 0.4 * Math.sin(b.t * 14); ctx.lineWidth = 2.5; ctx.strokeStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(0, 0, r * 2.6, r * 1.2, 0, 0, TAU); ctx.stroke(); }
  }
  ctx.restore();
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
// Vórtice Prisma: el Rayo crece y lo rodea una espiral de 3 brazos que daña alrededor de Kromi
const VORTEX = { len: 1.4, R: 165, dps: 34, arms: 3 };
export const beam = { id: 0, vortex: false, active: false, t: 0, dur: TUNING.rainbowDur, angle: 0, len: TUNING.beamLen, reach: TUNING.beamLen, blocked: false, x: 0, y: 0, paintAcc: 0, ringT: 0, ringK: 0 };

// v3.8 — Alcance real: el Rayo se corta en el primer muro o en el borde del área (ahí estalla el impacto)
const REACH_STEP = 12;
function beamReach(ox, oy, ca, sa, maxL) {
  const M = area.wall;
  for (let d = REACH_STEP; d <= maxL; d += REACH_STEP) {
    const x = ox + ca * d, y = oy + sa * d;
    if (x < M || y < M * 0.6 || x > area.w - M || y > area.h - M * 0.6 || hitsWall(x, y + 10, 0, true)) { beam.blocked = true; return Math.max(REACH_STEP, d - REACH_STEP * 0.5); }
  }
  beam.blocked = false;
  return maxL;
}

export function startBeam(angle) {
  beam.active = true; beam.id++;   // cada activación tiene su propio tope de daño a jefes
  beam.t = beam.dur = player.beamDur;   // Chorro Arcoíris alarga el rayo
  beam.len = TUNING.beamLen * (run.evo_prism_vortex ? VORTEX.len : 1);   // Vórtice Prisma: gran alcance
  beam.vortex = !!run.evo_prism_vortex;
  beam.angle = angle;
  beam.reach = beam.len; beam.blocked = false;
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
  const L = beam.reach = beamReach(ox, oy, ca, sa, beam.len);
  const ex = ox + ca * L, ey = oy + sa * L;
  const col = RAINBOW[((time * 10) | 0) % RAINBOW.length];
  // Partículas del impacto en la punta (gotas arcoíris + chispas blancas)
  if (Math.random() < 0.7) emit(ex + rand(-10, 10), ey + rand(-10, 10), pick(RAINBOW), { vx: -ca * rand(60, 200) + rand(-160, 160), vy: -sa * rand(60, 200) + rand(-200, 40), grav: 520, life: 0.45, size: rand(3.5, 6.5), drag: 1.5 });
  if (Math.random() < 0.3) emit(ex + rand(-14, 14), ey + rand(-14, 14), '#ffffff', { kind: 1, life: 0.3, size: 9 });

  for (const t of targets) {
    if (t.alive && distToSegment(t.x, t.y, ox, oy, ex, ey) < t.r + TUNING.beamWidth * 0.5) {
      damageTarget(t, TUNING.rainbowDps * player.beamDpsMul * perk.beamDmg() * dt, ca, sa, { knock: 300 * dt, color: col, quiet: true, numColor: COLORS.gold, beam: true });
      if (Math.random() < 0.25) sparkles(t.x, t.y, 1, 220);
    }
  }
  if (beam.vortex) {
    for (const t of targets) {
      if (!t.alive) continue;
      const dx = t.x - ox, dy = t.y - oy, d2 = dx * dx + dy * dy, R = VORTEX.R + t.r;
      if (d2 < R * R) { const d = Math.sqrt(d2) || 1; damageTarget(t, VORTEX.dps * perk.beamDmg() * dt, -dy / d, dx / d, { knock: 140 * dt, color: col, quiet: true, numColor: COLORS.gold, beam: true }); }
    }
  }
  // El Rayo no abre puzles (cada obstáculo pide su color)
  for (let k = 1; k <= 5; k++) { const pz = puzzleAt(ox + ca * L * k / 5, oy + sa * L * k / 5 + 10, 24); if (pz) { hitPuzzle(pz, 'beam'); break; } }
  // Pinta el terreno a lo largo de la cinta
  beam.paintAcc += dt;
  while (beam.paintAcc > 0.035) {
    beam.paintAcc -= 0.035;
    const d = rand(40, L);
    splash(ox + ca * d + rand(-12, 12), oy + sa * d + rand(-12, 12), rand(9, 16), pick(RAINBOW));
  }
  // Gotas y chispas que saltan a los lados
  for (let k = 0; k < 2; k++) {
    const d = rand(20, L), side = (Math.random() < 0.5 ? -1 : 1) * rand(120, 260);
    emit(ox + ca * d, oy + sa * d, pick(RAINBOW), { vx: -sa * side + ca * 80, vy: ca * side + sa * 80 - 60, grav: 500, life: 0.5, size: rand(3.5, 6), drag: 2 });
  }
  if (Math.random() < 0.4) {
    const d = rand(20, L);
    emit(ox + ca * d + rand(-25, 25), oy + sa * d + rand(-25, 25), '#ffffff', { kind: 1, life: 0.4, size: 8 });
  }
  camera.trauma = Math.max(camera.trauma, 0.28);
}

// Espiral prismática: 3 brazos de cinta arcoíris que giran alrededor del origen del Rayo
function drawVortex(ctx, a, time) {
  const R = VORTEX.R * a, N = 9, SW = 2.6;
  const pt = (arm, f) => { const r = 26 + R * f, t = (arm / VORTEX.arms) * TAU + f * SW; return [Math.cos(t) * r, Math.sin(t) * r]; };
  ctx.save();
  ctx.translate(beam.x, beam.y);
  ctx.rotate(time * 5);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // Contorno: un solo trazo por brazo
  ctx.strokeStyle = OUT; ctx.lineWidth = 20; ctx.globalAlpha = 0.7;
  ctx.beginPath();
  for (let arm = 0; arm < VORTEX.arms; arm++) for (let k = 0; k <= N; k++) { const [x, y] = pt(arm, k / N); if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
  ctx.stroke();
  // Bandas de color: un tramo por color, que se afinan y desvanecen hacia fuera
  for (let k = 0; k < N; k++) {
    ctx.strokeStyle = RAINBOW[k % RAINBOW.length];
    ctx.globalAlpha = 1 - (k / N) * 0.6;
    ctx.lineWidth = 14 * (1 - (k / N) * 0.5);
    ctx.beginPath();
    for (let arm = 0; arm < VORTEX.arms; arm++) { const [x0, y0] = pt(arm, k / N), [x1, y1] = pt(arm, (k + 1) / N); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

// v3.8 — Rayo con la hoja VFX ilustrada: destello en la boca (muzzle_1/2), cuerpo repetido a lo largo
// del haz en espejo alterno (las costuras siempre coinciden) que fluye hacia delante, y estallido en la
// punta (impact_1/2). Todo rota con el ángulo del Rayo. Sin sprites → drawBeamVector (procedural).
const VFX = { band: TUNING.beamWidth * 1.3, muzzle: 0.3, impact: 0.36, flow: 420, fps: 12 };
function drawBeamSprites(ctx, time, a) {
  const V = beamVfx, L = beam.reach, fr = ((time * VFX.fps) | 0) & 1;
  const B = V.body[fr], k = VFX.band / B.band;            // escala del cuerpo: la banda de colores = ancho del Rayo
  const tw = B.w * k, th = B.h * k * a, ty = -B.ay * k * a;
  ctx.save();
  ctx.translate(beam.x, beam.y);
  ctx.rotate(beam.angle);
  // Cuerpo: tramos [normal | espejo] recortados por rectángulo de origen entre la boca y la punta (sin clip)
  const period = tw * 2, off = (time * VFX.flow) % period, sw = B.cv.width / tw, sh = B.cv.height;
  const span = (x, mirror) => {
    const x0 = Math.max(0, x), x1 = Math.min(L, x + tw);
    if (x1 - x0 < 0.5) return;
    const u0 = mirror ? x + tw - x1 : x0 - x;            // tramo visible en coordenadas del sprite
    ctx.save();
    if (mirror) { ctx.translate(x0 + x1, 0); ctx.scale(-1, 1); }
    ctx.drawImage(B.cv, u0 * sw, 0, (x1 - x0) * sw, sh, x0, ty, x1 - x0, th);
    ctx.restore();
  };
  for (let x = off - period; x < L; x += period) { span(x, false); span(x + tw, true); }
  // Impacto en la punta (late un poco)
  const I = V.impact[fr], ik = VFX.impact * (0.9 + 0.1 * Math.sin(time * 30)) * (0.6 + 0.4 * a);
  ctx.drawImage(I.cv, L - I.ax * ik, -I.ay * ik, I.w * ik, I.h * ik);
  // Destello en la boca
  const Mz = V.muzzle[fr], mk = VFX.muzzle * (0.55 + 0.45 * a);
  ctx.drawImage(Mz.cv, -Mz.ax * mk, -Mz.ay * mk, Mz.w * mk, Mz.h * mk);
  ctx.restore();
}

export function drawBeam(ctx, time) {
  if (!beam.active) return;
  const D = beam.dur;
  const a = Math.min(1, (D - beam.t) * 7, beam.t * 4);
  if (beam.vortex) drawVortex(ctx, a, time);
  if (beamVfx) { drawBeamSprites(ctx, time, a); return; }
  drawBeamVector(ctx, time, a);
}

function drawBeamVector(ctx, time, a) {
  const L = beam.reach, W = TUNING.beamWidth * a, n = RAINBOW.length, bw = W / n;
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
