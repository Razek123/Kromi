// Pedestales ilustrados de los altares (Forja · Tesoro · Alquimia · Pacto de Riesgo · Abismo) → 6 sprites WebP.
//
//   npm run slice-pedestals
//
// Entrada: raw-assets/shrine-pedestals-raw.png (parrilla 3 columnas × 2 filas sobre fondo blanco)
//   fila 1  pedestal_speed (velocidad · recarga · engranaje alado) · pedestal_shield (escudo · defensa · tiempo)
//           · pedestal_rainbow (carga arcoíris · alquimia)
//   fila 2  pedestal_power (daño · poder · forja) · pedestal_risk (pacto de tinta · riesgo-recompensa)
//           · pedestal_essence (esencia · tesoro · bendición)
// Salidas:
//   public/assets/sprites/props/pedestal_<id>.webp   (alto máx. 300 px, base del pedestal = borde inferior)
//   raw-assets/debug-pedestals-check.png             (tablero de ajedrez para validar el recorte limpio)
//
// Algoritmo (por celda):
//  1. Fondo = flood-fill desde los bordes de la celda por píxeles claros (distancia al blanco < BG_D): el contorno
//     oscuro #232136 hace de muro, así los brillos blancos internos nunca se perforan.
//  2. Limpieza de bordes: los píxeles inundados pegados al dibujo se "desblanquean" (alfa = distancia al blanco y
//     color sin el blanco mezclado) → sin halo blanco; el resto del fondo y las sombras grises sueltas se borran.
//  3. Recorte al contenido (trim) + margen, escala a MAX_H y WebP con alfa.
import sharp from 'sharp';
import { mkdir, access } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = process.env.PEDESTALS_SRC || join(ROOT, 'raw-assets', 'shrine-pedestals-raw.png');
const OUT = process.env.PEDESTALS_OUT || join(ROOT, 'public', 'assets', 'sprites', 'props');
const DEBUG = process.env.PEDESTALS_DEBUG || join(ROOT, 'raw-assets', 'debug-pedestals-check.png');
const IDS = [['speed', 'shield', 'rainbow'], ['power', 'risk', 'essence']];
const COLS = 3, ROWS = 2, BG_D = 70, EDGE = 3, MAX_H = 300, PAD = 4;

try { await access(SRC); } catch {
  console.error(`Falta ${SRC}\nCopia ahí la hoja de pedestales (3 columnas × 2 filas, fondo blanco) y vuelve a correr el script.`);
  process.exit(1);
}
await mkdir(OUT, { recursive: true });
const meta = await sharp(SRC).metadata();
const cw = Math.floor(meta.width / COLS), ch = Math.floor(meta.height / ROWS);
const tiles = [];

for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
  const id = IDS[r][c];
  const { data: px, info } = await sharp(SRC).extract({ left: c * cw, top: r * ch, width: cw, height: ch }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, N = W * H;
  const dist = (i) => 255 - Math.min(px[i * 3], px[i * 3 + 1], px[i * 3 + 2]);
  const nb4 = (i, fn) => { const x = i % W; if (x > 0) fn(i - 1); if (x < W - 1) fn(i + 1); if (i >= W) fn(i - W); if (i < N - W) fn(i + W); };
  // 1. Fondo exterior
  const bg = new Uint8Array(N), q = new Int32Array(N);
  let qh = 0, qt = 0;
  const seed = (i) => { if (!bg[i] && dist(i) < BG_D) { bg[i] = 1; q[qt++] = i; } };
  for (let x = 0; x < W; x++) { seed(x); seed((H - 1) * W + x); }
  for (let y = 0; y < H; y++) { seed(y * W); seed(y * W + W - 1); }
  while (qh < qt) nb4(q[qh++], seed);
  // Distancia (pasos) de cada píxel de fondo al dibujo, hasta EDGE
  const near = new Uint8Array(N).fill(255);
  qh = qt = 0;
  for (let i = 0; i < N; i++) if (!bg[i]) { near[i] = 0; q[qt++] = i; }
  while (qh < qt) { const i = q[qh++]; if (near[i] >= EDGE) continue; nb4(i, (j) => { if (near[j] > near[i] + 1) { near[j] = near[i] + 1; q[qt++] = j; } }); }
  // 2. RGBA con borde desblanqueado
  const out = Buffer.alloc(N * 4);
  for (let i = 0; i < N; i++) {
    let R = px[i * 3], G = px[i * 3 + 1], B = px[i * 3 + 2], A = 255;
    if (bg[i]) {
      if (near[i] > EDGE) { A = 0; } else {
        A = Math.min(255, Math.round(dist(i) * 255 / BG_D));
        if (A > 0) { const a = A / 255; R = Math.round((R - 255 * (1 - a)) / a); G = Math.round((G - 255 * (1 - a)) / a); B = Math.round((B - 255 * (1 - a)) / a); }
      }
    }
    out[i * 4] = Math.max(0, Math.min(255, R)); out[i * 4 + 1] = Math.max(0, Math.min(255, G)); out[i * 4 + 2] = Math.max(0, Math.min(255, B)); out[i * 4 + 3] = A;
  }
  // 3. Caja del contenido (alfa > 24) y salida
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (out[(y * W + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) { console.warn(`  ${id}: celda vacía`); continue; }
  x0 = Math.max(0, x0 - PAD); y0 = Math.max(0, y0 - PAD); x1 = Math.min(W - 1, x1 + PAD); y1 = Math.min(H - 1, y1 + PAD);
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, k = Math.min(1, MAX_H / bh);
  const img = sharp(out, { raw: { width: W, height: H, channels: 4 } }).extract({ left: x0, top: y0, width: bw, height: bh }).resize(Math.round(bw * k), Math.round(bh * k), { kernel: 'lanczos3' });
  const file = join(OUT, `pedestal_${id}.webp`);
  await img.clone().webp({ quality: 88, alphaQuality: 95, effort: 6 }).toFile(file);
  tiles.push({ id, buf: await img.clone().png().toBuffer(), w: Math.round(bw * k), h: Math.round(bh * k) });
  console.log(`  pedestal_${id}.webp  ${Math.round(bw * k)}×${Math.round(bh * k)}`);
}

// Hoja de verificación: tablero de ajedrez detrás de cada sprite
const cellW = 340, cellH = MAX_H + 50, DW = cellW * COLS, DH = cellH * ROWS;
const sq = 16, board = Buffer.alloc(DW * DH * 4);
for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) { const v = ((x / sq | 0) + (y / sq | 0)) % 2 ? 205 : 245, i = (y * DW + x) * 4; board[i] = board[i + 1] = board[i + 2] = v; board[i + 3] = 255; }
const comps = tiles.map((t, n) => ({ input: t.buf, left: (n % COLS) * cellW + Math.round((cellW - t.w) / 2), top: Math.floor(n / COLS) * cellH + 10 + (MAX_H - t.h) }));
const labels = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${DW}" height="${DH}">${tiles.map((t, n) => `<text x="${(n % COLS) * cellW + cellW / 2}" y="${Math.floor(n / COLS) * cellH + cellH - 12}" font-family="sans-serif" font-size="20" font-weight="700" text-anchor="middle" fill="#232136">pedestal_${t.id}</text>`).join('')}</svg>`);
await sharp(board, { raw: { width: DW, height: DH, channels: 4 } }).composite([...comps, { input: labels }]).png().toFile(DEBUG);
console.log(`  verificación → ${DEBUG}`);
