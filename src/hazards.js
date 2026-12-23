// Peligros de la Fortaleza de Obsidiana (Mundo 3). Pools fijos: cero asignaciones durante el combate.
//  - Grietas de Ámbar: línea recta telegrafiada 1,2 s → erupción que daña a Kromi Y a los enemigos.
//  - Tinta Drenante: charcos negro-violeta (inkpools.js con drain) que frenan y vacían el Medidor Prisma
//    hasta limpiarlos disparando encima o pasando con el Dash (Parry).
//  - Sifones del Vacío: enemigos-objeto quietos en las esquinas (fortressFoes.js). Aquí se aplica su drenaje.
//  - Oscuridad: la Fase 3 de Lord Monocromo apaga la arena (solo queda luz alrededor de Kromi).
import { hitsWall } from './walls.js';
import { HAZARDS, FORT_ENEMIES } from './data/fortress.js';
import { rand, distToSegment } from './utils/math.js';
import { area } from './world.js';
import { player, hurtPlayer } from './player.js';
import { enemies, damageEnemy, spawnEnemy } from './enemies.js';
import { beam } from './projectiles.js';
import { dropInk, drainInkAt, cleanInkAt } from './inkpools.js';
import { burst, sparkles, haptic, emit } from './fx.js';
import { addShake } from './camera.js';
import { OUT } from './render/toon.js';
import { sfxSlam, sfxCharge } from './audio.js';

const H = HAZARDS, C = H.crack, AMBER = '#FFB82E', AMBER_D = '#C27A10';
const cracks = Array.from({ length: 10 }, () => ({ on: false, x0: 0, y0: 0, x1: 0, y1: 0, t: 0, tell: C.tell, hit: false, hitE: false }));
export const fort = { on: false, dark: 0, darkWant: 0, crackT: 6, inkT: 6, siphonNear: 0 };

export function startFortress() { fort.on = true; fort.dark = fort.darkWant = 0; fort.crackT = rand(...C.cd); fort.inkT = rand(...H.drainInk.cd); clearHazards(); }
export function stopFortress() { fort.on = false; fort.dark = fort.darkWant = 0; clearHazards(); player.chargeMul = 1; player.drainSlow = 1; }
export function clearHazards() { for (const c of cracks) c.on = false; }
export function setDarkness(on) { fort.darkWant = on ? 1 : 0; }

// Grieta de Ámbar desde (x0,y0) en ángulo a con largo L (las de Lord salen en cruz giratoria)
export function crackLine(x0, y0, a, L, tell = C.tell) {
  let s = cracks.find((c) => !c.on);
  if (!s) s = cracks[0];
  const M = area.wall + 20;
  const x1 = Math.max(M, Math.min(area.w - M, x0 + Math.cos(a) * L)), y1 = Math.max(M, Math.min(area.h - M, y0 + Math.sin(a) * L));
  Object.assign(s, { on: true, x0, y0, x1, y1, t: 0, tell, hit: false, hitE: false });
  sfxCharge(false);
  return s;
}
// Grieta que cruza la posición de Kromi (aviso justo: 1,2 s para salir de la línea)
function randomCrack() {
  const a = rand(0, Math.PI), L = rand(520, 760);
  crackLine(player.x - Math.cos(a) * L / 2, player.y - Math.sin(a) * L / 2, a, L);
}

// Sifones en las esquinas de la arena
export function spawnSiphons(n = 2) {
  const M = area.wall + 110, pts = [[M, M + 40], [area.w - M, M + 40], [M, area.h - M], [area.w - M, area.h - M]];
  pts.sort(() => Math.random() - 0.5);
  for (let i = 0; i < n; i++) {
    let [x, y] = pts[i];
    // Geometrías de arena (arenaLayouts.js): si la esquina está cortada u ocupada, se acerca al centro
    for (let k = 0; k < 8 && hitsWall(x, y, 46); k++) { x += (area.w / 2 - x) * 0.18; y += (area.h / 2 - y) * 0.18; }
    const e = spawnEnemy('sifon', x, y);
    if (e) { burst(x, y, '#3A2F5C', 16, 220, { size: 5, up: 80 }); sparkles(x, y, 4, 180); }
  }
}

// combat: hay pelea en la sala (las grietas al azar y la tinta solo salen con enemigos vivos)
export function updateHazards(dt, combat) {
  if (!fort.on) return;
  fort.dark += (fort.darkWant - fort.dark) * Math.min(1, dt * 1.5);
  // Sifones: drenaje del Medidor Prisma y carga más lenta cerca de ellos
  const S = FORT_ENEMIES.sifon;
  let near = 0;
  for (const e of enemies) {
    if (!e.alive || e.type !== 'sifon') continue;
    if (Math.hypot(player.x - e.x, player.y - e.y) < S.drainR) near++;
  }
  fort.siphonNear = near;
  player.chargeMul = near ? S.chargeMul : 1;
  const feet = player.y + player.r * 0.6, onDrain = drainInkAt(player.x, feet);
  player.drainSlow = onDrain ? H.drainInk.slow / 0.75 : 1;
  if (!player.dead && !player.rainbowReady && !beam.active && (near || onDrain)) {
    player.prism = Math.max(0, player.prism - (near ? S.drain : 0) * dt - (onDrain ? H.drainInk.drain : 0) * dt);
    if (Math.random() < dt * 12) emit(player.x + rand(-14, 14), player.y - player.r, '#6B3FA8', { vx: rand(-30, 30), vy: -rand(40, 90), life: 0.4, size: 3.5, drag: 2 });
  }
  // Parry limpia: el Dash pasa por encima de la tinta y la borra
  if (player.dashT > 0) cleanInkAt(player.x, feet, player.r * 0.8);
  // Grietas
  for (const c of cracks) {
    if (!c.on) continue;
    c.t += dt;
    if (c.t < c.tell) { if (Math.random() < dt * 20) { const k = Math.random(); emit(c.x0 + (c.x1 - c.x0) * k, c.y0 + (c.y1 - c.y0) * k, AMBER, { vx: rand(-20, 20), vy: -rand(30, 80), life: 0.35, size: 3, drag: 3 }); } continue; }
    if (!c.hitE) {   // erupción: un solo golpe por grieta a cada quien
      c.hitE = true;
      addShake(0.35); haptic(16); sfxSlam();
      for (let i = 0; i < 6; i++) { const k = i / 5; burst(c.x0 + (c.x1 - c.x0) * k, c.y0 + (c.y1 - c.y0) * k, i % 2 ? AMBER : '#FF6A2E', 5, 260, { size: 5, life: 0.5, up: 160 }); }
      for (const e of enemies) {
        if (!e.alive || e.T.boss) continue;
        if (distToSegment(e.x, e.y, c.x0, c.y0, c.x1, c.y1) < C.w * 0.5 + e.r * 0.6) damageEnemy(e, C.enemyDmg, 0, -1, { knock: 160, color: AMBER, numColor: AMBER });
      }
    }
    if (!c.hit && !player.dead && distToSegment(player.x, player.y + player.r * 0.4, c.x0, c.y0, c.x1, c.y1) < C.w * 0.5 + player.r * 0.55) {
      const dx = c.y1 - c.y0, dy = c.x0 - c.x1, d = Math.hypot(dx, dy) || 1;
      if (hurtPlayer(C.dmg, dx / d, dy / d, 1.6)) c.hit = true;
    }
    if (c.t > c.tell + C.erupt) c.on = false;
  }
  if (!combat) return;
  fort.crackT -= dt;
  if (fort.crackT <= 0) { fort.crackT = rand(...C.cd); randomCrack(); }
  fort.inkT -= dt;
  if (fort.inkT <= 0) {
    fort.inkT = rand(...H.drainInk.cd);
    const M = area.wall + 90;
    dropInk(rand(M, area.w - M), rand(M + 40, area.h - M), rand(...H.drainInk.r), H.drainInk.life, true);
  }
}

// ---------- Dibujo ----------
// Capa de suelo: grietas (aviso que se ilumina y se ensancha → erupción)
export function drawHazardsGround(ctx, time) {
  if (!fort.on) return;
  ctx.save();
  ctx.lineCap = 'round';
  for (const c of cracks) {
    if (!c.on) continue;
    const k = Math.min(1, c.t / c.tell), erupt = c.t >= c.tell;
    const w = erupt ? C.w : 8 + 14 * k;
    ctx.globalAlpha = 1;
    ctx.strokeStyle = OUT; ctx.lineWidth = w + 6;
    ctx.beginPath(); ctx.moveTo(c.x0, c.y0); ctx.lineTo(c.x1, c.y1); ctx.stroke();
    ctx.strokeStyle = erupt ? '#FFE7A3' : k > 0.7 && Math.sin(time * 40) > 0 ? '#FFFFFF' : AMBER;
    ctx.lineWidth = w;
    ctx.stroke();
    if (!erupt) {   // zigzag de la grieta
      ctx.strokeStyle = AMBER_D; ctx.lineWidth = 3;
      ctx.setLineDash([14, 10]); ctx.lineDashOffset = -time * 90;
      ctx.beginPath(); ctx.moveTo(c.x0, c.y0); ctx.lineTo(c.x1, c.y1); ctx.stroke(); ctx.setLineDash([]);
    }
  }
  ctx.restore();
}

// Sobre todo (antes del HUD): oscuridad de la Fase 3 con un círculo de luz alrededor de Kromi
export function drawDarkness(ctx, cam, vw, vh) {
  if (!fort.on || fort.dark < 0.02) return;
  const x = player.x, y = player.y - player.r * 0.6, R = 300;
  const g = ctx.createRadialGradient(x, y, R * 0.4, x, y, R * 1.45);
  g.addColorStop(0, 'rgba(10,8,20,0)');
  g.addColorStop(1, `rgba(10,8,20,${0.86 * fort.dark})`);
  ctx.fillStyle = g;
  ctx.fillRect(cam.x - vw / 2 - 40, cam.y - vh / 2 - 40, vw + 80, vh + 80);
}
