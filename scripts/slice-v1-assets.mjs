// Assets de lanzamiento Kromi v1.0 (Fase 1 · Edición Definitiva) → WebP optimizados + hoja de verificación.
//
//   npm run slice-v1-assets
//
// Entradas (raw-assets/, no versionado; se acepta .png, .jpg, .jpeg o .webp):
//   skin-kromi-anomalia-raw.*      Kromi Anomalía · parrilla 4 × 3 = 12 cuadros sobre #FFFFFF, orden de mythic-forms:
//       f1 idle_0 · idle_1 · idle_2 · move_0 | f2 move_1 · move_2 · dash_0 · dash_1 | f3 attack · hurt · rainbow · victory
//       El halo fracturado y los cubitos glitch se conservan: el flood-fill solo borra el papel blanco que toca el
//       borde de cada celda; todo lo que tiene contorno o color (aunque esté suelto) queda dentro del cuadro.
//   launch-props-raw.*             parrilla 3 × 2 sobre blanco:
//       f1 VIP Sin Anuncios · Paquete Bienvenida · Pase de Temporada | f2 Cofre Diario · Trofeo Abismo · Insignia Retador
// Salidas:
//   public/assets/sprites/skins/skin_anomalia.webp + .json     atlas de aspecto (11 cuadros, mismo motor que mythic-forms)
//   public/assets/sprites/skins/anomalia/victory.webp           pose de victoria (pantalla de victoria y vistas previas)
//   public/assets/sprites/skins/anomalia/frame_NN.webp          las 12 poses sueltas (verificación)
//   public/assets/sprites/ui/prop_*.webp                         6 props de Tienda y Ranking (≤ 320 px)
//   raw-assets/debug-v1-check.png                                damero: 12 cuadros de Anomalía + atlas + 24 cuadros de Lienzo Cero
// Lienzo Cero (24 cuadros, 7 animaciones) lo recorta `npm run slice-lienzo` desde lienzo_cero_sheet_1/2.*; aquí solo
// se leen sus WebP ya publicados para el damero. Si falta una hoja, se avisa y el juego usa su respaldo.
import sharp from 'sharp';
import { mkdir, writeFile, access } from 'node:fs/promises';
import { RAW, OUT, load, cut, bbox, skinFromRects } from './lib/skin-atlas.mjs';

const exists = (f) => access(RAW + f).then(() => true, () => false);
const checks = [];   // { label, png, w, h } para el damero

async function toWebp(buf, w, h, box, maxSide, file, P = 6) {
  const left = Math.max(0, box.x0 - P), top = Math.max(0, box.y0 - P);
  const width = Math.min(w - 1, box.x1 + P) - left + 1, height = Math.min(h - 1, box.y1 + P) - top + 1;
  const img = sharp(buf, { raw: { width: w, height: h, channels: 4 } }).extract({ left, top, width, height })
    .resize(maxSide, maxSide, { fit: 'inside', withoutEnlargement: true, kernel: 'lanczos3' });
  const webp = await img.clone().webp({ quality: 86, alphaQuality: 92, effort: 6 }).toBuffer();
  await writeFile(file, webp);
  const m = await sharp(webp).metadata();
  return { webp, w: m.width, h: m.height };
}

// ---------- 1. Kromi Anomalía (skin secreta · 5 Sellos del Lienzo) ----------
async function skinAnomalia() {
  const file = await findRaw('skin-kromi-anomalia-raw');
  if (!file) { console.warn('  falta skin-kromi-anomalia-raw.*: se omite Kromi Anomalía (el juego usa skins/anomalia/preview.webp)'); return false; }
  const sheet = await load(file), cw = sheet.W / 4, ch = sheet.H / 3;
  const cell = (r, c) => [Math.round(c * cw), Math.round(r * ch), Math.round((c + 1) * cw), Math.round((r + 1) * ch)];
  await mkdir(OUT + 'skins/anomalia', { recursive: true });
  // 12 cuadros sueltos (fila por fila) → verificación; el último es la pose de victoria
  for (let k = 0; k < 12; k++) {
    const r = k >> 2, c = k & 3, [x0, y0, x1, y1] = cell(r, c), piece = cut(sheet, x0, y0, x1, y1), b = bbox(piece, 16);
    const name = k === 11 ? 'victory' : `frame_${String(k + 1).padStart(2, '0')}`;
    const o = await toWebp(piece.buf, piece.cw, piece.ch, b, k === 11 ? 384 : 256, OUT + `skins/anomalia/${name}.webp`);
    checks.push({ label: `anomalia ${k + 1}/12${k === 11 ? ' · victory' : ''}`, png: o.webp, w: o.w, h: o.h });
  }
  console.log('  skins/anomalia/  12 cuadros (victory.webp = cuadro 12)');
  // Atlas de 11 cuadros en el orden de STATE_OF (idle ×3 · move ×3 · dash ×2 · attack · hurt · rainbow)
  const order = [[0, 0], [0, 1], [0, 2], [0, 3], [1, 0], [1, 1], [1, 2], [1, 3], [2, 0], [2, 1], [2, 2]];
  const atlas = await skinFromRects('skin_anomalia', sheet, order.map(([r, c]) => cell(r, c)));
  checks.push({ label: 'skin_anomalia (atlas 11)', png: atlas.png, w: atlas.w, h: atlas.h });
  return true;
}

// ---------- 2. Props de Tienda y Ranking ----------
async function props() {
  const file = await findRaw('launch-props-raw');
  if (!file) { console.warn('  falta launch-props-raw.*: se omiten los props'); return; }
  const sheet = await load(file), cw = sheet.W / 3, ch = sheet.H / 2;
  const IDS = [['vip_crest', 'welcome_pack', 'season_pass'], ['daily_chest', 'abyss_trophy', 'challenger_badge']];
  await mkdir(OUT + 'ui', { recursive: true });
  for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
    const k = cut(sheet, Math.round(c * cw), Math.round(r * ch), Math.round((c + 1) * cw), Math.round((r + 1) * ch));
    const o = await toWebp(k.buf, k.cw, k.ch, bbox(k, 12), 320, OUT + `ui/prop_${IDS[r][c]}.webp`);
    checks.push({ label: `prop_${IDS[r][c]}`, png: o.webp, w: o.w, h: o.h });
    console.log(`  ui/prop_${IDS[r][c]}.webp  ${o.w}×${o.h}`);
  }
}

async function findRaw(base) {
  for (const ext of ['png', 'jpg', 'jpeg', 'webp']) if (await exists(`${base}.${ext}`)) return `${base}.${ext}`;
  return null;
}

// ---------- 3. Lienzo Cero · los 24 cuadros publicados (solo verificación) ----------
const LIENZO_ANIMS = [['idle', 4], ['sweep', 4], ['guard', 3], ['stun', 2], ['phase_shift', 4], ['erase', 3], ['vortex', 4]];
async function lienzoCheck() {
  let n = 0;
  for (const [anim, k] of LIENZO_ANIMS) for (let i = 1; i <= k; i++) {
    const f = OUT + `bosses/lienzo_cero/${anim}_${String(i).padStart(2, '0')}.webp`;
    try {
      const buf = await sharp(f).resize(180, 180, { fit: 'inside' }).png().toBuffer(), m = await sharp(buf).metadata();
      checks.push({ label: `lienzo ${++n}/24 ${anim}_${i}`, png: buf, w: m.width, h: m.height });
    } catch { console.warn(`  falta ${f} (npm run slice-lienzo)`); }
  }
  console.log(`  bosses/lienzo_cero/  ${n}/24 cuadros verificados`);
}

console.log('Kromi v1.0 · recortes');
const anomalia = await skinAnomalia();
if (!process.argv.includes('--no-props')) await props();
await lienzoCheck();
if (!anomalia) console.warn('  AVISO: el damero no trae los 12 cuadros de Anomalía hasta que exista raw-assets/skin-kromi-anomalia-raw.*');

// ---------- Damero de verificación ----------
const pngs = await Promise.all(checks.map(async (c) => ({ ...c, png: await sharp(c.png).png().toBuffer() })));
const ROWW = Math.max(1800, ...pngs.map((c) => c.w + 40)), GAPX = 24, LBL = 26;
let x = 20, y = 20, rowH = 0;
const place = [];
for (const c of pngs) {
  if (x + c.w > ROWW - 20) { x = 20; y += rowH + LBL + 24; rowH = 0; }
  place.push({ c, left: x, top: y }); x += c.w + GAPX; rowH = Math.max(rowH, c.h);
}
const DW = ROWW, DH = y + rowH + LBL + 30, chk = Buffer.alloc(DW * DH * 4);
for (let yy = 0; yy < DH; yy++) for (let xx = 0; xx < DW; xx++) { const v = ((xx >> 4) + (yy >> 4)) % 2 ? 196 : 240, i = (yy * DW + xx) * 4; chk[i] = v; chk[i + 1] = v; chk[i + 2] = v + 8; chk[i + 3] = 255; }
const labels = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${DW}" height="${DH}">${place.map((p) => `<text x="${p.left}" y="${p.top + p.c.h + 20}" font-family="sans-serif" font-size="16" font-weight="700" fill="#232136">${p.c.label}</text>`).join('')}</svg>`);
await sharp(chk, { raw: { width: DW, height: DH, channels: 4 } }).composite([...place.map((p) => ({ input: p.c.png, left: p.left, top: p.top })), { input: labels }]).png().toFile(RAW + 'debug-v1-check.png');
console.log('verificación: raw-assets/debug-v1-check.png');
