// Fragmentos de Memoria (GDD §7): textos de historia + 3 tótems brillantes escondidos en la Pradera Prisma.
// Los tótems son procedurales (sin sprite): obelisco de piedra con un prisma flotante.
import { COLORS, RAINBOW, OUTLINE_W } from './config.js';
import { BIOME, mapPt } from './data/biomes.js';
import { TAU, rand, pick } from './utils/math.js';
import { zones, onPath, plaza, area } from './world.js';
import { hitsWall } from './walls.js';
import { portals } from './portals.js';
import { save, addFragment } from './storage.js';
import { showToast } from './hud.js';
import { sfxFragment } from './audio.js';
import { emit, sparkles, burst } from './fx.js';
import { OUT, floorShadow, sparklePath } from './render/toon.js';

export const FRAGMENTS = {
  totem0: 'Aquí los artesanos mezclaban el rocío solar… antes de que el gris lo apagara todo.',
  totem1: 'Cada cristal guarda un latido del Prisma Original. Si escuchas, todavía cantan.',
  totem2: 'La Gran Mancha no nació del odio: fue un tintero olvidado bajo la lluvia del Rey.',
  rift0: 'La Grieta se cierra con un suspiro de colores. Las flores vuelven a decir su nombre.',
  rift1: 'Más allá de la pradera, un Jardín de Cristal espera su turno para brillar.',
};
export const FRAGMENT_TOTAL = Object.keys(FRAGMENTS).length;

// Descubre un fragmento (se guarda) y lo muestra en el toast superior. Devuelve false si ya se tenía.
export function discoverFragment(id, delay = 0) {
  if (!FRAGMENTS[id] || !addFragment(id)) return false;
  const n = save.fragments.length;
  setTimeout(() => {
    sfxFragment();
    showToast(`✦ FRAGMENTO DE MEMORIA ${n}/${FRAGMENT_TOTAL}`, FRAGMENTS[id], 3.5);
  }, delay);
  return true;
}

const R = 20;               // radio de colisión de la base
const DISCOVER_R = 95;
export const totems = [];

// Rincones apartados (lejos de caminos, zonas, portales y muros). Búsqueda en espiral determinista.
const ANCHORS = () => BIOME.map.anchors.lore.map(mapPt);
function freeSpot(x, y) {
  if (x < area.wall + 70 || x > area.w - area.wall - 70 || y < area.wall + 110 || y > area.h - area.wall - 40) return false;
  if (onPath(x, y, -70)) return false;
  for (const z of zones) if (Math.hypot(x - z.x, y - z.y) < z.r + 60) return false;
  for (const p of portals) if (Math.hypot(x - p.x, y - p.y) < 240) return false;
  if (Math.hypot(x - plaza.x, y - plaza.y) < 520) return false;
  return !hitsWall(x, y, R + 50);
}

export function initTotems() {
  totems.length = 0;
  ANCHORS().forEach(([ax, ay], i) => {
    let x = ax, y = ay;
    for (let k = 0; k < 400; k++) {
      const a = k * 2.4, d = 6 * Math.sqrt(k) * 6;
      const cx = ax + Math.cos(a) * d, cy = ay + Math.sin(a) * d;
      if (freeSpot(cx, cy)) { x = cx; y = cy; break; }
    }
    totems.push({ kind: 'totem', id: 'totem' + i, x, y, r: R, sortY: y, t: i * 1.7, lit: 0, moteT: 0 });
  });
  syncTotems();
}

// Los descubiertos (según el guardado) quedan encendidos y tranquilos.
export function syncTotems() {
  for (const t of totems) t.lit = save.fragments.includes(t.id) ? 1 : 0;
}

export const hitsTotem = (x, y, r) => totems.some((t) => Math.hypot(t.x - x, t.y - y) < t.r + r);

// Empuja a Kromi fuera de la base y avisa cuando se acerca a un tótem sin descubrir.
export function updateTotems(dt, pl, onDiscover = discoverFragment) {
  for (const t of totems) {
    t.t += dt;
    if (t.lit > 0 && t.lit < 1) t.lit = Math.min(1, t.lit + dt * 1.5);
    if (!pl.dead) {
      const bx = pl.x, by = pl.y + pl.r * 0.45;
      const dx = bx - t.x, dy = by - t.y, d = Math.hypot(dx, dy), m = t.r + pl.r * 0.6;
      if (d < m && d > 0.001) { pl.x += (dx / d) * (m - d); pl.y += (dy / d) * (m - d); }
      if (t.lit === 0 && d < DISCOVER_R) {
        t.lit = 0.01;
        for (const c of RAINBOW) burst(t.x, t.y - 70, c, 4, 240, { size: 4.5, up: 80 });
        burst(t.x, t.y - 70, '#ffffff', 1, 0, { kind: 2, size: 90, life: 0.45 });
        sparkles(t.x, t.y - 70, 8, 240);
        onDiscover(t.id);
      }
    }
    // Chispas que delatan a los tótems dormidos
    t.moteT -= dt;
    if (t.moteT <= 0) {
      t.moteT = t.lit ? 0.6 : 0.16;
      emit(t.x + rand(-22, 22), t.y - rand(40, 100), t.lit ? pick(RAINBOW) : '#FFF6C2',
        { vx: rand(-15, 15), vy: rand(-50, -20), life: 0.9, size: t.lit ? 3 : 4, kind: Math.random() < 0.5 ? 1 : 0 });
    }
  }
}

export function totemVisible(t, cx, cy, vw, vh) {
  return Math.abs(t.x - cx) < vw / 2 + 80 && Math.abs(t.y - cy) < vh / 2 + 160;
}

export function drawTotemShadow(ctx, t) {
  floorShadow(ctx, t.x, t.y, 30, 10);
}

function roundedTop(ctx, x0, y0, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x0, y0 + h);
  ctx.lineTo(x0, y0 + r);
  ctx.quadraticCurveTo(x0, y0, x0 + r, y0);
  ctx.lineTo(x0 + w - r, y0);
  ctx.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r);
  ctx.lineTo(x0 + w, y0 + h);
  ctx.closePath();
}

export function drawTotem(ctx, t, time) {
  const { x, y } = t, lit = t.lit > 0;
  const pulse = 0.5 + 0.5 * Math.sin(t.t * 3);
  ctx.save();
  ctx.lineJoin = 'round';
  // Halo en el piso: anillos planos translúcidos (sin degradados borrosos)
  ctx.globalAlpha = lit ? 0.22 : 0.18 + 0.14 * pulse;
  ctx.fillStyle = lit ? COLORS.mint : '#FFE27A';
  ctx.beginPath(); ctx.ellipse(x, y, 54 + pulse * 8, 19 + pulse * 3, 0, 0, TAU); ctx.fill();
  ctx.globalAlpha = 1;

  // Base escalonada
  ctx.lineWidth = OUTLINE_W;
  ctx.strokeStyle = OUT;
  ctx.fillStyle = '#9A93B8';
  roundedTop(ctx, x - 26, y - 14, 52, 18, 6); ctx.fill(); ctx.stroke();
  // Obelisco
  roundedTop(ctx, x - 17, y - 76, 34, 64, 12);
  ctx.fillStyle = '#C9C2E0'; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = '#ABA3C9'; ctx.fillRect(x + 4, y - 80, 16, 70);   // cara en sombra
  ctx.restore();
  roundedTop(ctx, x - 17, y - 76, 34, 64, 12); ctx.stroke();
  // Runa tallada: brilla si está despierto
  const rc = lit ? RAINBOW[((time * 2) | 0) % RAINBOW.length] : '#7C7499';
  ctx.lineWidth = 3; ctx.strokeStyle = rc; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y - 62); ctx.lineTo(x, y - 30);
  ctx.moveTo(x - 8, y - 52); ctx.lineTo(x, y - 44); ctx.lineTo(x + 8, y - 52);
  ctx.stroke();
  // Musgo
  ctx.fillStyle = '#57B34B';
  ctx.beginPath(); ctx.ellipse(x - 12, y - 14, 9, 4, 0, 0, TAU); ctx.fill();

  // Prisma flotante
  const gy = y - 102 + Math.sin(t.t * 2.2) * 4, s = lit ? 1 : 1 + pulse * 0.08;
  if (!lit) { // rayos de luz que giran: "algo brilla por allá"
    ctx.save();
    ctx.translate(x, gy);
    ctx.rotate(t.t * 0.8);
    ctx.globalAlpha = 0.28 + 0.2 * pulse;
    ctx.fillStyle = '#FFF6C2';
    for (let i = 0; i < 6; i++) {
      ctx.rotate(TAU / 6);
      ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(5, 0); ctx.lineTo(0, 46 + pulse * 10); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  ctx.save();
  ctx.translate(x, gy);
  ctx.scale(s, s);
  ctx.lineWidth = OUTLINE_W;
  ctx.strokeStyle = OUT;
  const faces = lit ? [RAINBOW[0], RAINBOW[2], RAINBOW[4], RAINBOW[5]] : ['#FFFFFF', '#FFF2B0', '#FFE27A', '#FFF6C2'];
  const P = [[0, -18], [12, 0], [0, 18], [-12, 0]];
  for (let i = 0; i < 4; i++) { // 4 facetas de colores planos
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(P[i][0], P[i][1]); ctx.lineTo(P[(i + 1) % 4][0], P[(i + 1) % 4][1]); ctx.closePath();
    ctx.fillStyle = faces[i]; ctx.fill();
  }
  ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(12, 0); ctx.lineTo(0, 18); ctx.lineTo(-12, 0); ctx.closePath(); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.ellipse(-4, -7, 2.5, 4.5, 0.5, 0, TAU); ctx.fill();
  ctx.restore();
  if (!lit && Math.sin(t.t * 5) > 0.7) { sparklePath(ctx, x + 14, gy - 16, 7); ctx.fillStyle = '#ffffff'; ctx.fill(); }
  ctx.restore();
}
