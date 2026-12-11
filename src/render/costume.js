// Disfraces integrados al cuerpo animado de Kromi, en 3 capas de profundidad:
//   1. back  (antes del cuerpo): capas, alas, hombreras, con retraso de muelle opuesto al movimiento
//   2. cuerpo de Kromi (render/kromi.js)
//   3. sombra de contacto + front + head: siguen el perfil real del frame activo (bodyProfile en
//      assets.js), así heredan su squash & stretch, su volteo y su altura.
// Se dibujan dentro de la transformación de Kromi (origen en la base, x hacia donde mira).
import { sprites, kromiAtlas, PROF_N } from '../assets.js';
import { OUT } from './toon.js';
import { TAU, clamp } from '../utils/math.js';
import { costumeById } from '../customization.js';

const SHADOW = 'rgba(20, 35, 65, 0.28)';
const LAG = { px: 2.6, k: 170, damp: 13 };   // retraso máx. (px lógicos), rigidez y amortiguación

// Perfil interpolado del frame en la altura `at` (0 coronilla … 1 base) → { x, w } en px del atlas
const pr = { x: 0, w: 0 };
function prof(s, at) {
  const P = s.prof;
  if (!P) { pr.x = 0; pr.w = s.bw * (at < 0.1 ? 0.5 : 0.9); return pr; }
  const u = clamp(at, 0, 1) * (PROF_N - 1), i = Math.min(PROF_N - 2, Math.floor(u)), f = u - i;
  pr.x = P.cx[i] + (P.cx[i + 1] - P.cx[i]) * f;
  pr.w = P.w[i] + (P.w[i + 1] - P.w[i]) * f;
  return pr;
}

// Muelle del retraso (en el estado de Kromi): empuja la capa trasera al lado contrario del avance
export function stepCostumeLag(p, t) {
  const L = (p.cosLag ||= { x: 0, y: 0, vx: 0, vy: 0, t });
  const dt = Math.min(0.05, Math.max(0, t - L.t)); L.t = t;
  if (!dt) return L;
  const boost = p.dashT > 0 ? 1.25 : 1;
  const tx = -clamp((p.vx || 0) / 260, -1, 1) * LAG.px * boost, ty = -clamp((p.vy || 0) / 260, -1, 1) * LAG.px * 0.5 * boost;
  L.vx += ((tx - L.x) * LAG.k - L.vx * LAG.damp) * dt; L.x += L.vx * dt;
  L.vy += ((ty - L.y) * LAG.k - L.vy * LAG.damp) * dt; L.y += L.vy * dt;
  return L;
}

// Una pieza. s = frame, k = escala atlas→mundo, wK = ancho amortiguado, ox/oy = desplazamiento local.
function piece(ctx, P, s, k, wK, t, ox = 0, oy = 0) {
  const H = -s.top * k, bw = s.bw * k * wK;
  const row = prof(s, P.at);
  const x = row.x * k + P.dx * bw + ox;
  let y = s.top * k + P.at * H + oy;
  if (P.bob) y += Math.sin(t * 2.6) * P.bob * H;
  const img = sprites[P.img];
  const w = P.w * bw;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(P.rot + (P.bob ? Math.sin(t * 1.7) * 0.05 : 0));
  if (P.flap) ctx.scale(1 + Math.sin(t * 5.2) * 0.05, 1 - Math.sin(t * 5.2) * 0.03);
  if (img) {
    const h = w / img.aspect;
    if (P.crop) {   // franja [y0, y1] de la imagen, en su lugar de la pieza completa
      const [a0, a1] = P.crop;
      ctx.drawImage(img.cv, 0, img.h * a0, img.w, img.h * (a1 - a0), -P.px * w, (a0 - P.py) * h, w, h * (a1 - a0));
    } else ctx.drawImage(img.cv, -P.px * w, -P.py * h, w, h);
  } else fallback(ctx, P.img, w);
  ctx.restore();
}

// Sombra de contacto: elipse curva bajo donde se apoya la pieza, siempre más angosta que la fila
// del cuerpo en esa altura para no salirse de la gelatina.
function contact(ctx, P, s, k, wK) {
  const H = -s.top * k, row = prof(s, P.sat);
  const w = Math.min(P.shadow * row.w * k, P.w * s.bw * k * wK * 0.92) * 0.5;
  if (w < 2) return;
  const x = row.x * k + P.dx * s.bw * k * wK * 0.5, y = s.top * k + P.sat * H;
  ctx.fillStyle = SHADOW;
  ctx.beginPath();
  ctx.ellipse(x, y, w, Math.max(1.5, H * 0.045), P.rot * 0.6, 0, Math.PI);
  ctx.ellipse(x, y - H * 0.01, w * 0.96, H * 0.018, P.rot * 0.6, Math.PI, 0, true);
  ctx.fill();
}

// Ancho amortiguado respecto al idle 1 (que la pieza no "respire" de más con cada frame)
const widthK = (s) => clamp(1 + (s.bw / kromiAtlas.idle[0].bw - 1) * 0.5, 0.85, 1.15) * kromiAtlas.idle[0].bw / s.bw;

export function drawCostumeBack(ctx, id, s, k, t, lag) {
  const C = costumeById(id);
  if (!C.back) return;
  const wK = widthK(s);
  for (const P of C.back) piece(ctx, P, s, k, wK, t, lag.x, lag.y);
}

export function drawCostumeFront(ctx, id, s, k, t) {
  const C = costumeById(id);
  if (C.id === 'none') return;
  const wK = widthK(s);
  for (const L of [C.front, C.head]) if (L) for (const P of L) if (P.shadow) contact(ctx, P, s, k, wK);
  if (C.front) for (const P of C.front) piece(ctx, P, s, k, wK, t);
  if (C.head) for (const P of C.head) piece(ctx, P, s, k, wK, t);
}

// Kromi procedural (sin atlas): solo la pieza de cabeza, sobre una caja equivalente al sprite
export function drawCostumeVector(ctx, id, t, W, H) {
  const C = costumeById(id);
  if (!C.head) return;
  const fake = { top: -H, bw: W / 1.15, prof: null };
  for (const P of C.head) piece(ctx, P, fake, 1, 1, t);
}

// Respaldo procedural de cada pieza de cabeza (contorno grueso, colores planos)
function fallback(ctx, img, w) {
  if (img.startsWith('body_')) return;
  ctx.lineWidth = Math.max(2, w * 0.05); ctx.strokeStyle = OUT; ctx.lineJoin = 'round';
  ctx.beginPath();
  if (img === 'hat_beret') {
    ctx.ellipse(0, -w * 0.12, w * 0.5, w * 0.24, 0, 0, TAU); ctx.fillStyle = '#F25C54';
  } else if (img === 'hat_visor') {
    ctx.roundRect(-w * 0.48, -w * 0.13, w * 0.96, w * 0.26, w * 0.1); ctx.fillStyle = '#8FE3F5';
  } else if (img === 'hat_wizard') {
    ctx.moveTo(-w * 0.5, 0); ctx.lineTo(w * 0.5, 0); ctx.lineTo(w * 0.1, -w * 0.7); ctx.closePath(); ctx.fillStyle = '#7B4FD8';
  } else if (img === 'hat_halo') {
    ctx.ellipse(0, 0, w * 0.46, w * 0.15, 0, 0, TAU); ctx.lineWidth = w * 0.09; ctx.strokeStyle = '#FFE27A'; ctx.stroke(); return;
  } else {   // corona y tiara de cristal
    ctx.moveTo(-w * 0.45, 0); ctx.lineTo(-w * 0.45, -w * 0.4); ctx.lineTo(-w * 0.2, -w * 0.2); ctx.lineTo(0, -w * 0.5);
    ctx.lineTo(w * 0.2, -w * 0.2); ctx.lineTo(w * 0.45, -w * 0.4); ctx.lineTo(w * 0.45, 0); ctx.closePath();
    ctx.fillStyle = img === 'hat_crown' ? '#FFC93C' : '#9FE8FF';
  }
  ctx.fill(); ctx.stroke();
}
