// Teñido del cuerpo de Kromi por píxel en un canvas aparte (una sola vez por color y sprite).
// Solo cambia el tono de la gelatina (verdes/cian del sprite); ojos blancos, mejillas, boca y
// contorno oscuro casi no se tocan. No usa ctx.filter: Safari iOS lo soporta tarde o mal.
const BASE_HUE = 155;      // tono medio de la gelatina menta del sprite
const LO = 92, HI = 218;   // rango de tonos que se consideran "cuerpo"
export const PRISM_STEPS = 6;   // tonos cacheados del Prisma (el render funde entre dos seguidos)
// Disfraces integrales (frames con sel): solo la gelatina menta/turquesa, para no teñir sombreros,
// capas, visores, cristales ni el chorro arcoíris. Tono 108°–192° (incluye la sombra turquesa de la base) y saturación > 12 % (los brillos pálidos de la gelatina también), bordes suaves.
const SEL_LO = 108, SEL_HI = 192, SEL_EDGE = 8, SEL_SAT = 0.12;

function rgb2hsl(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  let h;
  if (mx === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (mx === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}
function hue2c(p, q, t) {
  if (t < 0) t += 1; if (t > 1) t -= 1;
  if (t < 1 / 6) return p + (q - p) * 6 * t;
  if (t < 1 / 2) return q;
  if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
  return p;
}
function hsl2rgb(h, s, l) {
  if (s === 0) return [l, l, l];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q, hh = (((h % 360) + 360) % 360) / 360;
  return [hue2c(p, q, hh + 1 / 3), hue2c(p, q, hh), hue2c(p, q, hh - 1 / 3)];
}

// Peso 0..1 de "cuánto es cuerpo" un tono (borde suave de 16°)
const weight = (h, s) => (s < 0.1 ? 0 : Math.max(0, Math.min(1, (h - LO) / 16, (HI - h) / 16)));
const weightSel = (h, s) => Math.max(0, Math.min(1, (h - SEL_LO + SEL_EDGE / 2) / SEL_EDGE, (SEL_HI + SEL_EDGE / 2 - h) / SEL_EDGE, (s - SEL_SAT + 0.04) / 0.08));

function shiftPixel(r, g, b, J, hue, sel = false) {
  const [h, s, l] = rgb2hsl(r / 255, g / 255, b / 255);
  const w = sel ? weightSel(h, s) : weight(h, s);
  if (w <= 0) return null;
  const nh = hue + (h - BASE_HUE) * J.squeeze;
  const [nr, ng, nb] = hsl2rgb(nh, Math.min(1, s * J.sat), Math.min(1, l * J.light));
  return [r + (nr * 255 - r) * w, g + (ng * 255 - g) * w, b + (nb * 255 - b) * w];
}

// Tope de memoria: los teñidos viven en una LRU global (34 frames × 8 tonos del Prisma no caben
// en un móvil). Lo menos usado se libera; lo visible se queda caliente.
const TINT_CAP = 120;
const lru = new Map();   // "id|key" -> [sprite, key]
let uid = 0;
export let tintWork = 0; // teñidos calculados en este frame (presupuesto, lo reinicia tintBudgetReset)
export const tintBudgetReset = () => { tintWork = 0; };

function touch(s, key) {
  const k = s.tid + '|' + key;
  lru.delete(k); lru.set(k, [s, key]);
  while (lru.size > TINT_CAP) {
    const [old, [os, ok]] = lru.entries().next().value;
    lru.delete(old);
    if (os.tint) delete os.tint[ok];
  }
}
export const peekTint = (s, J, step = 0) => (!J || J.hue === null ? s.cv : s.tint?.[J.id + ':' + (J.cycle ? step : 0)] || null);

// s: entrada de sprites ({ cv, w, h }). J: color del Vestidor. step: paso del Prisma.
export function tinted(s, J, step = 0) {
  if (!J || J.hue === null) return s.cv;
  const hue = J.cycle ? (step / PRISM_STEPS) * 360 : J.hue;
  const key = J.id + ':' + (J.cycle ? step : 0);
  s.tint ||= {};
  s.tid ??= ++uid;
  let c = s.tint[key];
  if (c) { touch(s, key); return c; }
  tintWork++;
  c = document.createElement('canvas');
  c.width = s.w; c.height = s.h;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(s.cv, 0, 0);
  try {
    const img = x.getImageData(0, 0, s.w, s.h), d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 8) continue;
      const o = shiftPixel(d[i], d[i + 1], d[i + 2], J, hue, s.sel);
      if (o) { d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = o[2]; }
    }
    x.putImageData(img, 0, 0);
  } catch { /* canvas "contaminado": se queda el original */ }
  s.tint[key] = c;
  touch(s, key);
  return c;
}

// Libera los teñidos de un sprite (al cambiar de color en el Vestidor)
export function dropTints(s, keepId) {
  if (!s?.tint) return;
  for (const k of Object.keys(s.tint)) if (!k.startsWith(keepId + ':')) delete s.tint[k];
}

// Mismo cambio de tono para un color hex (Kromi procedural de respaldo)
export function shiftHex(hex, J, step = 0) {
  if (!J || J.hue === null) return hex;
  const n = parseInt(hex.slice(1), 16);
  const hue = J.cycle ? (step / PRISM_STEPS) * 360 : J.hue;
  const o = shiftPixel((n >> 16) & 255, (n >> 8) & 255, n & 255, J, hue);
  if (!o) return hex;
  return '#' + o.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
}
