// Brújula de borde: cuando el objetivo (Grieta activa o Portal Dorado) está fuera de cámara,
// una flecha caramelo pegada al borde de la pantalla apunta hacia él. Se dibuja en espacio de pantalla.
import { COLORS } from './config.js';
import { view } from './canvas.js';
import { camera } from './camera.js';
import { portals } from './portals.js';
import { damp } from './utils/math.js';

const O = COLORS.outline;
const st = { a: 0, x: 0, y: 0, ang: 0, target: null, boss: false };

// Objetivo: el Portal Dorado si ya está abierto; si no, la Grieta abierta más cercana.
function pickTarget(px, py) {
  let best = null, bd = Infinity;
  for (const p of portals) {
    if (p.closed) continue;
    if (p.boss) { if (p.active) return p; continue; }
    const d = Math.hypot(p.x - px, p.y - py);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

// show: solo en el mapa, jugando, sin menús.
export function updateCompass(dt, pl, show) {
  const t = show ? pickTarget(pl.x, pl.y) : null;
  let want = 0;
  if (t) {
    st.target = t; st.boss = !!t.boss;
    // Posición del objetivo en pantalla (unidades lógicas)
    const sx = t.x - camera.x + view.w / 2, sy = t.y - camera.y + view.h / 2;
    const m = 40;
    const onScreen = sx > m && sx < view.w - m && sy > m + 40 && sy < view.h - m;
    if (!onScreen) {
      want = 1;
      // Rayo desde el centro hacia el objetivo, recortado al rectángulo útil (fuera del HUD)
      const cx = view.w / 2, cy = view.h / 2;
      // Márgenes en unidades de interfaz: bajo la vida/pigmentos y sobre los sticks
      const U = view.ui / view.scale;
      const x0 = view.safe.l + 60 * U, x1 = view.w - view.safe.r - 60 * U;
      const y0 = view.safe.t + 118 * U, y1 = view.h - view.safe.b - 70 * U;
      const dx = sx - cx, dy = sy - cy;
      let k = Infinity;
      if (dx > 0) k = Math.min(k, (x1 - cx) / dx); else if (dx < 0) k = Math.min(k, (x0 - cx) / dx);
      if (dy > 0) k = Math.min(k, (y1 - cy) / dy); else if (dy < 0) k = Math.min(k, (y0 - cy) / dy);
      const tx = cx + dx * k, ty = cy + dy * k;
      if (st.a < 0.05) { st.x = tx; st.y = ty; }
      st.x = damp(st.x, tx, 14, dt); st.y = damp(st.y, ty, 14, dt);
      st.ang = Math.atan2(dy, dx);
    }
  }
  st.a = damp(st.a, want, 8, dt);
}

export function drawCompass(ctx, time) {
  if (st.a < 0.02 || !st.target) return;
  const col = st.boss ? COLORS.gold : '#9B5DE5';
  const s = (0.55 + 0.45 * st.a) * (1 + Math.sin(time * 6) * 0.06);
  const push = Math.sin(time * 6) * 4;   // la flecha "empuja" hacia el objetivo
  ctx.save();
  ctx.globalAlpha = Math.min(1, st.a * 1.2);
  ctx.translate(st.x, st.y);
  ctx.scale(s, s);
  ctx.lineJoin = 'round';
  // Punta
  ctx.save();
  ctx.rotate(st.ang);
  ctx.translate(push, 0);
  ctx.beginPath();
  ctx.moveTo(40, 0); ctx.lineTo(20, -15); ctx.lineTo(20, 15); ctx.closePath();
  ctx.fillStyle = col; ctx.strokeStyle = O; ctx.lineWidth = 5;
  ctx.stroke(); ctx.fill();
  ctx.restore();
  // Burbuja con ícono
  ctx.beginPath(); ctx.arc(0, 3, 22, 0, Math.PI * 2); ctx.fillStyle = O; ctx.fill();   // relieve 3D
  ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.fillStyle = '#FFF7E6'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = O; ctx.stroke();
  if (st.boss) {
    // Corona dorada (jefe)
    ctx.beginPath();
    ctx.moveTo(-12, 8); ctx.lineTo(-13, -7); ctx.lineTo(-6, -1); ctx.lineTo(0, -11); ctx.lineTo(6, -1); ctx.lineTo(13, -7); ctx.lineTo(12, 8); ctx.closePath();
    ctx.fillStyle = col; ctx.lineWidth = 3; ctx.stroke(); ctx.fill();
  } else {
    // Espiral de tinta (Grieta)
    ctx.beginPath();
    for (let i = 0; i <= 26; i++) {
      const a = i * 0.5 + time * 3, r = 2 + i * 0.42;
      i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.strokeStyle = col; ctx.lineWidth = 4.5; ctx.lineCap = 'round'; ctx.stroke();
  }
  ctx.beginPath(); ctx.ellipse(-8, -11, 6, 3, -0.5, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fill();
  ctx.restore();
}

export const compassState = st;
