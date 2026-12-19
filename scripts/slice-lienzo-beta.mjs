// Jefe Secreto «Lienzo Cero» (probada Beta) + vistazo de Kromi Anomalía:
//   npm run slice-lienzo
// Entradas (raw-assets/, no versionado; fondo blanco #FFFFFF, cuadrícula uniforme 4 × 3):
//   lienzo_cero_sheet_1.*      fila 1 idle ×4 · fila 2 sweep ×4 · fila 3 guard ×3 + stun_01
//   lienzo_cero_sheet_2.*      fila 1 phase_shift ×4 · fila 2 erase ×3 + stun_02 · fila 3 vortex ×4
//   skin-kromi-anomalia-raw.*  hoja 4 × 3 (se usa la celda [0,0], idle) o un sprite suelto
// Salidas:
//   public/assets/sprites/bosses/lienzo_cero/<anim>_NN.webp   24 cuadros de 256 × 256, pivote inferior-centro común
//   public/assets/sprites/skins/anomalia/preview.webp         Kromi Anomalía (256 × 256)
//   raw-assets/debug-lienzo-check.png                         damero oscuro con los 24 cuadros + preview
// Fondo: flood-fill desde los bordes de CADA celda por píxeles de papel (claros y poco saturados); el
// contorno oscuro #232136 hace de muro, así la porcelana y la máscara blancas nunca se tocan. La sombra
// elíptica gris del piso se borra (el juego dibuja la suya). Borde: defringe suave de 1 px.
import sharp from 'sharp';
import { mkdir, readdir, writeFile } from 'node:fs/promises';

const RAW = 'raw-assets/', OUT_B = 'public/assets/sprites/bosses/lienzo_cero/', OUT_S = 'public/assets/sprites/skins/anomalia/';
const FR = 256, FOOT = 246;   // cuadro de salida y línea de los pies dentro de él
const SHEET1 = [['idle', 4], ['sweep', 4], ['guard', 3, 'stun_01']];
const SHEET2 = [['phase_shift', 4], ['erase', 3, 'stun_02'], ['vortex', 4]];

async function find(stem) {
  const names = await readdir(RAW).catch(() => []);
  const hit = names.find((n) => n.startsWith(stem + '.') && /\.(png|jpe?g|webp)$/i.test(n));
  return hit ? RAW + hit : null;
}
async function load(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { px: data, W: info.width, H: info.height };
}
const chroma = (r, g, b) => Math.max(r, g, b) - Math.min(r, g, b);

// Celda [x0,y0,w,h] → RGBA sin fondo + máscara de opacos
function cut(S, x0, y0, w, h) {
  const n = w * h, buf = Buffer.alloc(n * 4);
  for (let y = 0; y < h; y++) S.px.copy(buf, y * w * 4, ((y0 + y) * S.W + x0) * 4, ((y0 + y) * S.W + x0 + w) * 4);
  // papel: casi blanco y sin color · sombra del piso: gris lila claro (solo en el tercio inferior)
  const paper = (i) => { const o = i * 4, r = buf[o], g = buf[o + 1], b = buf[o + 2], m = Math.min(r, g, b); return m > 222 && chroma(r, g, b) < 24; };
  const shade = (i) => { const o = i * 4, r = buf[o], g = buf[o + 1], b = buf[o + 2], m = Math.min(r, g, b); return (i / w) > h * 0.62 && m > 150 && chroma(r, g, b) < 34; };
  const bg = new Uint8Array(n), q = new Int32Array(n);
  let qh = 0, qt = 0;
  const seed = (i) => { if (!bg[i] && paper(i)) { bg[i] = 1; q[qt++] = i; } };
  for (let x = 0; x < w; x++) { seed(x); seed((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { seed(y * w); seed(y * w + w - 1); }
  const grow = (ok) => {
    while (qh < qt) {
      const i = q[qh++], x = i % w;
      const nb = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i >= w ? i - w : -1, i < n - w ? i + w : -1];
      for (const j of nb) if (j >= 0 && !bg[j] && ok(j)) { bg[j] = 1; q[qt++] = j; }
    }
  };
  grow(paper);
  qh = 0; qt = 0;                                   // 2.ª pasada: la sombra elíptica tocada por el papel
  for (let i = 0; i < n; i++) if (bg[i]) q[qt++] = i;
  grow((j) => paper(j) || shade(j));
  for (let i = 0; i < n; i++) if (bg[i]) buf[i * 4 + 3] = 0;
  // Defringe: el borde que toca el fondo pierde el blanco del papel (alfa según lo claro que sea)
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    if (bg[i] || !(bg[i - 1] || bg[i + 1] || bg[i - w] || bg[i + w])) continue;
    const o = i * 4, m = Math.min(buf[o], buf[o + 1], buf[o + 2]);
    if (m > 200 && chroma(buf[o], buf[o + 1], buf[o + 2]) < 30) buf[o + 3] = Math.round(255 * (1 - (m - 200) / 55) * 0.85);
  }
  return { buf, w, h, bg };
}
// Caja de lo visible, y base del cuerpo (componente opaco más grande: armadura + capa)
function measure(c) {
  const { buf, w, h } = c, n = w * h;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let i = 0; i < n; i++) if (buf[i * 4 + 3] > 24) { const x = i % w, y = (i / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const seen = new Uint8Array(n), q = new Int32Array(n);
  let best = null;
  for (let s = 0; s < n; s++) {
    if (seen[s] || buf[s * 4 + 3] < 200) continue;
    let qh = 0, qt = 0, cnt = 0, bx0 = w, bx1 = 0, by1 = 0;
    seen[s] = 1; q[qt++] = s;
    while (qh < qt) {
      const i = q[qh++], x = i % w, y = (i / w) | 0; cnt++;
      if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y > by1) by1 = y;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && !seen[j] && buf[j * 4 + 3] >= 200) { seen[j] = 1; q[qt++] = j; }
    }
    if (!best || cnt > best.cnt) best = { cnt, bx0, bx1, by1 };
  }
  return { x0, y0, x1, y1, foot: best ? best.by1 : y1, cx: w / 2 };   // centro: el de la celda (el personaje está centrado)
}

async function sheetCells(file, rows) {
  const S = await load(file), cw = Math.floor(S.W / 4), ch = Math.floor(S.H / 3), out = [];
  rows.forEach(([anim, k, last], r) => {
    for (let col = 0; col < 4; col++) {
      const name = col < k ? `${anim}_${String(col + 1).padStart(2, '0')}` : last;
      const c = cut(S, col * cw, r * ch, cw, ch);
      out.push({ name, c, m: measure(c) });
    }
  });
  return out;
}
// Escala común: lo más alto sobre los pies y lo más ancho a cada lado del centro caben en 256 × 256
function commonScale(list) {
  let up = 1, half = 1;
  for (const { m } of list) { up = Math.max(up, m.foot - m.y0); half = Math.max(half, m.cx - m.x0, m.x1 - m.cx); }
  return Math.min((FOOT - 4) / up, (FR / 2 - 4) / half);
}
async function frame(f, S) {
  const { c, m } = f, sw = m.x1 - m.x0 + 1, sh = m.y1 - m.y0 + 1;
  const tw = Math.max(1, Math.round(sw * S)), th = Math.max(1, Math.round(sh * S));
  const left = Math.round(FR / 2 - (m.cx - m.x0) * S), top = Math.round(FOOT - (m.foot - m.y0) * S);
  const small = await sharp(c.buf, { raw: { width: c.w, height: c.h, channels: 4 } })
    .extract({ left: m.x0, top: m.y0, width: sw, height: sh }).resize(tw, th, { kernel: 'lanczos3' }).png().toBuffer();
  // Lo que se salga del cuadro (pies en el aire, polvo) se recorta dentro de 256 × 256
  const L = Math.max(0, left), T = Math.max(0, top);
  const crop = await sharp(small).extract({ left: L - left, top: T - top, width: Math.min(tw - (L - left), FR - L), height: Math.min(th - (T - top), FR - T) }).png().toBuffer();
  return sharp({ create: { width: FR, height: FR, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: crop, left: L, top: T }]).png().toBuffer();
}

async function main() {
  const files = { s1: await find('lienzo_cero_sheet_1'), s2: await find('lienzo_cero_sheet_2'), an: await find('skin-kromi-anomalia-raw') };
  const missing = Object.entries({ s1: 'raw-assets/lienzo_cero_sheet_1.(png|jpg|jpeg|webp)', s2: 'raw-assets/lienzo_cero_sheet_2.(png|jpg|jpeg|webp)', an: 'raw-assets/skin-kromi-anomalia-raw.(png|jpg|jpeg|webp)' })
    .filter(([k]) => !files[k]).map(([, p]) => p);
  if (missing.length) { console.error('Faltan:\n  ' + missing.join('\n  ')); process.exit(1); }
  await mkdir(OUT_B, { recursive: true }); await mkdir(OUT_S, { recursive: true });
  const boss = [...await sheetCells(files.s1, SHEET1), ...await sheetCells(files.s2, SHEET2)];
  const S = commonScale(boss), tiles = [];
  for (const f of boss) {
    const png = await frame(f, S);
    const webp = await sharp(png).webp({ quality: 84, alphaQuality: 90, effort: 6 }).toBuffer();
    await writeFile(OUT_B + f.name + '.webp', webp);
    tiles.push({ name: f.name, png });
  }
  console.log(`  lienzo_cero   ${boss.length} cuadros ${FR}×${FR} · escala ${S.toFixed(3)}`);
  // Kromi Anomalía: hoja 4 × 3 (ancha) → celda [0,0] idle; si no, la imagen entera
  const A = await load(files.an), sheet = A.W / A.H > 1.2;
  const ac = sheet ? cut(A, 0, 0, Math.floor(A.W / 4), Math.floor(A.H / 3)) : cut(A, 0, 0, A.W, A.H);
  const am = measure(ac), aS = Math.min((FOOT - 4) / (am.foot - am.y0), (FR - 8) / (am.x1 - am.x0 + 1));
  const prev = await frame({ c: ac, m: { ...am, cx: (am.x0 + am.x1) / 2 } }, aS);
  await writeFile(OUT_S + 'preview.webp', await sharp(prev).webp({ quality: 86, alphaQuality: 90, effort: 6 }).toBuffer());
  tiles.push({ name: 'anomalia', png: prev });
  console.log(`  anomalia      preview ${FR}×${FR}${sheet ? ' (celda idle de la hoja 4 × 3)' : ''}`);
  // Damero oscuro de inspección: 5 columnas
  const cols = 5, rows = Math.ceil(tiles.length / cols), G = 8, CW = FR + G, CH = FR + G;
  const W = cols * CW + G, H = rows * CH + G, bg = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 4, d = ((x >> 4) + (y >> 4)) & 1 ? 52 : 34; bg[o] = d; bg[o + 1] = d; bg[o + 2] = d + 12; bg[o + 3] = 255; }
  await sharp(bg, { raw: { width: W, height: H, channels: 4 } })
    .composite(tiles.map((t, i) => ({ input: t.png, left: G + (i % cols) * CW, top: G + Math.floor(i / cols) * CH })))
    .png().toFile(RAW + 'debug-lienzo-check.png');
  console.log('  raw-assets/debug-lienzo-check.png');
}
main();
