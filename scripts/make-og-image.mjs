// Imagen para compartir (Open Graph / WhatsApp / redes): 1200×630 con arte real del juego.
//   node scripts/make-og-image.mjs  → public/assets/og-kromi.jpg
import sharp from 'sharp';
const A = new URL('../public/assets/', import.meta.url).pathname;
const W = 1200, H = 630;
const bg = await sharp(A + 'maps/world1-floor.webp').resize(W, H, { fit: 'cover', position: 'centre' }).modulate({ brightness: 0.8 }).toBuffer();
// Velo oscuro a la izquierda (legibilidad del logo) que se aclara hacia la derecha
const veil = Buffer.from(`<svg width="${W}" height="${H}"><defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#141224" stop-opacity=".92"/><stop offset=".55" stop-color="#141224" stop-opacity=".55"/><stop offset="1" stop-color="#141224" stop-opacity=".1"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`);
const logo = await sharp(A + 'logo-cartoon.webp').resize(470, null).toBuffer();
const kromi = await sharp(A + 'sprites/kromi-idle.webp').resize(420, null).toBuffer();
const studio = await sharp(A + 'sprites/logo-arkaden-games.webp').resize(150, null).toBuffer();
await sharp(bg).composite([
  { input: veil },
  { input: logo, left: 60, top: 70 },
  { input: studio, left: 70, top: 470 },
  { input: kromi, left: 720, top: 210 },
]).jpeg({ quality: 84, mozjpeg: true }).toFile(A + 'og-kromi.jpg');
console.log('✓ public/assets/og-kromi.jpg');
