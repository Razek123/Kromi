// Sprites reales de los 4 Drops de Jefes (Beta):
//   npm run slice-drops
// Entrada (raw-assets/, no versionado): boss-drops-raw.(png|jpg|jpeg|webp) — cuadrícula 2 × 2 sobre fondo blanco
//   [1,1] Gota de Tinta Pura · [1,2] Fragmento de Prisma · [2,1] Esquirla de Obsidiana · [2,2] Sello del Lienzo
// Salida: public/assets/sprites/ui/drop_ink.webp · drop_prism.webp · drop_obsidian.webp · drop_canvas_seal.webp
//   (cuadradas, 192 px, arte centrado con margen) + raw-assets/debug-drops-check.png (damero oscuro)
// Fondo: flood-fill desde los bordes de CADA celda por píxeles de «papel» (muy claros y poco saturados).
// El contorno #232136 y los colores del arte hacen de muro: el brillo blanco interno nunca se toca.
// Los halos pastel (rayos del prisma) se vuelven semitransparentes según su saturación en vez de cortarse en seco.
import sharp from 'sharp';
import { mkdir, readdir } from 'node:fs/promises';

const RAW = 'raw-assets/', OUT = 'public/assets/sprites/ui/', SIZE = 192, PAD = 8;
const CELLS = [['drop_ink', 0, 0], ['drop_prism', 1, 0], ['drop_obsidian', 0, 1], ['drop_canvas_seal', 1, 1]];

const names = await readdir(RAW).catch(() => []);
const hit = names.find((n) => /^boss-drops-raw\.(png|jpe?g|webp)$/i.test(n));
if (!hit) { console.error(`Falta ${RAW}boss-drops-raw.(png|jpg|webp)`); process.exit(1); }
const { data: src, info } = await sharp(RAW + hit).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height, CW = Math.floor(W / 2), CH = Math.floor(H / 2);
await mkdir(OUT, { recursive: true });

const sat = (r, g, b) => Math.max(r, g, b) - Math.min(r, g, b);
const debug = [];
for (const [name, cx, cy] of CELLS) {
  const ox = cx * CW, oy = cy * CH;
  const px = Buffer.alloc(CW * CH * 4);
  for (let y = 0; y < CH; y++) src.copy(px, y * CW * 4, ((oy + y) * W + ox) * 4, ((oy + y) * W + ox + CW) * 4);
  const lum = (k) => Math.min(px[k], px[k + 1], px[k + 2]);
  const paper = (k) => lum(k) > 226 && sat(px[k], px[k + 1], px[k + 2]) < 40;
  const bg = new Uint8Array(CW * CH), st = [];
  const seed = (x, y) => { const k = y * CW + x; if (!bg[k] && paper(k * 4)) { bg[k] = 1; st.push(k); } };
  for (let x = 0; x < CW; x++) { seed(x, 0); seed(x, CH - 1); }
  for (let y = 0; y < CH; y++) { seed(0, y); seed(CW - 1, y); }
  while (st.length) {
    const k = st.pop(), x = k % CW, y = (k / CW) | 0;
    if (x > 0) seed(x - 1, y); if (x < CW - 1) seed(x + 1, y);
    if (y > 0) seed(x, y - 1); if (y < CH - 1) seed(x, y + 1);
  }
  // Halo: píxeles claros fuera del arte pero no «papel» puro (rayos pastel, sombras suaves) → alfa por contraste
  let x0 = CW, y0 = CH, x1 = -1, y1 = -1;
  for (let k = 0; k < CW * CH; k++) {
    const i = k * 4, x = k % CW, y = (k / CW) | 0;
    if (bg[k]) { px[i + 3] = 0; continue; }
    const near = (x > 0 && bg[k - 1]) || (x < CW - 1 && bg[k + 1]) || (y > 0 && bg[k - CW]) || (y < CH - 1 && bg[k + CW]);
    const l = lum(i), s = sat(px[i], px[i + 1], px[i + 2]);
    if (l > 200 && near) px[i + 3] = Math.min(255, Math.round(255 * Math.max((255 - l) / 55, s / 120)));
    if (px[i + 3] < 24) { px[i + 3] = 0; continue; }
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  const w = x1 - x0 + 1, h = y1 - y0 + 1, side = Math.max(w, h);
  const art = await sharp(px, { raw: { width: CW, height: CH, channels: 4 } })
    .extract({ left: x0, top: y0, width: w, height: h })
    .resize(SIZE - PAD * 2, SIZE - PAD * 2, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png().toBuffer();
  const out = await sharp({ create: { width: SIZE, height: SIZE, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: art, left: PAD, top: PAD }]).webp({ quality: 90, alphaQuality: 95 }).toBuffer();
  await sharp(out).toFile(OUT + name + '.webp');
  debug.push(out);
  console.log(`OK ${OUT}${name}.webp  (arte ${w}×${h} de la celda ${CW}×${CH}, lado ${side})`);
}
// Damero oscuro para revisar bordes
const tile = SIZE + 16;
const board = await sharp({ create: { width: tile * 4, height: tile, channels: 4, background: '#2B2740' } })
  .composite(debug.map((b, i) => ({ input: b, left: i * tile + 8, top: 8 }))).png().toBuffer();
await sharp(board).toFile(RAW + 'debug-drops-check.png');
