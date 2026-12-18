// Aspectos de Kromi en formato de atlas (mismo formato que kromi-costumes-atlas): utilidades compartidas por
// slice-founder-assets.mjs y slice-v1-assets.mjs. Fondo blanco → flood-fill desde los bordes por píxeles claros
// (el contorno oscuro hace de muro); lo alcanzado con color queda como luz semitransparente y lo gris se borra.
import sharp from 'sharp';
import { writeFile } from 'node:fs/promises';
import { chroma } from './slice-core.mjs';

export const RAW = 'raw-assets/', OUT = 'public/assets/sprites/';
export const STATE_OF = ['idle', 'idle', 'idle', 'move', 'move', 'move', 'dash', 'dash', 'attack', 'hurt', 'rainbow'];
const FRAME_H = 196, PAD = 3, GAP = 2;

export async function load(file) {
  const { data, info } = await sharp(RAW + file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { px: data, W: info.width, H: info.height };
}
// Recorta [x0,x1)×[y0,y1): RGBA con fondo transparente
export function cut({ px, W }, x0, y0, x1, y1) {
  const cw = x1 - x0, ch = y1 - y0, n = cw * ch, buf = Buffer.alloc(n * 4);
  for (let y = 0; y < ch; y++) px.copy(buf, y * cw * 4, ((y0 + y) * W + x0) * 4, ((y0 + y) * W + x1) * 4);
  // Papel (blanco casi puro) o trazo gris de lápiz; el crema del Prototipo (croma ~30) hace de muro
  const pale = (o) => { const m = Math.min(buf[o], buf[o + 1], buf[o + 2]), k = chroma(buf[o], buf[o + 1], buf[o + 2]); return (m > 205 && k < 20) || (m > 110 && k < 13); };
  const bg = new Uint8Array(n), q = new Int32Array(n);
  let qh = 0, qt = 0;
  const seed = (i) => { if (!bg[i] && pale(i * 4)) { bg[i] = 1; q[qt++] = i; } };
  for (let x = 0; x < cw; x++) { seed(x); seed((ch - 1) * cw + x); }
  for (let y = 0; y < ch; y++) { seed(y * cw); seed(y * cw + cw - 1); }
  while (qh < qt) {
    const i = q[qh++], x = i % cw;
    if (x > 0) seed(i - 1); if (x < cw - 1) seed(i + 1);
    if (i >= cw) seed(i - cw); if (i < n - cw) seed(i + cw);
  }
  for (let i = 0; i < n; i++) {
    if (!bg[i]) continue;
    const o = i * 4, r = buf[o], g = buf[o + 1], b = buf[o + 2];
    if (chroma(r, g, b) < 26) { buf[o + 3] = 0; continue; }       // papel, sombra y trazos grises
    const a = Math.max(255 - r, 255 - g, 255 - b) / 255;          // color a alfa (brillos)
    if (a <= 0.04) { buf[o + 3] = 0; continue; }
    const k = 1 - a;
    buf[o] = Math.round((r - 255 * k) / a); buf[o + 1] = Math.round((g - 255 * k) / a); buf[o + 2] = Math.round((b - 255 * k) / a);
    buf[o + 3] = Math.round(a * 255 * 0.85);
  }
  return { buf, cw, ch, bg };
}
// Componente opaco más grande (cuerpo + contorno): caja, centro, base
export function body(c) {
  const { buf, cw, ch } = c, n = cw * ch, seen = new Uint8Array(n), q = new Int32Array(n);
  let best = null;
  for (let s = 0; s < n; s++) {
    if (seen[s] || buf[s * 4 + 3] < 200) continue;
    let qh = 0, qt = 0, cnt = 0, x0 = cw, x1 = 0, y0 = ch, y1 = 0;
    seen[s] = 1; q[qt++] = s;
    while (qh < qt) {
      const i = q[qh++], x = i % cw, y = (i / cw) | 0; cnt++;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (const j of [x > 0 ? i - 1 : -1, x < cw - 1 ? i + 1 : -1, i - cw, i + cw]) if (j >= 0 && j < n && !seen[j] && buf[j * 4 + 3] >= 200) { seen[j] = 1; q[qt++] = j; }
    }
    if (!best || cnt > best.cnt) best = { cnt, x0, x1, y0, y1 };
  }
  return best;
}
export function bbox(c, minA = 24) {
  let x0 = c.cw, y0 = c.ch, x1 = -1, y1 = -1;
  for (let y = 0; y < c.ch; y++) for (let x = 0; x < c.cw; x++) if (c.buf[(y * c.cw + x) * 4 + 3] > minA) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return { x0, y0, x1, y1 };
}
// Columnas de tinta (no papel) → 11 tramos: los huecos más anchos separan los cuadros
export function columns({ px, W, H }, n) {
  const cnt = new Int32Array(W);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = (y * W + x) * 4, r = px[o], g = px[o + 1], b = px[o + 2];
    if (Math.min(r, g, b) < 150) cnt[x]++;
  }
  const runs = [];
  let s = -1;
  for (let x = 0; x <= W; x++) { const on = x < W && cnt[x] > 2; if (on && s < 0) s = x; if (!on && s >= 0) { runs.push([s, x - 1]); s = -1; } }
  while (runs.length > n) {   // une los tramos separados por el hueco más angosto
    let k = 0, g = Infinity;
    for (let i = 0; i < runs.length - 1; i++) { const d = runs[i + 1][0] - runs[i][1]; if (d < g) { g = d; k = i; } }
    runs.splice(k, 2, [runs[k][0], runs[k + 1][1]]);
  }
  if (runs.length !== n) throw new Error(`se esperaban ${n} cuadros y salieron ${runs.length}`);
  // Corte a mitad de cada hueco (los destellos sueltos caen con su cuadro)
  return runs.map((r, i) => [i ? ((runs[i - 1][1] + r[0]) >> 1) : 0, i < n - 1 ? ((r[1] + runs[i + 1][0]) >> 1) : W]);
}
// Banda vertical con contenido
export function rows({ px, W, H }) {
  let y0 = H, y1 = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x += 2) { const o = (y * W + x) * 4; if (Math.min(px[o], px[o + 1], px[o + 2]) < 150) { if (y < y0) y0 = y; if (y > y1) y1 = y; break; } }
  return [Math.max(0, y0 - 40), Math.min(H, y1 + 40)];
}

// Hoja de una sola fila con 11 cuadros (Fundadores)
export async function skin(name, file) {
  const sheet = await load(file), [ry0, ry1] = rows(sheet);
  return skinFromRects(name, sheet, columns(sheet, 11).map(([x0, x1]) => [x0, ry0, x1, ry1]));
}
// rects: 11 rectángulos [x0, y0, x1, y1) en el orden de STATE_OF
export async function skinFromRects(name, sheet, rects) {
  const frames = rects.map(([x0, y0, x1, y1]) => {
    const c = cut(sheet, x0, y0, x1, y1), b = body(c), bb = bbox(c);
    return { ...c, ...bb, ax: (b.x0 + b.x1) / 2, bw: b.x1 - b.x0 + 1, bottom: b.y1, topY: b.y0 };
  });
  // Suelo común: mediana de las bases (el cuadro en el aire conserva su salto)
  const bs = frames.map((f) => f.bottom).sort((a, z) => a - z), ground = bs[bs.length >> 1];
  for (const f of frames) f.ay = Math.max(f.bottom, ground) + 2;
  const hMax = Math.max(...frames.map((f) => f.y1 - f.y0 + 1)), S = Math.min(1, (FRAME_H - PAD * 2) / hMax);
  const layers = [], meta = { image: `${name}.webp`, scale: +S.toFixed(4), cols: STATE_OF, costumes: { [name]: {} } };
  let x = 0, rowH = 0;
  for (const [k, f] of frames.entries()) {
    const sw = f.x1 - f.x0 + 1, sh = f.y1 - f.y0 + 1, tw = Math.max(1, Math.round(sw * S)), th = Math.max(1, Math.round(sh * S));
    const small = await sharp(f.buf, { raw: { width: f.cw, height: f.ch, channels: 4 } }).extract({ left: f.x0, top: f.y0, width: sw, height: sh })
      .resize(tw, th, { kernel: 'lanczos3' }).png().toBuffer();
    const w = tw + PAD * 2, h = th + PAD * 2;
    layers.push({ input: small, left: x + PAD, top: PAD });
    (meta.costumes[name][STATE_OF[k]] ||= []).push({
      x, y: 0, w, h, anchorX: Math.round((f.ax - f.x0) * S) + PAD, anchorY: Math.round((f.ay - f.y0) * S) + PAD,
      top: Math.round((f.topY - f.ay) * S), bw: Math.round(f.bw * S),
    });
    x += w + GAP; rowH = Math.max(rowH, h);
  }
  const png = await sharp({ create: { width: x, height: rowH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(layers).png().toBuffer();
  const webp = await sharp(png).webp({ quality: 82, alphaQuality: 90, effort: 6, smartSubsample: true }).toBuffer();
  meta.size = { w: x, h: rowH };
  await writeFile(OUT + `skins/${name}.webp`, webp);
  await writeFile(OUT + `skins/${name}.json`, JSON.stringify(meta));
  console.log(`  ${name.padEnd(14)} ${x}×${rowH} · escala ${S.toFixed(3)} · ${(webp.length / 1024).toFixed(1)} KB`);
  return { png, w: x, h: rowH };
}

