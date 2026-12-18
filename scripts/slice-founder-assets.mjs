// Recompensas de Fundador (Beta Final):
//   npm run slice-founder
// Entradas (raw-assets/, no versionado; fondo blanco, una sola fila de 11 cuadros):
//   kromi_proto_sheet.png     Kromi Prototipo (boceto a lápiz)
//   kromi_prisma01_sheet.png  Kromi Prisma 01 (corona)
//     cuadros: 0–2 idle · 3–5 move · 6–7 dash · 8 attack · 9 hurt · 10 rainbow (como los demás aspectos)
//   founder_rewards_raw.png   cofre (izquierda) + insignia (derecha)
// Salidas:
//   public/assets/sprites/skins/skin_proto.webp + .json · skins/skin_prisma01.webp + .json (formato de atlas de aspectos)
//   public/assets/sprites/ui/founder_chest.webp · ui/founder_badge.webp
//   raw-assets/debug-founder-check.png (damero)
// Fondo: flood-fill desde los bordes por píxeles claros; el contorno oscuro hace de muro. Lo alcanzado
// con color (destellos, brillo dorado) queda como luz semitransparente; lo gris (sombra a lápiz, líneas
// de velocidad) se borra: el juego dibuja su propia sombra.
import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';
import { RAW, OUT, load, cut, bbox, skin } from './lib/skin-atlas.mjs';

const SKINS = [['skin_proto', 'kromi_proto_sheet.png'], ['skin_prisma01', 'kromi_prisma01_sheet.png']];

async function rewards() {
  const sheet = await load('founder_rewards_raw.png'), half = sheet.W >> 1, out = [];
  for (const [name, x0, x1] of [['founder_chest', 0, half], ['founder_badge', half, sheet.W]]) {
    const c = cut(sheet, x0, 0, x1, sheet.H), b = bbox(c, 12), P = 6;
    const left = Math.max(0, b.x0 - P), top = Math.max(0, b.y0 - P);
    const webp = await sharp(c.buf, { raw: { width: c.cw, height: c.ch, channels: 4 } })
      .extract({ left, top, width: Math.min(c.cw - 1, b.x1 + P) - left + 1, height: Math.min(c.ch - 1, b.y1 + P) - top + 1 })
      .resize(320, 320, { fit: 'inside', withoutEnlargement: true, kernel: 'lanczos3' })
      .webp({ quality: 86, alphaQuality: 90, effort: 6 }).toBuffer();
    await writeFile(OUT + `ui/${name}.webp`, webp);
    const m = await sharp(webp).metadata();
    console.log(`  ${name.padEnd(14)} ${m.width}×${m.height} · ${(webp.length / 1024).toFixed(1)} KB`);
    out.push({ webp, w: m.width, h: m.height });
  }
  return out;
}

await mkdir(OUT + 'skins', { recursive: true });
await mkdir(OUT + 'ui', { recursive: true });
const sk = [];
for (const [name, file] of SKINS) sk.push(await skin(name, file));
const rw = await rewards();
// Damero de verificación
const DW = Math.max(...sk.map((s) => s.w), 700) + 20, DH = sk.reduce((a, s) => a + s.h + 10, 10) + 340, chk = Buffer.alloc(DW * DH * 4);
for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) { const v = ((x >> 4) + (y >> 4)) % 2 ? 196 : 240, i = (y * DW + x) * 4; chk[i] = v; chk[i + 1] = v; chk[i + 2] = v + 8; chk[i + 3] = 255; }
let yy = 10;
const comp = sk.map((s) => { const c = { input: s.png, left: 10, top: yy }; yy += s.h + 10; return c; });
let xx = 10;
for (const r of rw) { comp.push({ input: r.webp, left: xx, top: yy }); xx += r.w + 20; }
await sharp(chk, { raw: { width: DW, height: DH, channels: 4 } }).composite(comp).png().toFile(RAW + 'debug-founder-check.png');
console.log('verificación: raw-assets/debug-founder-check.png');
