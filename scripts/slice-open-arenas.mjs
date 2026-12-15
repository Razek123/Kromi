// v1.0 · Arenas abiertas panorámicas 21:9 + ícono del Final Verdadero
//   raw-assets/world1-open-21x9.png → public/assets/maps/world1-floor.webp (Pradera Prisma)
//   raw-assets/world2-open-21x9.png → public/assets/maps/world2-floor.webp (Jardín de Cristal)
//   raw-assets/world3-open-21x9.png → public/assets/maps/world3-floor.webp (Fortaleza de Obsidiana)
//   raw-assets/epilogue-true-ending.png → public/assets/sprites/ui/epilogue_true.webp (320×320, fondo blanco → transparente)
// Los 3 escenarios comparten encuadre: claro caminable ≈ 17–83 % en X y 24–91 % en Y (data/biomes.js › OPEN_ARENA)
// y dos balcones al norte (≈ 32 % y 68 % en X, 17 % en Y) donde roomChoice.js ancla los portales.
// El precaché del Service Worker (sw.js) toma todo public/assets al construir.
// Uso: npm run slice-open
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';

const W = 2560;   // ancho final (≈ 2,3 × la vista lógica de 1066): nítido en AMOLED sin pasarse de memoria
await mkdir('public/assets/maps', { recursive: true });
await mkdir('public/assets/sprites/ui', { recursive: true });
for (const n of [1, 2, 3]) {
  const out = await sharp(`raw-assets/world${n}-open-21x9.png`)
    .resize({ width: W, withoutEnlargement: true, kernel: 'lanczos3' })
    .webp({ quality: 82, effort: 6 }).toFile(`public/assets/maps/world${n}-floor.webp`);
  console.log(`✓ maps/world${n}-floor.webp  ${out.width}×${out.height} · ${(out.size / 1024).toFixed(0)} KB`);
}

// Ícono del Final Verdadero: el fondo blanco conectado al borde se vuelve transparente (relleno por inundación,
// así los destellos blancos del interior se conservan), luego se recorta al contenido y se centra en un cuadrado.
{
  const { data, info } = await sharp('raw-assets/epilogue-true-ending.png').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info, N = w * h;
  const pale = (i) => { const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2]; return Math.min(r, g, b) > 232 && Math.max(r, g, b) - Math.min(r, g, b) < 18; };
  const bg = new Uint8Array(N), stack = [];
  for (let x = 0; x < w; x++) { stack.push(x, (h - 1) * w + x); }
  for (let y = 0; y < h; y++) { stack.push(y * w, y * w + w - 1); }
  while (stack.length) {
    const i = stack.pop();
    if (bg[i] || !pale(i)) continue;
    bg[i] = 1;
    const x = i % w, y = (i / w) | 0;
    if (x > 0) stack.push(i - 1); if (x < w - 1) stack.push(i + 1);
    if (y > 0) stack.push(i - w); if (y < h - 1) stack.push(i + w);
  }
  // Borde suave: los píxeles de fondo junto a la figura quedan semitransparentes
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let i = 0; i < N; i++) {
    if (bg[i]) {
      const x = i % w, y = (i / w) | 0;
      const near = (x > 0 && !bg[i - 1]) || (x < w - 1 && !bg[i + 1]) || (y > 0 && !bg[i - w]) || (y < h - 1 && !bg[i + w]);
      data[i * 4 + 3] = near ? 90 : 0;
    } else {
      const x = i % w, y = (i / w) | 0;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  const side = Math.max(x1 - x0, y1 - y0) + 24, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const left = Math.max(0, Math.round(cx - side / 2)), top = Math.max(0, Math.round(cy - side / 2));
  const S = Math.min(side, w - left, h - top);
  const out = await sharp(data, { raw: { width: w, height: h, channels: 4 } })
    .extract({ left, top, width: S, height: S })
    .resize(320, 320, { kernel: 'lanczos3' })
    .webp({ quality: 88, alphaQuality: 90, effort: 6 }).toFile('public/assets/sprites/ui/epilogue_true.webp');
  console.log(`✓ sprites/ui/epilogue_true.webp  ${out.width}×${out.height} · ${(out.size / 1024).toFixed(0)} KB (contenido ${x1 - x0}×${y1 - y0} px)`);
}
