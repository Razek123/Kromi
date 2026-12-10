// Kromi caricatura: gelatina menta con contorno grueso, cel-shading, brillo curvo,
// mejillas, ojos grandes con doble destello y boca expresiva.
import { PIGMENTS, COLORS, OUTLINE_W, TUNING } from '../config.js';
import { TAU } from '../utils/math.js';
import { smoothClosed } from './shapes.js';
import { OUT, floorShadow, glossArc, dropPoints } from './toon.js';
import { sprites, silhouette, kromiAtlas } from '../assets.js';
import { clamp } from '../utils/math.js';
import { tinted, peekTint, tintWork, shiftHex, PRISM_STEPS } from './tint.js';
import { makeAnim } from '../animator.js';
import { jellyById, hatById, shownColor, shownHat } from '../customization.js';

// Color y accesorio a mostrar (lo equipado, o la vista previa del Vestidor)
const PRISM_RATE = 1.1;   // pasos de tono por segundo (vuelta completa ≈ 7 s)
function jellyFrame(t) {
  const J = jellyById(shownColor());
  if (!J.cycle) return { J, a: 0, b: 0, f: 0 };
  const v = (t * PRISM_RATE) % PRISM_STEPS, a = Math.floor(v);
  return { J, a, b: (a + 1) % PRISM_STEPS, f: v - a };
}

// Accesorio dentro de la transformación de Kromi (sigue volteo y squash & stretch).
// Caja del sprite: ancho W, alto H, con la base en y = 0.
export function drawHat(ctx, id, t, W, H) {
  const D = hatById(id);
  if (D.id === 'none') return;
  const w = D.w * W, cx = D.cx * W, cy = D.cy * H - H + (D.bob ? Math.sin(t * 2.6) * D.bob * H : 0);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(D.rot + (D.id === 'halo' ? Math.sin(t * 1.7) * 0.05 : 0));
  const s = sprites[D.sprite];
  if (s) { const h = w / s.aspect; ctx.drawImage(s.cv, -w / 2, -h / 2, w, h); }
  else drawHatVector(ctx, D.id, w);
  ctx.restore();
}

// Respaldo procedural de cada accesorio (contorno grueso, colores planos)
function drawHatVector(ctx, id, w) {
  ctx.lineWidth = Math.max(2, w * 0.05); ctx.strokeStyle = OUT; ctx.lineJoin = 'round';
  ctx.beginPath();
  if (id === 'beret') {
    ctx.ellipse(0, 0, w * 0.5, w * 0.24, 0, 0, TAU); ctx.fillStyle = '#F25C54';
  } else if (id === 'shades') {
    for (const sx of [-1, 1]) ctx.roundRect(sx * w * 0.27 - w * 0.22, -w * 0.13, w * 0.44, w * 0.26, w * 0.08);
    ctx.fillStyle = '#2E2A45';
  } else if (id === 'wizard') {
    ctx.moveTo(-w * 0.5, w * 0.25); ctx.lineTo(w * 0.5, w * 0.25); ctx.lineTo(w * 0.1, -w * 0.55); ctx.closePath(); ctx.fillStyle = '#7B4FD8';
  } else if (id === 'halo') {
    ctx.ellipse(0, 0, w * 0.46, w * 0.15, 0, 0, TAU); ctx.lineWidth = w * 0.09; ctx.strokeStyle = '#FFE27A'; ctx.stroke(); return;
  } else if (id === 'crown') {
    ctx.moveTo(-w * 0.45, w * 0.22); ctx.lineTo(-w * 0.45, -w * 0.2); ctx.lineTo(-w * 0.2, 0); ctx.lineTo(0, -w * 0.3);
    ctx.lineTo(w * 0.2, 0); ctx.lineTo(w * 0.45, -w * 0.2); ctx.lineTo(w * 0.45, w * 0.22); ctx.closePath(); ctx.fillStyle = '#FFC93C';
  }
  ctx.fill(); ctx.stroke();
}

const N = 18;
const xs = new Float32Array(N), ys = new Float32Array(N);

export function makeKromiState(o = {}) {
  return Object.assign({
    x: 0, y: 0, r: TUNING.kromiR, squash: 0, stretch: 1, moveAngle: 0,
    lookX: 0, lookY: 0.3, blink: 0, current: null, shootFlash: 0, coreFlash: 0, line: 1,
    facing: 1, attackT: 0, vx: 0, kind: 'kromi', anim: makeAnim(),
  }, o);
}

export const kromiBaseY = (p) => p.y + p.r * 0.74;

export function drawKromiShadow(ctx, p) {
  floorShadow(ctx, p.x, kromiBaseY(p), p.r * (1.05 + p.squash * 0.9), p.r * 0.28);
}

// Frame actual del atlas según la máquina de estados (p.anim); idle 1 si no hay animador.
export function kromiFrame(p) {
  const A = kromiAtlas;
  if (!A) return null;
  const a = p.anim, list = (a && A[a.state]) || A.idle;
  return list[Math.min(a ? a.f : 0, list.length - 1)] || A.idle[0];
}

// Frame del atlas anclado en su pivote inferior-centro, con squash & stretch desde la base y volteo.
// Escala única para todos los frames (el idle 1 mide lo mismo que el Kromi de siempre: R·2,55).
export function drawKromi(ctx, p, t) {
  const s = kromiFrame(p);
  if (!s) { drawKromiVector(ctx, p, t); return; }
  const R = p.r;
  const k = (R * 2.55) / kromiAtlas.refW;
  const W = s.w * k, H = s.h * k, X = -s.ax * k, Y = -s.ay * k;
  const sq = p.squash + 0.03 * Math.sin(t * 2.6);
  const st = p.stretch - 1;
  const ax = Math.abs(Math.cos(p.moveAngle)), ay = Math.abs(Math.sin(p.moveAngle));
  const sx = (1 + sq) * (1 + st * (ax - 0.6 * ay));
  const sy = (1 - sq) * (1 + st * (ay - 0.6 * ax));
  ctx.save();
  ctx.translate(p.x, kromiBaseY(p) + R * 0.06);
  ctx.rotate(clamp(p.vx / 240, -1, 1) * 0.07);           // se inclina hacia donde avanza
  ctx.scale(p.facing < 0 ? -sx : sx, sy);
  // Parpadeo de invulnerabilidad tras recibir daño
  const blinkOff = p.invuln > 0 && p.hurtT <= 0 && ((p.invuln * 14) | 0) % 2 === 0;
  const A0 = blinkOff ? 0.4 : 1;
  ctx.globalAlpha = A0;
  const jf = jellyFrame(t);
  ctx.drawImage(tinted(s, jf.J, jf.a), X, Y, W, H);
  if (jf.f > 0.02) {   // Prisma: fundido suave entre dos tonos (si el teñido aún no existe y ya se
    // gastó el presupuesto de este frame, se omite el fundido: nunca dos teñidos nuevos por frame)
    const b = tintWork < 1 ? tinted(s, jf.J, jf.b) : peekTint(s, jf.J, jf.b);
    if (b) { ctx.globalAlpha = A0 * jf.f; ctx.drawImage(b, X, Y, W, H); ctx.globalAlpha = A0; }
  }
  drawFrameHat(ctx, p.hat ?? shownHat(), t, s, k, R);
  if (p.hurtT > 0) { ctx.globalAlpha = p.hurtT * 0.55; ctx.drawImage(silhouette(s, '#FF4D6D'), X, Y, W, H); }
  ctx.globalAlpha = 1;
  if (p.current && p.coreFlash > 0) {                    // "trago" de color al absorber
    ctx.globalAlpha = p.coreFlash * 0.3;
    ctx.drawImage(silhouette(s, PIGMENTS[p.current].color), X, Y, W, H);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  warmTints(p, jf);
}

// Precalentado: si este frame no calculó ningún teñido, prepara uno de los siguientes frames del
// estado actual (y del idle/move), para que cambiar de frame nunca cueste un teñido completo.
function warmTints(p, jf) {
  if (tintWork > 0 || !jf.J || jf.J.hue === null) return;
  for (const st of [p.anim?.state || 'idle', 'idle', 'move']) {
    for (const fr of kromiAtlas[st]) if (!peekTint(fr, jf.J, jf.a)) { tinted(fr, jf.J, jf.a); return; }
  }
}

// Anclaje vivo de accesorios: la caja del sombrero sigue la cabeza del frame activo (alto = de la base
// a la coronilla; ancho = ancho del cuerpo, amortiguado para que no "respire" de más).
const HAT_H = 2.34;   // alto de la caja de referencia del sprite antiguo, en radios (W / 1,089)
function drawFrameHat(ctx, id, t, s, k, R) {
  if (id === 'none') return;
  const ref = kromiAtlas.idle[0];
  const wK = clamp(1 + (s.bw / ref.bw - 1) * 0.5, 0.85, 1.15);
  const hK = -s.top / -ref.top;
  drawHat(ctx, id, t, R * 2.55 * wK, R * HAT_H * hK);
}

// Kromi procedural (fallback si faltan los sprites; también usado por el logo de respaldo).
export function drawKromiVector(ctx, p, t) {
  const R = p.r, lw = OUTLINE_W * p.line;

  ctx.save();
  ctx.translate(p.x, p.y);
  // Squash & stretch fuerte: estira en la dirección del movimiento + muelle vertical
  const sq = p.squash + 0.03 * Math.sin(t * 2.6);
  ctx.translate(0, R * 0.6);          // pivote en la base: se aplasta contra el suelo
  ctx.rotate(p.moveAngle); ctx.scale(p.stretch, 1 / p.stretch); ctx.rotate(-p.moveAngle);
  ctx.scale(1 + sq, 1 - sq);
  ctx.translate(0, -R * 0.6);

  dropPoints(xs, ys, N, R, t, 0.035, 0.24);
  smoothClosed(ctx, xs, ys, N);
  const jf = p.plain ? null : jellyFrame(t);
  ctx.fillStyle = jf ? shiftHex(COLORS.mint, jf.J, jf.a) : COLORS.mint;
  ctx.fill();

  // Interior recortado: sombra cel, núcleo de pigmento, luz interna y burbujas
  ctx.save();
  ctx.clip();
  ctx.fillStyle = jf ? shiftHex(COLORS.mintDark, jf.J, jf.a) : COLORS.mintDark;
  ctx.beginPath();
  ctx.rect(-R * 2, -R * 2, R * 4, R * 4);
  ctx.ellipse(-R * 0.14, -R * 0.2, R * 1.0, R * 0.9, 0, 0, TAU);
  ctx.fill('evenodd');
  ctx.fillStyle = 'rgba(168,245,220,0.55)';
  ctx.beginPath(); ctx.ellipse(-R * 0.2, -R * 0.1, R * 0.55, R * 0.45, -0.3, 0, TAU); ctx.fill();
  if (p.current) {
    const c = PIGMENTS[p.current].color;
    ctx.globalAlpha = 0.6 + 0.35 * p.coreFlash;
    ctx.fillStyle = c;
    const cx = Math.sin(t * 1.9) * R * 0.15, cy = R * 0.3 + Math.cos(t * 1.4) * R * 0.06;
    ctx.beginPath(); ctx.arc(cx, cy, R * (0.24 + 0.08 * p.coreFlash), 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  for (let j = 0; j < 3; j++) {
    const ph = (t * 0.35 + j * 0.33) % 1;
    ctx.beginPath();
    ctx.arc(R * (0.35 + 0.12 * Math.sin(j * 2.1 + t)), R * 0.55 - ph * R * 0.9, R * (0.045 + 0.02 * j) * (1 - ph * 0.5), 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  smoothClosed(ctx, xs, ys, N);
  ctx.lineWidth = lw; ctx.strokeStyle = OUT; ctx.lineJoin = 'round';
  ctx.stroke();

  glossArc(ctx, -R * 0.02, R * 0.05, R * 0.7, R * 0.14);

  // Ojos grandes
  const lx = p.lookX, ly = p.lookY;
  const ex = lx * R * 0.18, ey = -R * 0.05 + ly * R * 0.12;
  const open = 1 - p.blink;
  for (let side = -1; side <= 1; side += 2) {
    const cx = ex + side * R * 0.36, cy = ey;
    if (open < 0.35) { // ojo cerrado feliz ^
      ctx.strokeStyle = OUT; ctx.lineWidth = lw * 0.8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(cx, cy + R * 0.06, R * 0.14, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      continue;
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(cx, cy, R * 0.21, R * 0.27 * open, 0, 0, TAU); ctx.fill();
    ctx.lineWidth = lw * 0.7; ctx.strokeStyle = OUT; ctx.stroke();
    const ix = cx + lx * R * 0.06, iy = cy + ly * R * 0.08;
    ctx.save();
    ctx.beginPath(); ctx.ellipse(cx, cy, R * 0.21, R * 0.27 * open, 0, 0, TAU); ctx.clip();
    ctx.fillStyle = OUT;
    ctx.beginPath(); ctx.ellipse(ix, iy, R * 0.16, R * 0.2, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2E9BB0';
    ctx.beginPath(); ctx.ellipse(ix, iy + R * 0.1, R * 0.11, R * 0.08, 0, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(ix - R * 0.06, iy - R * 0.08, R * 0.075, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(ix + R * 0.06, iy + R * 0.06, R * 0.035, 0, TAU); ctx.fill();
  }

  // Mejillas rosadas
  ctx.fillStyle = COLORS.cheek;
  for (let side = -1; side <= 1; side += 2) {
    ctx.beginPath(); ctx.ellipse(ex + side * R * 0.6, ey + R * 0.24, R * 0.12, R * 0.07, 0, 0, TAU); ctx.fill();
  }

  // Boca: abierta y alegre al escupir, sonrisa en reposo
  const mx = ex * 0.9, my = ey + R * 0.3;
  if (p.shootFlash > 0.05) {
    const w = R * (0.12 + 0.08 * p.shootFlash), h = R * (0.1 + 0.16 * p.shootFlash);
    ctx.beginPath();
    ctx.moveTo(mx - w, my - h * 0.2);
    ctx.quadraticCurveTo(mx, my - h * 0.45, mx + w, my - h * 0.2);
    ctx.quadraticCurveTo(mx + w, my + h, mx, my + h);
    ctx.quadraticCurveTo(mx - w, my + h, mx - w, my - h * 0.2);
    ctx.closePath();
    ctx.fillStyle = '#5A1F3A'; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = '#FF7A9A';
    ctx.beginPath(); ctx.ellipse(mx, my + h * 0.95, w * 0.75, h * 0.45, 0, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.lineWidth = lw * 0.7; ctx.strokeStyle = OUT; ctx.stroke();
  } else {
    ctx.strokeStyle = OUT; ctx.lineWidth = lw * 0.7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(mx, my - R * 0.06, R * 0.1, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
  }
  if (!p.plain) {   // accesorio sobre la caja equivalente al sprite (base en R·0,75)
    ctx.translate(0, R * 0.75);
    if ((p.lookX || 0) < -0.15) ctx.scale(-1, 1);
    drawHat(ctx, p.hat ?? shownHat(), t, R * 2.5, R * 2.3);
  }
  ctx.restore();
}
