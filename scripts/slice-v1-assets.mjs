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
//   miniboss-espectro-espejismo-raw.*  Mini-Jefe Espectro Espejismo · parrilla 4 × 3 (ver espectroEspejismo())
//   public/assets/sprites/enemies/espectro_espejismo/*.webp       12 cuadros 256 × 256 (pivote abajo-centro)
//   raw-assets/debug-v1-check.png                                damero: Anomalía + 12 cuadros del Espectro + 24 de Lienzo Cero
// Lienzo Cero (24 cuadros, 7 animaciones) lo recorta `npm run slice-lienzo` desde lienzo_cero_sheet_1/2.*; aquí solo
// se leen sus WebP ya publicados para el damero. Si falta una hoja, se avisa y el juego usa su respaldo.
import sharp from 'sharp';
import { mkdir, writeFile, access } from 'node:fs/promises';
import { RAW, OUT, load, cut, bbox, body, skinFromRects } from './lib/skin-atlas.mjs';
import { uiCut } from './lib/ui-cut.mjs';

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

// ---------- 4. Mini-Jefe «Espectro Espejismo» (Fase 2) ----------
// miniboss-espectro-espejismo-raw.*: parrilla 4 × 3 sobre #FFFFFF, en este orden (fila por fila):
//   idle_01 · idle_02 · vanish_01 · vanish_02 | appear_01 · slash_01 · slash_02 · mirage_01 | burst_01 · burst_02 · hurt_01 · defeat_01
// Flood-fill exterior por celda (el contorno #232136 hace de muro): los fragmentos de espejo sueltos tienen
// contorno y color, así que se quedan; la sombra gris del piso se borra (el juego dibuja la suya).
// Salida: cuadros de 256 × 256 con escala COMÚN y pivote abajo-centro (pies en y = 246), como Lienzo Cero.
const ESPECTRO = ['idle_01', 'idle_02', 'vanish_01', 'vanish_02', 'appear_01', 'slash_01', 'slash_02', 'mirage_01', 'burst_01', 'burst_02', 'hurt_01', 'defeat_01'];
async function espectroEspejismo() {
  const file = await findRaw('miniboss-espectro-espejismo-raw');
  if (!file) { console.warn('  falta miniboss-espectro-espejismo-raw.*: el Espectro usa su dibujo de respaldo'); return; }
  const sheet = await load(file), cw = sheet.W / 4, ch = sheet.H / 3, FR = 256, FOOT = 246;
  const cells = ESPECTRO.map((name, k) => {
    const r = Math.floor(k / 4), c = k % 4;
    const piece = cut(sheet, Math.round(c * cw), Math.round(r * ch), Math.round((c + 1) * cw), Math.round((r + 1) * ch));
    return { name, piece, box: bbox(piece, 20), core: body(piece) };
  });
  // Escala común: el cuadro más alto (con sus efectos) cabe en 240 px de alto y el más ancho en 252
  const S = Math.min(...cells.map(({ box }) => Math.min(240 / (box.y1 - box.y0 + 1), 252 / (box.x1 - box.x0 + 1))));
  await mkdir(OUT + 'enemies/espectro_espejismo', { recursive: true });
  for (const { name, piece, box, core } of cells) {
    const w = box.x1 - box.x0 + 1, h = box.y1 - box.y0 + 1, tw = Math.max(1, Math.round(w * S)), th = Math.max(1, Math.round(h * S));
    const img = await sharp(piece.buf, { raw: { width: piece.cw, height: piece.ch, channels: 4 } })
      .extract({ left: box.x0, top: box.y0, width: w, height: h }).resize(tw, th, { kernel: 'lanczos3' }).png().toBuffer();
    // pivote: centro del cuerpo y su base (si los efectos bajan más, se respetan dentro del cuadro)
    const cx = ((core.x0 + core.x1) / 2 - box.x0) * S, by = Math.max(core.y1, box.y1) - box.y0;
    const left = Math.round(Math.max(0, Math.min(FR - tw, FR / 2 - cx))), top = Math.round(Math.max(0, Math.min(FR - th, FOOT - by * S)));
    const webp = await sharp({ create: { width: FR, height: FR, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([{ input: img, left, top }]).webp({ quality: 86, alphaQuality: 92, effort: 6 }).toBuffer();
    await writeFile(OUT + `enemies/espectro_espejismo/${name}.webp`, webp);
    checks.push({ label: `espectro ${ESPECTRO.indexOf(name) + 1}/12 ${name}`, png: webp, w: FR, h: FR });
  }
  console.log(`  enemies/espectro_espejismo/  12 cuadros · escala ${S.toFixed(3)} · pivote (128, ${FOOT})`);
}

// ---------- 5. Props de Logros y Estación del Abismo (Fase 2.5) ----------
// ach-props-raw.*      parrilla 3 × 2: f1 campaña · jefe · alquimia | f2 parry · abismo · mítico
// station-props-raw.*  parrilla 4 × 2: f1 poción · ranura · mejora de carta · carta épica | f2 piedra de paso · cofre · portal · eco
// Flood-fill exterior por celda (el blanco interior y los brillos con color se conservan) → public/assets/sprites/ui/*.webp
const GRID_PROPS = [
  ['ach-props-raw', 3, 2, [['ach_campaign', 'ach_boss', 'ach_alchemy'], ['ach_parry', 'ach_abyss', 'ach_mythic']]],
  ['station-props-raw', 4, 2, [['prop_heal_potion', 'prop_card_slot', 'prop_upgrade_card', 'prop_epic_card'], ['prop_waystone', 'prop_extract_chest', 'prop_descend_portal', 'prop_abyss_echo']]],
  // Fase 2.6 · Abismo Infinito (Preparación): Pactos de Riesgo, Nueva Incursión y mejoras del Altar
  ['abyss-hub-props-raw', 4, 2, [['pact_speed', 'pact_boss', 'pact_blood', 'prop_new_run'], ['altar_pouch', 'altar_luck', 'altar_merchant', 'altar_reaction']]],
];
const HARD = new Set(['prop_waystone']);
async function gridProps() {
  await mkdir(OUT + 'ui', { recursive: true });
  for (const [base, C, R, IDS] of GRID_PROPS) {
    const file = await findRaw(base);
    if (!file) { console.warn(`  falta ${base}.*: se omiten sus props (el juego usa íconos SVG)`); continue; }
    const sheet = await load(file), cw = sheet.W / C, ch = sheet.H / R;
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      // sin halo (Fase 2.6); la linterna pierde además su neblina exterior (nítida sobre fondo oscuro)
      const k = uiCut(sheet, Math.round(c * cw), Math.round(r * ch), Math.round((c + 1) * cw), Math.round((r + 1) * ch), { hard: HARD.has(IDS[r][c]) });
      const o = await toWebp(k.buf, k.cw, k.ch, bbox(k, 20), 256, OUT + `ui/${IDS[r][c]}.webp`);
      checks.push({ label: IDS[r][c], png: o.webp, w: o.w, h: o.h });
      console.log(`  ui/${IDS[r][c]}.webp  ${o.w}×${o.h}`);
    }
  }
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
await espectroEspejismo();
await gridProps();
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
// Fondo sólido oscuro #1b182c (Fase 2.6): cualquier halo blanco salta a la vista
for (let i = 0; i < DW * DH * 4; i += 4) { chk[i] = 0x1b; chk[i + 1] = 0x18; chk[i + 2] = 0x2c; chk[i + 3] = 255; }
const labels = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${DW}" height="${DH}">${place.map((p) => `<text x="${p.left}" y="${p.top + p.c.h + 20}" font-family="sans-serif" font-size="16" font-weight="700" fill="#CFC6F2">${p.c.label}</text>`).join('')}</svg>`);
await sharp(chk, { raw: { width: DW, height: DH, channels: 4 } }).composite([...place.map((p) => ({ input: p.c.png, left: p.left, top: p.top })), { input: labels }]).png().toFile(RAW + 'debug-v1-check.png');
console.log('verificación: raw-assets/debug-v1-check.png');
