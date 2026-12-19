// Arte de la carta Ultra Rara «Espectro Total» (Parche de Balance):
//   npm run slice-espectro
// Entrada (raw-assets/, no versionado):  card-espectro-total-raw.(png|jpg|jpeg|webp) — ilustración sobre fondo blanco
// Salida:                                public/assets/sprites/ui/card_espectro_total.webp (≤ 384 px, recortada al arte)
// Fondo: flood-fill desde los bordes por píxeles de «papel» (claros y poco saturados). El contorno oscuro #232136
// hace de muro, así los brillos blancos de DENTRO del arte nunca se borran. Borde: defringe suave de 1 px.
// assets.js › CARD_IMG.espectro_total ya apunta a este archivo; mientras no exista, la carta usa el ícono SVG.
import sharp from 'sharp';
import { mkdir, readdir } from 'node:fs/promises';

const RAW = 'raw-assets/', OUT = 'public/assets/sprites/ui/', NAME = 'card_espectro_total.webp', MAX = 384;

const names = await readdir(RAW).catch(() => []);
const hit = names.find((n) => /^card-espectro-total-raw\.(png|jpe?g|webp)$/i.test(n));
if (!hit) {
  console.error(`Falta ${RAW}card-espectro-total-raw.(png|jpg|webp): copia ahí el arte y vuelve a correr npm run slice-espectro.`);
  process.exit(1);
}
const { data: px, info } = await sharp(RAW + hit).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height;
const paper = (i) => {
  const r = px[i], g = px[i + 1], b = px[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  return mn > 218 && mx - mn < 26;   // claro y casi gris (el blanco del fondo, no el arte de color)
};
// Flood-fill 4-vecinos desde todo el borde
const bg = new Uint8Array(W * H), stack = [];
const seed = (x, y) => { const k = y * W + x; if (!bg[k] && paper(k * 4)) { bg[k] = 1; stack.push(k); } };
for (let x = 0; x < W; x++) { seed(x, 0); seed(x, H - 1); }
for (let y = 0; y < H; y++) { seed(0, y); seed(W - 1, y); }
while (stack.length) {
  const k = stack.pop(), x = k % W, y = (k / W) | 0;
  if (x > 0) seed(x - 1, y); if (x < W - 1) seed(x + 1, y);
  if (y > 0) seed(x, y - 1); if (y < H - 1) seed(x, y + 1);
}
let x0 = W, y0 = H, x1 = -1, y1 = -1;
for (let k = 0; k < W * H; k++) {
  const x = k % W, y = (k / W) | 0;
  if (bg[k]) { px[k * 4 + 3] = 0; continue; }
  // Defringe: un píxel de arte pegado al fondo queda semitransparente (borde limpio sobre el HUD)
  const edge = (x > 0 && bg[k - 1]) || (x < W - 1 && bg[k + 1]) || (y > 0 && bg[k - W]) || (y < H - 1 && bg[k + W]);
  if (edge && paper(k * 4)) px[k * 4 + 3] = 110;
  if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
}
if (x1 < 0) { console.error('El fondo cubrió todo: ¿la imagen tiene contorno oscuro?'); process.exit(1); }
await mkdir(OUT, { recursive: true });
await sharp(px, { raw: { width: W, height: H, channels: 4 } })
  .extract({ left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 })
  .resize(MAX, MAX, { fit: 'inside', withoutEnlargement: true })
  .webp({ quality: 88, alphaQuality: 95 })
  .toFile(OUT + NAME);
console.log(`OK ${OUT + NAME} (${x1 - x0 + 1}×${y1 - y0 + 1} recortado de ${W}×${H})`);
