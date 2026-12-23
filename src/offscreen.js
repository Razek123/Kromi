// Indicadores fuera de pantalla (arenas abiertas con cámara de seguimiento): flechitas discretas pegadas al
// borde interior de la pantalla, en espacio de pantalla (unidades lógicas), que apuntan a
//  · enemigos vivos fuera de cuadro (rojas; el Jefe, dorada con corona mini), y
//  · los portales del norte al despejar la sala (en el borde superior, del color de cada puerta).
// Respetan el safe-area y nunca bajan a las esquinas de los controles táctiles. Sin asignaciones por frame.
import { view } from './canvas.js';
import { camera } from './camera.js';
import { enemies } from './enemies.js';
import { doors } from './roomChoice.js';
import { DOORS } from './data/stages.js';
import { OUT } from './render/toon.js';

const MAX = 8;
const slots = Array.from({ length: MAX }, () => ({ x: 0, y: 0, ang: 0, col: '', boss: false, door: false }));
let n = 0;

// Punto (sx, sy) de pantalla → borde del rectángulo útil, por el rayo desde el centro
function edge(sx, sy, x0, y0, x1, y1, s) {
  const cx = view.w / 2, cy = view.h / 2, dx = sx - cx, dy = sy - cy;
  let k = Infinity;
  if (dx > 0) k = Math.min(k, (x1 - cx) / dx); else if (dx < 0) k = Math.min(k, (x0 - cx) / dx);
  if (dy > 0) k = Math.min(k, (y1 - cy) / dy); else if (dy < 0) k = Math.min(k, (y0 - cy) / dy);
  s.x = cx + dx * k; s.y = cy + dy * k; s.ang = Math.atan2(dy, dx);
}

// show: combate en arena (sin cinemáticas ni menús)
export function updateOffscreen(show) {
  n = 0;
  if (!show) return;
  const z = camera.zoom, hw = view.w / 2, hh = view.h / 2;
  const U = view.ui / view.scale;
  // Rectángulo útil: bajo la vida y la barra del Jefe; por encima de los sticks y botones de las esquinas
  const x0 = view.safe.l + 26 * U, x1 = view.w - view.safe.r - 26 * U;
  const xL = view.safe.l + (view.cssW * 0.15) / view.scale + 100 * U, xR = view.w - view.safe.r - 300 * U;   // fuera del joystick y del arco de botones
  const y0 = view.safe.t + 84 * U, y1 = view.h - view.safe.b - 130 * U, yR = Math.max(y0, view.h - view.safe.b - 250 * U);
  const toX = (x) => (x - camera.x) * z + hw + camera.sx, toY = (y) => (y - camera.y) * z + hh + camera.sy;
  let anyFoe = false;
  for (const t of enemies) {
    if (!t.alive || n >= MAX - 2) continue;
    anyFoe = true;
    const sx = toX(t.x), sy = toY(t.y - (t.r || 20) * 0.6), m = (t.r || 20) * z * 0.6;
    if (sx > -m && sx < view.w + m && sy > -m && sy < view.h + m) continue;   // se ve (aunque sea en parte)
    const s = slots[n++];
    edge(sx, sy, x0, y0, x1, y1, s);
    // Nunca sobre los controles: borde inferior fuera de las esquinas (joystick / arco de botones) y,
    // en el borde derecho, por encima de los orbes de color (~240u desde la esquina)
    if (s.y > y1 - 1) s.x = Math.min(Math.max(s.x, xL), xR);
    if (s.x > x1 - 1 && s.y > yR) s.y = yR;
    s.ang = Math.atan2(sy - s.y, sx - s.x);
    s.boss = !!t.T?.boss; s.door = false; s.col = s.boss ? '#FFB82E' : '#FF4D6D';
  }
  // Sala despejada: portales del norte fuera de cuadro → indicadores en el borde superior
  if (anyFoe) return;
  for (const d of doors) {
    if (!d.on || d.chosen || n >= MAX) continue;
    const ax = d.ax ?? d.x, ay = (d.ay ?? d.y) - 80;
    const sx = toX(ax), sy = toY(ay);
    if (sx > 30 && sx < view.w - 30 && sy > 20 && sy < view.h - 20) continue;
    const s = slots[n++];
    edge(sx, sy, x0, y0, x1, y1, s);
    s.y = Math.min(s.y, y0 + 10 * U);   // siempre arriba: «sube por aquí»
    s.ang = Math.atan2(sy - s.y, sx - s.x);
    s.boss = false; s.door = true; s.col = d.final ? '#FFD23F' : DOORS[d.id]?.color || '#FFD23F';
  }
}

export function drawOffscreen(ctx, time) {
  if (!n) return;
  const U = view.ui / view.scale, pulse = 1 + Math.sin(time * 7) * 0.07;
  ctx.save();
  ctx.lineJoin = 'round';
  for (let i = 0; i < n; i++) {
    const s = slots[i], k = (s.boss ? 1.25 : s.door ? 1.1 : 0.9) * U * pulse;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.scale(k, k);
    ctx.globalAlpha = s.door ? 0.95 : 0.88;
    // Flecha
    ctx.save();
    ctx.rotate(s.ang);
    ctx.beginPath();
    ctx.moveTo(15, 0); ctx.lineTo(-6, -11); ctx.lineTo(-2, 0); ctx.lineTo(-6, 11); ctx.closePath();
    ctx.lineWidth = 4.5; ctx.strokeStyle = OUT; ctx.stroke();
    ctx.fillStyle = s.col; ctx.fill();
    ctx.restore();
    if (s.boss) {   // corona mini sobre la flecha
      ctx.translate(0, -17);
      ctx.beginPath();
      ctx.moveTo(-8, 5); ctx.lineTo(-9, -5); ctx.lineTo(-4, -1); ctx.lineTo(0, -8); ctx.lineTo(4, -1); ctx.lineTo(9, -5); ctx.lineTo(8, 5); ctx.closePath();
      ctx.lineWidth = 3; ctx.strokeStyle = OUT; ctx.stroke(); ctx.fillStyle = '#FFD23F'; ctx.fill();
    } else if (s.door) {   // arco mini del portal
      ctx.translate(0, -18);
      ctx.beginPath(); ctx.moveTo(-7, 6); ctx.lineTo(-7, -1); ctx.arc(0, -1, 7, Math.PI, 0); ctx.lineTo(7, 6);
      ctx.lineWidth = 3.5; ctx.strokeStyle = OUT; ctx.stroke(); ctx.lineWidth = 2; ctx.strokeStyle = s.col; ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}
