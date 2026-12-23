// Kromi caricatura: gelatina menta con contorno grueso, cel-shading, brillo curvo,
// mejillas, ojos grandes con doble destello y boca expresiva.
import { PIGMENTS, COLORS, OUTLINE_W, TUNING } from '../config.js';
import { TAU } from '../utils/math.js';
import { smoothClosed } from './shapes.js';
import { OUT, floorShadow, glossArc, dropPoints } from './toon.js';
import { silhouette, kromiAtlas, costumeAtlas, fluidAtlas, kromiGelSide, puffFrame } from '../assets.js';
import { clamp } from '../utils/math.js';
import { makeAnim, FLUID, PUFF_SQUASH } from '../animator.js';
import { shownCostume, isMythic } from '../customization.js';
// v1.0 · Opción A: cero tintes en código. Cada aspecto se dibuja 100 % tal cual fue ilustrado.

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

// v1.0 — Ancla del Rayo: el centro de la boca abierta del cuadro actual (medido por el recortador en el
// atlas fluido: mx/my respecto al pivote) transformado EXACTAMENTE como se dibuja Kromi (pose(): pivote,
// micro-vibración, inclinación, volteo y squash). Sin atlas nuevo: posición medida del atlas antiguo.
const MOUTH = { fwd: 0.6, up: 1.17 };
export const TILT_MAX = (28 * Math.PI) / 180;   // ±28° hacia arriba/abajo
const POSE = { s: null, k: 1, sx: 1, sy: 1, rot: 0, x: 0, y: 0, lift: 0 };
export function kromiMouth(p, out = {}, t = p.t || 0) {
  const P = pose(p, t);
  const f = p.facing < 0 ? -1 : 1;
  let lx, ly;
  if (P.s && P.s.mx !== undefined) { lx = P.s.mx * P.k; ly = P.s.my * P.k; }
  else { lx = MOUTH.fwd * p.r; ly = -MOUTH.up * p.r; }
  lx *= f * P.sx; ly *= P.sy;
  const c = Math.cos(P.rot), sn = Math.sin(P.rot);
  out.x = P.x + lx * c - ly * sn;
  out.y = P.y + lx * sn + ly * c;
  return out;
}
// Inclinación objetivo hacia el ángulo de apuntado, limitada a ±28° respecto al frente
export function tiltFor(angle) {
  const ca = Math.cos(angle), f = ca < 0 ? -1 : 1;
  return f * clamp(Math.atan2(Math.sin(angle), Math.abs(ca)), -TILT_MAX, TILT_MAX);
}

export function drawKromiShadow(ctx, p) {
  floorShadow(ctx, p.x, kromiBaseY(p), p.r * (1.05 + p.squash * 0.9), p.r * 0.28);
}

// Disfraz integral (fila de kromi-costumes-atlas): mismos estados que el Kromi base, menos cuadros.
//   idle [0,1,2,1] a 6 FPS · move [3,4,5] a 10 FPS (× Deslizamiento y velocidad) · dash: 6 los
//   primeros 40 ms y luego 7 · attack 8 (con retroceso) · hurt 9 · rainbow 10 (con vibración).
const IDLE_SEQ = [0, 1, 2, 1];
function costumeFrame(C, a) {
  if (!a) return C.idle[0];
  switch (a.state) {
    case 'move': return C.move[Math.floor(a.mc * 10) % 3];
    case 'dash': return C.dash[a.st < 0.04 ? 0 : 1];
    case 'attack': case 'recoil': return C.attack[0];
    case 'hurt': return C.hurt[0];
    case 'rainbow': return C.rainbow[0];
    case 'brake': return C.move[0];
    default: return C.idle[IDLE_SEQ[Math.floor(a.st * 6) % 4]];
  }
}
const costumeId = (p) => { const id = p.costume ?? shownCostume(); return id && id !== 'none' ? id : null; };
const activeCostume = (p) => { const id = costumeId(p); return id ? costumeAtlas(id) : null; };
// Cuadros limpios de boca abierta de la Ulti (kromi-fluid-atlas: inhale/mouth). Las Formas Míticas usan su
// propia columna rainbow (con la boca medida), así que no pasan por aquí.
const fluidOf = (p) => { const id = costumeId(p); return id && isMythic(id) ? null : fluidAtlas(id || 'none'); };

// Cuadro de la Ulti con boca limpia (null → cuadros del atlas del aspecto)
function fluidFrame(F, a) {
  if (!F || !a || a.state !== 'rainbow') return null;
  return a.st < FLUID.inhale && !a.rbOut ? F.inhale[0] : F.mouth[0];
}
// Disparo sin burbuja: base + 8 disfraces → kromi-shoot-puff-atlas; Formas Míticas → su columna 8 (attack)
function puffOf(p) {
  if (p.anim?.state !== 'attack') return null;
  const id = costumeId(p);
  return id && isMythic(id) ? null : puffFrame(id || 'none');
}

// Frame actual: Ulti con boca limpia, disparo limpio, luego el aspecto equipado (o en vista previa) y por
// último el atlas base según p.anim.
export function kromiFrame(p) {
  const A = kromiAtlas;
  if (!A) return null;
  const fl = fluidFrame(fluidOf(p), p.anim) || puffOf(p);
  if (fl) return fl;
  const C = activeCostume(p);
  if (C) return costumeFrame(C, p.anim);
  const a = p.anim, list = (a && A[a.state]) || A.idle;
  return list[Math.min(a ? a.f : 0, list.length - 1)] || A.idle[0];
}

// Pose de dibujo del cuadro actual: escala, squash, rotación y pivote en mundo. La comparten drawKromi y
// kromiMouth, así el Rayo nace siempre en el píxel exacto de la boca dibujada (cero desfases).
function pose(p, t) {
  const A = kromiAtlas, P = POSE;
  P.s = null;
  const R = p.r, a = p.anim;
  if (!A) { P.k = 1; P.sx = P.sy = 1; P.rot = p.tilt || 0; P.x = p.x; P.y = kromiBaseY(p) + R * 0.06; P.lift = 0; return P; }
  const kBase = (R * 2.55) / A.refW;
  const F = fluidOf(p), fl = fluidFrame(F, a), pf = fl ? null : puffOf(p);
  const C = fl || pf ? null : activeCostume(p);
  const s = fl || pf || (C ? costumeFrame(C, a) : kromiFrame(p));
  let k = kBase;
  if (fl) k *= kromiGelSide ? kromiGelSide / F.refSide : A.idle[0].bw / (F.refSide * 1.3);
  else if (pf) k *= A.idle[0].bw / pf.refBw;
  else if (C) k *= A.idle[0].bw / C.bw;
  let sq = p.squash + 0.03 * Math.sin(t * 2.6);
  // Micro-squash al escupir (70–90 ms): se achata y ensancha y vuelve con el muelle de siempre
  if (a?.state === 'attack' && a.st < PUFF_SQUASH) sq += 0.13 * (1 - a.st / PUFF_SQUASH);
  const st = p.stretch - 1;
  const ax = Math.abs(Math.cos(p.moveAngle)), ay = Math.abs(Math.sin(p.moveAngle));
  P.s = s; P.k = k; P.lift = 0;
  P.sx = (1 + sq) * (1 + st * (ax - 0.6 * ay));
  P.sy = (1 - sq) * (1 + st * (ay - 0.6 * ax));
  P.x = p.x; P.y = kromiBaseY(p) + R * 0.06;
  // Micro-vibración con la boca abierta (y en el cuadro de Ulti de los disfraces sin atlas nuevo)
  if (a?.state === 'rainbow' && (fl ? s === F.mouth[0] : C)) { P.x += Math.sin(t * 91) * R * 0.035; P.y += Math.cos(t * 73) * R * 0.025; }
  P.rot = clamp(p.vx / 240, -1, 1) * 0.07 + (p.tilt || 0);   // se inclina hacia donde avanza (+ hacia el Rayo)
  return P;
}

// Frame del atlas anclado en su pivote inferior-centro, con squash & stretch desde la base y volteo.
// Escala única por atlas: el idle 1 mide lo mismo que el Kromi de siempre (R·2,55); el disfraz se
// iguala por el ancho del cuerpo, y el atlas fluido por el área de gelatina: la gelatina mide lo mismo
// con o sin disfraz y en todas las poses.
export function drawKromi(ctx, p, t) {
  if (!kromiAtlas) { drawKromiVector(ctx, p, t); return; }
  const P = pose(p, t), s = P.s, k = P.k;
  const W = s.w * k, H = s.h * k, X = -s.ax * k, Y = -s.ay * k;
  ctx.save();
  ctx.translate(P.x, P.y);
  ctx.rotate(P.rot);
  ctx.scale(p.facing < 0 ? -P.sx : P.sx, P.sy);
  // Parpadeo de invulnerabilidad tras recibir daño
  const blinkOff = p.invuln > 0 && p.hurtT <= 0 && ((p.invuln * 14) | 0) % 2 === 0;
  const A0 = blinkOff ? 0.4 : 1;
  ctx.globalAlpha = A0;
  ctx.drawImage(s.cv, X, Y, W, H);
  if (p.hurtT > 0) { ctx.globalAlpha = p.hurtT * 0.55; ctx.drawImage(silhouette(s, '#FF4D6D'), X, Y, W, H); }
  if (p.current && p.coreFlash > 0) {                    // "trago" de color al absorber
    ctx.globalAlpha = p.coreFlash * 0.3;
    ctx.drawImage(silhouette(s, PIGMENTS[p.current].color), X, Y, W, H);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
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
  ctx.fillStyle = COLORS.mint;
  ctx.fill();

  // Interior recortado: sombra cel, núcleo de pigmento, luz interna y burbujas
  ctx.save();
  ctx.clip();
  ctx.fillStyle = COLORS.mintDark;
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
  ctx.restore();
}
