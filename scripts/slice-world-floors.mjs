// v1.0 · Arenas ilustradas de los 3 Mundos (mismo encuadre 16:9 y mismos muros perimetrales):
//   raw-assets/world1-floor-raw.png → public/assets/maps/world1-floor.webp (Pradera Prisma)
//   raw-assets/world2-floor-raw.png → public/assets/maps/world2-floor.webp (Jardín de Cristal)
//   (world3-floor.webp lo genera slice-isaac-assets.mjs con el mismo formato: ≤ 1920 px, WebP q80)
// El precaché del Service Worker (sw.js) los incluye solo al construir: toma todo public/assets.
// Uso: npm run slice-floors
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';

await mkdir('public/assets/maps', { recursive: true });
for (const n of [1, 2]) {
  const out = await sharp(`raw-assets/world${n}-floor-raw.png`)
    .resize({ width: 1920, withoutEnlargement: true, kernel: 'lanczos3' })
    .webp({ quality: 80, effort: 6 }).toFile(`public/assets/maps/world${n}-floor.webp`);
  console.log(`✓ maps/world${n}-floor.webp  ${out.width}×${out.height} · ${(out.size / 1024).toFixed(0)} KB`);
}
