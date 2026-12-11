// Estructura Roguelite por salas: Combate → Combate → Tesoro → Élite → Jefe (Bruto Rey).
// Grietas y Asalto Rápido recorren la ruta una vez; el Abismo Infinito la repite en ciclos más duros.
// Aquí viven la ruta, la composición de cada sala y el cofre de la Sala del Tesoro.
import { WAVES } from './config.js';
import { sprites } from './assets.js';
import { OUT, floorShadow } from './render/toon.js';
import { OUTLINE_W } from './config.js';
import { TAU } from './utils/math.js';

export const ROUTE = ['combat', 'combat', 'treasure', 'elite', 'boss'];
export const ROOM_INFO = {
  combat: { icon: '⚔', name: 'Combate' },
  treasure: { icon: '🎁', name: 'Tesoro' },
  elite: { icon: '☠', name: 'Élite' },
  boss: { icon: '👑', name: 'Jefe' },
};
export const roomType = (i) => ROUTE[i % ROUTE.length];
export const roomCycle = (i) => Math.floor(i / ROUTE.length);
export const isLastRoom = (i) => i >= ROUTE.length - 1;

// Grietas/Asalto: enemigos de cada sala (la Sala Élite usa la oleada fuerte con modificador élite;
// la del Jefe es el Bruto Rey con escolta)
const BOSS_ESCORT = { gotero: 3, manchador: 1 };
export function roomEnemies(i) {
  switch (roomType(i)) {
    case 'combat': return i === 0 ? WAVES[0] : WAVES[1];
    case 'elite': return WAVES[2];
    case 'boss': return BOSS_ESCORT;
    default: return {};
  }
}

// Recompensas de la Sala del Tesoro
export const TREASURE = { heal: 0.35, openR: 60 };

// ---------- Cofre del tesoro ----------
export const treasure = { kind: 'tchest', on: false, open: false, x: 0, y: 0, t: 0, openT: 0, sortY: 0 };
export function placeTreasure(x, y) { Object.assign(treasure, { on: true, open: false, x, y, t: 0, openT: 0, sortY: y }); }
export function clearTreasure() { treasure.on = false; }

export function drawTreasureShadow(ctx, c) { floorShadow(ctx, c.x, c.y, 46, 13); }

export function drawTreasure(ctx, c) {
  const s = sprites.chest, W = 92;
  const k = c.open ? Math.min(1, c.openT * 4) : 0;
  const bob = c.open ? 0 : Math.sin(c.t * 3) * 2;
  ctx.save();
  // Halo dorado que invita a tocarlo
  if (!c.open) {
    ctx.globalAlpha = 0.35 + 0.15 * Math.sin(c.t * 4);
    ctx.fillStyle = '#FFD23F';
    ctx.beginPath(); ctx.ellipse(c.x, c.y - 4, 70, 24, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.translate(c.x, c.y + bob);
  const sq = 1 + 0.12 * Math.sin(k * Math.PI);
  ctx.scale(sq, 2 - sq);
  if (s) { const h = W / s.aspect; ctx.globalAlpha = c.open ? Math.max(0.35, 1 - c.openT * 0.4) : 1; ctx.drawImage(s.cv, -W / 2, -h, W, h); }
  else {
    ctx.lineWidth = OUTLINE_W; ctx.strokeStyle = OUT; ctx.lineJoin = 'round';
    ctx.fillStyle = '#B07A4A'; ctx.beginPath(); ctx.rect(-40, -52, 80, 52); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#FFD23F'; ctx.beginPath(); ctx.rect(-40, -60 - k * 16, 80, 18); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#FFF7E6'; ctx.fillRect(-6, -40, 12, 14);
  }
  ctx.restore();
}
