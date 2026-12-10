// Utilidades de estilo caricatura: sombra de piso, destellos (+) y brillo de gelatina.
import { COLORS } from '../config.js';
import { TAU } from '../utils/math.js';

export const OUT = COLORS.outline;

export function floorShadow(ctx, x, y, rx, ry) {
  ctx.fillStyle = COLORS.shadow;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fill();
}

// Estrella de 4 puntas (destello "+").
export function sparklePath(ctx, x, y, s, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = rot + (i * Math.PI) / 4 - Math.PI / 2;
    const r = i % 2 ? s * 0.26 : s;
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.closePath();
}

// Reflejo blanco curvo (caramelo/gelatina) sobre un cuerpo de radio r.
export function glossArc(ctx, x, y, r, width, alpha = 0.9) {
  ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(x, y, r, Math.PI * 1.1, Math.PI * 1.42);
  ctx.stroke();
  ctx.fillStyle = `rgba(255,255,255,${alpha})`;
  ctx.beginPath();
  ctx.arc(x + Math.cos(Math.PI * 1.56) * r, y + Math.sin(Math.PI * 1.56) * r, width * 0.5, 0, TAU);
  ctx.fill();
}

// Silueta de gota (punta arriba) con ondulación gelatinosa; escribe en xs/ys.
export function dropPoints(xs, ys, n, R, t, wob, tip, phase = 0) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const w = 1 + wob * Math.sin(t * 3.1 + i * 1.7 + phase) + wob * 0.6 * Math.sin(t * 5.3 + i * 2.9 + phase);
    const s = Math.sin(a), c = Math.cos(a), r = R * w;
    xs[i] = c * r * (1 + 0.08 * Math.max(0, s));
    ys[i] = s * r * (s > 0 ? 0.82 : 1.0) - R * tip * Math.pow(Math.max(0, -s), 8);
  }
}
