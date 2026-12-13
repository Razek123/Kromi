import { recolorMasked } from './jellyMask.js';
import { jellyPalette } from '../customization.js';
// Teñido del cuerpo de Kromi por píxel en un canvas aparte (una sola vez por color y sprite).
// Solo cambia el tono de la gelatina (verdes/cian del sprite); ojos blancos, mejillas, boca y
// contorno oscuro casi no se tocan. No usa ctx.filter: Safari iOS lo soporta tarde o mal.
const BASE_HUE = 155;      // tono medio de la gelatina menta del sprite
const LO = 92, HI = 218;   // rango de tonos que se consideran "cuerpo"
export const PRISM_STEPS = 6;   // tonos cacheados del Prisma (el render funde entre dos seguidos)
// Disfraces integrales (frames con sel): SOLO la gelatina verde-menta original. Máscara HSL estricta:
// tono 130°–172°, saturación ≥ 22 %, luminosidad 28 %–86 % (bordes suaves de 6° / 3 %). Así quedan
// fuera contornos azul marino, brillos blancos, ojos y los colores propios de los disfraces: rojos,
// dorados, morados, azul oscuro, obsidiana, cristales/visores cian claros y el chorro arcoíris.
const SEL_LO = 130, SEL_HI = 172, SEL_EDGE = 6, SEL_SAT = 0.22, SEL_L_LO = 0.28, SEL_L_HI = 0.86;
// Además solo se tiñen las zonas de gelatina CONECTADAS al cuerpo principal (componente mayor y las que
// caen dentro de su caja): una franja verde del arcoíris o un adorno verde suelto nunca cambia de color.
const BODY_PAD = 4;
// Junto a la gelatina (a ≤ SEL_NEAR px de un píxel claramente de cuerpo) se aceptan también los tonos
// pálidos verde-oliva (60°–198°, casi sin saturación): son el difuminado de mejillas y brillos sobre
// la menta y, si no se tiñen, quedan como manchitas verdes. Del rosa de las mejillas solo se tiñe el
// aro apagado (saturación < 50 %); el rosa vivo queda intacto.
const GROW_HI = 182;
const NEAR_LO = 60, NEAR_HI = 176, SEL_NEAR = 3, NEAR_HUE = 148, CHEEK_NEAR = 5, OLIVE_GROW = 12;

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
const weightSel = (h, s, l) => Math.max(0, Math.min(1,
  (h - SEL_LO + SEL_EDGE) / SEL_EDGE, (SEL_HI + SEL_EDGE - h) / SEL_EDGE,   // 124°→130° … 172°→178°
  (s - SEL_SAT + 0.03) / 0.03,                                             // 19 %→22 %
  (l - SEL_L_LO + 0.03) / 0.03, (SEL_L_HI + 0.03 - l) / 0.03));            // 25 %→28 % … 86 %→89 %

// nearCheek: el aro rosa-gris apagado solo se tiñe junto a una mejilla (no piel de capa, pinceles, oro…)
// Blancos y brillos (l > 0,86: dientes, reflejos) nunca entran.
const weightNear = (h, s, l, nearCheek) => (l > 0.86 ? 0 : h < NEAR_LO || h > 330
  ? (nearCheek ? Math.max(0, Math.min(1, (0.5 - s) / 0.12, (s - 0.04) / 0.04)) : 0)   // el rosa vivo (s > 0,5) no
  : Math.max(0, Math.min(1, (NEAR_HI - h) / 6, (s - 0.02) / 0.04)));

function shiftPixel(r, g, b, J, hue, sel = false) {
  const [h, s, l] = rgb2hsl(r / 255, g / 255, b / 255);
  return shiftHsl(r, g, b, h, s, l, sel ? weightSel(h, s, l) : weight(h, s), J, hue);
}
function shiftHsl(r, g, b, h, s, l, w, J, hue) {
  if (w <= 0) return null;
  const nh = hue + (Math.min(HI, Math.max(LO, h)) - BASE_HUE) * J.squeeze;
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

// Máscara de cuerpo del cuadro (0–255 por píxel), leída una vez del *-mask.webp de su atlas
function maskBytes(s) {
  if (s.mb) return s.mb;
  try {
    const c = document.createElement('canvas');
    c.width = s.w; c.height = s.h;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(s.msk.img, s.msk.x, s.msk.y, s.w, s.h, 0, 0, s.w, s.h);
    const d = x.getImageData(0, 0, s.w, s.h).data, mb = new Uint8Array(s.w * s.h);
    for (let p = 0; p < mb.length; p++) mb[p] = d[p * 4];
    return (s.mb = mb);
  } catch { s.msk = null; return null; }   // sin máscara legible: teñido selectivo por tono
}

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
    const mb = s.msk ? maskBytes(s) : null;
    if (mb) recolorMasked(d, mb, jellyPalette(J, hue));   // v1.0: máscara de cuerpo precalculada (exacta)
    else if (s.sel) tintSel(d, s.w, s.h, J, hue, s.guard || null);
    else for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 8) continue;
      const o = shiftPixel(d[i], d[i + 1], d[i + 2], J, hue);
      if (o) { d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = o[2]; }
    }
    x.putImageData(img, 0, 0);
  } catch { /* canvas "contaminado": se queda el original */ }
  s.tint[key] = c;
  touch(s, key);
  return c;
}

// Teñido selectivo de un cuadro de disfraz: 1) peso estricto por píxel; 2) máscara "cerca del cuerpo"
// (dilatación separable de los píxeles con peso > 0,5); 3) ahí también se tiñen los tonos pálidos.
// guard (v1.0): elipse { x, y, rx, ry } que nunca se tiñe: el resplandor arcoíris dentro de la boca abierta
// de la Ulti (sus tonos verdes caen dentro de la caja del cuerpo y, sin esto, cambiarían con la gelatina).
const inGuard = (x, y, g) => ((x - g.x) / g.rx) ** 2 + ((y - g.y) / g.ry) ** 2 < 1;
// Interior de la boca: relleno desde el centro de la elipse que se detiene en el contorno oscuro de los
// labios (luminosidad < 22 %) y nunca sale de la elipse. Así la gelatina que cae dentro del círculo
// (mejilla, barbilla) se tiñe igual; solo el resplandor encerrado por la boca queda intacto.
function mintAt(d, p) {
  const i = p * 4, r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, dd = mx - mn;
  if (dd === 0) return 0;
  const s = l > 0.5 ? dd / (2 - mx - mn) : dd / (mx + mn);
  const h = 60 * (mx === r ? (g - b) / dd + (g < b ? 6 : 0) : mx === g ? (b - r) / dd + 2 : (r - g) / dd + 4);
  return weightSel(h, s, l);
}
function guardMask(d, W, H, g) {
  const m = new Uint8Array(W * H), st = [];
  const lum = (p) => { const i = p * 4; if (d[i + 3] < 8) return 0; const r = d[i], gg = d[i + 1], b = d[i + 2]; return (Math.max(r, gg, b) + Math.min(r, gg, b)) / 510; };
  const x0 = Math.round(g.x), y0 = Math.round(g.y);
  if (x0 < 0 || y0 < 0 || x0 >= W || y0 >= H) return m;
  st.push(y0 * W + x0); m[y0 * W + x0] = 1;
  while (st.length) {
    const p = st.pop(), x = p % W, y = (p - x) / W;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const q = ny * W + nx;
      if (m[q] || !inGuard(nx, ny, g) || lum(q) < 0.22) continue;
      // En el anillo exterior no cruza gelatina menta: si el labio tiene un hueco, no se cuela a la mejilla
      if (((nx - g.x) / g.rx) ** 2 + ((ny - g.y) / g.ry) ** 2 > 0.36 && mintAt(d, q) > 0.5) continue;
      m[q] = 1; st.push(q);
    }
  }
  return m;
}
function tintSel(d, W, H, J, hue, guard = null) {
  const n = W * H, hs = new Float32Array(n * 3), w = new Float32Array(n);
  const gm = guard ? guardMask(d, W, H, guard) : null;
  const core = new Uint8Array(n), cheek = new Uint8Array(n), tmp = new Uint8Array(n);
  for (let p = 0; p < n; p++) {
    const i = p * 4;
    if (d[i + 3] < 8) continue;
    // HSL en línea (sin arreglos por píxel: este bucle recorre ~40 000 píxeles por cuadro)
    const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
    const mx = r > g ? (r > b ? r : b) : (g > b ? g : b), mn = r < g ? (r < b ? r : b) : (g < b ? g : b);
    const l = (mx + mn) / 2, dd = mx - mn;
    let h = 0, s = 0;
    if (dd > 0) {
      s = l > 0.5 ? dd / (2 - mx - mn) : dd / (mx + mn);
      h = 60 * (mx === r ? (g - b) / dd + (g < b ? 6 : 0) : mx === g ? (b - r) / dd + 2 : (r - g) / dd + 4);
    }
    hs[p * 3] = h; hs[p * 3 + 1] = s; hs[p * 3 + 2] = l;
    w[p] = gm && gm[p] ? 0 : weightSel(h, s, l);
    if (w[p] > 0.5) core[p] = 1;
    if ((h < 30 || h > 340) && s > 0.45 && l > 0.5) cheek[p] = 1;   // rosa vivo de las mejillas (y boca)
  }
  // Sombras oliva conectadas a la gelatina (p. ej. bajo la mejilla inflada del ataque): crecen desde el
  // cuerpo solo a través de píxeles oliva, hasta OLIVE_GROW px (no salta al arcoíris ni a las alas).
  // Desde el núcleo estricto, la misma gelatina se extiende a sus brillos lima (95°–130°) y a su sombra
  // turquesa (172°–182°) solo si están pegados al cuerpo (≤ OLIVE_GROW px sin salir de esos tonos):
  // nunca alcanza cristales, visores ni alas, que están separados por el contorno oscuro.
  const olive = tmp;
  for (let p = 0; p < n; p++) {
    const h = hs[p * 3], s = hs[p * 3 + 1], l = hs[p * 3 + 2];
    olive[p] = d[p * 4 + 3] >= 8 && ((h >= NEAR_LO && h < SEL_LO && s > 0.2) || (h >= SEL_HI && h <= GROW_HI && s > 0.22)) && l >= 0.25 && l <= 0.86 ? 1 : 0;
  }
  keepBody(core, w, W, H, !!gm);
  const grown = growInto(core, olive, W, H, OLIVE_GROW);
  dilate(core, tmp, W, H, SEL_NEAR);
  for (let p = 0; p < n; p++) if (grown[p]) { core[p] = 1; w[p] = Math.max(w[p], 1); }
  dilate(cheek, tmp, W, H, CHEEK_NEAR);
  for (let p = 0; p < n; p++) {
    const i = p * 4;
    if (d[i + 3] < 8 || (gm && gm[p])) continue;
    let h = hs[p * 3], s = hs[p * 3 + 1], wp = w[p];
    if (core[p] || cheek[p]) {   // junto al cuerpo o dentro/alrededor de una mejilla (la inflada es grande)
      const wn = weightNear(h, s, hs[p * 3 + 2], cheek[p]);
      // Borde desaturado (oliva o halo pálido alrededor de la mejilla): sobre menta casi no se ve, pero
      // teñido queda como aro gris → toma el tono medio de la gelatina y su saturación (~0,56).
      // Fuera de las mejillas solo se corrige el oliva: el sombreado pálido del cuerpo se respeta.
      if (wn > wp || (cheek[p] && wp > 0 && s < 0.56 && h >= SEL_LO)) { wp = Math.max(wp, wn); s = Math.max(s, 0.56); h = NEAR_HUE; }
    }
    const o = shiftHsl(d[i], d[i + 1], d[i + 2], h, s, hs[p * 3 + 2], wp, J, hue);
    if (o) { d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = o[2]; }
  }
}
// Deja en `core` (y su peso en `w`) solo el cuerpo: el componente conectado mayor (8-vecinos) y los
// componentes cuyo centro cae dentro de su caja (+BODY_PAD) o justo encima. El resto vuelve a peso 0.
function keepBody(core, w, W, H, split = false) {
  const N = W * H, lab = new Int32Array(N), stack = new Int32Array(N);
  const comps = [];   // [área, x0, y0, x1, y1, sx, sy]
  let n = 0;
  for (let p0 = 0; p0 < N; p0++) {
    if (!core[p0] || lab[p0]) continue;
    const id = ++n; let top = 0, area = 0, x0 = W, y0 = H, x1 = 0, y1 = 0, sx = 0, sy = 0;
    stack[top++] = p0; lab[p0] = id;
    while (top) {
      const p = stack[--top], x = p % W, y = (p - x) / W;
      area++; sx += x; sy += y;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const q = ny * W + nx;
        if (core[q] && !lab[q]) { lab[q] = id; stack[top++] = q; }
      }
    }
    comps.push([area, x0, y0, x1, y1, sx / area, sy / area]);
  }
  if (!n) return;
  let big = 0;
  for (let i = 1; i < n; i++) if (comps[i][0] > comps[big][0]) big = i;
  const B = comps[big].slice(), keep = new Uint8Array(n + 1);
  // Boca abierta (frame con guard): la boca parte la gelatina en trozos grandes (mejilla, barbilla).
  // La caja del cuerpo pasa a ser la unión de los trozos de ≥ 15 % del mayor; el arcoíris de dentro de
  // la boca ya tiene peso 0, así que no forma trozos.
  if (split) for (const c of comps) if (c[0] >= comps[big][0] * 0.15) {
    B[1] = Math.min(B[1], c[1]); B[2] = Math.min(B[2], c[2]); B[3] = Math.max(B[3], c[3]); B[4] = Math.max(B[4], c[4]);
  }
  for (let i = 0; i < n; i++) {
    const c = comps[i];
    // Dentro de la caja del cuerpo, o encima de ella (coronilla cortada por gafas, visor o sombrero)
    const up = (B[4] - B[2]) * 0.6;
    keep[i + 1] = i === big || (split && c[0] >= comps[big][0] * 0.15) ||
      (c[0] >= comps[big][0] * 0.2 && c[5] >= B[1] && c[5] <= B[3]) ||   // coronilla grande partida por visor/banda
      (c[5] >= B[1] - BODY_PAD && c[5] <= B[3] + BODY_PAD && c[6] >= B[2] - BODY_PAD - up && c[6] <= B[4] + BODY_PAD) ? 1 : 0;
  }
  for (let p = 0; p < N; p++) if (lab[p] && !keep[lab[p]]) { core[p] = 0; w[p] = 0; }
  // Píxeles de borde suave (0 < w ≤ 0,5) lejos de cualquier componente válido también fuera
  for (let p = 0; p < N; p++) {
    if (w[p] <= 0 || core[p]) continue;
    const x = p % W, y = (p - x) / W;
    let ok = false;
    for (let dy = -2; dy <= 2 && !ok; dy++) for (let dx = -2; dx <= 2 && !ok; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < W && ny < H && core[ny * W + nx]) ok = true;
    }
    if (!ok) w[p] = 0;
  }
}

// Crecimiento geodésico: píxeles de `allow` alcanzables desde `seed` en ≤ steps pasos (4-vecinos).
function growInto(seed, allow, W, H, steps) {
  const out = new Uint8Array(W * H);
  const N = W * H;
  const free = (q) => q >= 0 && q < N && !out[q] && !seed[q] && allow[q];
  // frente inicial: solo semillas que tocan un píxel permitido (casi siempre unas pocas decenas)
  let front = [];
  for (let p = 0; p < N; p++) {
    if (!seed[p]) continue;
    const x = p % W;
    if ((x > 0 && free(p - 1)) || (x < W - 1 && free(p + 1)) || free(p - W) || free(p + W)) front.push(p);
  }
  for (let k = 0; k < steps && front.length; k++) {
    const next = [];
    for (let j = 0; j < front.length; j++) {
      const p = front[j], x = p % W;
      if (x > 0 && free(p - 1)) { out[p - 1] = 1; next.push(p - 1); }
      if (x < W - 1 && free(p + 1)) { out[p + 1] = 1; next.push(p + 1); }
      if (free(p - W)) { out[p - W] = 1; next.push(p - W); }
      if (free(p + W)) { out[p + W] = 1; next.push(p + W); }
    }
    front = next;
  }
  return out;
}
// Dilatación separable (cuadrado de lado 2R+1) de una máscara 0/1, en su sitio.
function dilate(m, tmp, W, H, R) {
  for (let y = 0; y < H; y++) for (let x0 = 0; x0 < W; x0++) {
    let v = 0;
    for (let x = Math.max(0, x0 - R), e = Math.min(W - 1, x0 + R); x <= e && !v; x++) v = m[y * W + x];
    tmp[y * W + x0] = v;
  }
  for (let x = 0; x < W; x++) for (let y0 = 0; y0 < H; y0++) {
    let v = 0;
    for (let y = Math.max(0, y0 - R), e = Math.min(H - 1, y0 + R); y <= e && !v; y++) v = tmp[y * W + x];
    m[y0 * W + x] = v;
  }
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
