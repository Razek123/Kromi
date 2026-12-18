// Assets de lanzamiento Kromi v1.0 → WebP optimizados + hoja de verificación.
//
//   npm run slice-v1-assets
//
// Entradas (raw-assets/, no versionado; se acepta .png, .jpg, .jpeg o .webp):
//   skin-kromi-lienzo-cero-raw.*   Kromi Lienzo Cero · parrilla 4 × 3 sobre blanco, orden de mythic-forms:
//       f1 idle_0 · idle_1 · idle_2 · move_0 | f2 move_1 · move_2 · dash_0 · dash_1 | f3 attack · hurt · rainbow · victory
//   launch-props-raw.*             parrilla 3 × 2 sobre blanco:
//       f1 VIP Sin Anuncios · Paquete Bienvenida · Pase de Temporada | f2 Cofre Diario · Trofeo Abismo · Insignia Retador
//   lienzo_cero_sprites.*          jefe Lienzo Cero: 5 secciones enmarcadas / 18 cuadros sobre azul pizarra
//                                    (idle 4 · beam 3 · phase 3 · erase 4 · vortex 4)
//   lienzo_cero_concept.*          (opcional) arte de Fase 1 / Fase 2 → retrato; si falta, se usa phase_2
// Salidas:
//   public/assets/sprites/skins/skin_lienzo_cero.webp + .json   atlas de aspecto (11 cuadros, mismo motor que mythic-forms)
//   public/assets/sprites/skins/lienzo_cero/*.webp              las 12 poses sueltas (victory = victoria y vista previa)
//   public/assets/sprites/ui/prop_*.webp                         6 props de Tienda y Ranking (≤ 320 px)
//   public/assets/sprites/bosses/lienzo_cero/*.webp              18 cuadros (pivote abajo-centro) + lienzo_portrait.webp
//   raw-assets/debug-v1-check.png                                damero con todo lo recortado
// Si falta una hoja, se avisa y el juego usa su dibujo de respaldo en Canvas.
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

// ---------- 1. Kromi Lienzo Cero (skin) ----------
async function skinLienzo() {
  const file = await findRaw('skin-kromi-lienzo-cero-raw');
  if (!file) { console.warn('  falta skin-kromi-lienzo-cero-raw.*: se omite la skin'); return; }
  const sheet = await load(file), cw = sheet.W / 4, ch = sheet.H / 3;
  const cell = (r, c) => [Math.round(c * cw), Math.round(r * ch), Math.round((c + 1) * cw), Math.round((r + 1) * ch)];
  // Mismo orden que mythic-forms: f1 idle_0..2 · move_0 | f2 move_1..2 · dash_0..1 | f3 attack · hurt · rainbow · victory
  const order = [[0, 0], [0, 1], [0, 2], [0, 3], [1, 0], [1, 1], [1, 2], [1, 3], [2, 0], [2, 1], [2, 2]];
  const atlas = await skinFromRects('skin_lienzo_cero', sheet, order.map(([r, c]) => cell(r, c)));
  checks.push({ label: 'skin_lienzo_cero (atlas 11)', png: atlas.png, w: atlas.w, h: atlas.h });
  await mkdir(OUT + 'skins/lienzo_cero', { recursive: true });
  const NAMES = [['idle_0', 0, 0], ['idle_1', 0, 1], ['idle_2', 0, 2], ['move_0', 0, 3], ['move_1', 1, 0], ['move_2', 1, 1],
    ['dash_0', 1, 2], ['dash_1', 1, 3], ['attack', 2, 0], ['hurt', 2, 1], ['rainbow', 2, 2], ['victory', 2, 3]];
  for (const [name, r, c] of NAMES) {
    const [x0, y0, x1, y1] = cell(r, c), k = cut(sheet, x0, y0, x1, y1), b = bbox(k, 16);
    const o = await toWebp(k.buf, k.cw, k.ch, b, 256, OUT + `skins/lienzo_cero/${name}.webp`);
    checks.push({ label: `lienzo_cero/${name}`, png: o.webp, w: o.w, h: o.h });
    console.log(`  skins/lienzo_cero/${name}.webp  ${o.w}×${o.h}`);
  }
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

// ---------- 3. Jefe Lienzo Cero ----------
// Hoja 2688×1512 con 5 secciones enmarcadas (título y encabezados fuera de los marcos). Cajas interiores medidas
// sobre las líneas de los marcos (se escalan si la hoja llega a otro tamaño). Fondo azul pizarra con degradado
// vertical → por fila se toma el color del borde de la caja y se inunda desde el borde lo que se le parece; el
// contorno #232136 casi no se distingue del fondo, así que después se repone un aro de 2 px alrededor de la
// figura (queda como trazo oscuro). Cada caja se parte en sus cuadros por los huecos de columnas vacías.
const SHEET_W = 2688, SHEET_H = 1512;
const BOSS_BOXES = [
  ['idle', 4, [[73, 236, 1330, 569]]],
  ['beam', 3, [[1357, 236, 2612, 569]]],
  ['phase', 3, [[73, 666, 1330, 1035]]],
  ['erase', 4, [[1357, 666, 2612, 1035]]],
  ['vortex', 4, [[73, 1131, 686, 1438], [717, 1131, 1330, 1438], [1357, 1131, 1972, 1438], [1999, 1131, 2612, 1438]]],
];
async function findRaw(base) {
  for (const ext of ['png', 'jpg', 'jpeg', 'webp']) if (await exists(`${base}.${ext}`)) return `${base}.${ext}`;
  return null;
}
function clearBox({ px, W }, [bx0, by0, bx1, by1]) {
  const I = 6, x0 = bx0 + I, y0 = by0 + I, w = bx1 - bx0 - 2 * I, h = by1 - by0 - 2 * I, n = w * h;
  const buf = Buffer.alloc(n * 4);
  for (let y = 0; y < h; y++) px.copy(buf, y * w * 4, ((y0 + y) * W + x0) * 4, ((y0 + y) * W + x0 + w) * 4);
  // Fondo de cada fila: mediana de 8 px de los dos bordes de la caja
  const rowBg = [];
  for (let y = 0; y < h; y++) {
    const s = [];
    for (const x of [0, 1, 2, 3, w - 4, w - 3, w - 2, w - 1]) { const o = (y * w + x) * 4; s.push([buf[o], buf[o + 1], buf[o + 2]]); }
    rowBg.push([0, 1, 2].map((k) => s.map((c) => c[k]).sort((a, z) => a - z)[4]));
  }
  // Fondo = parecido al color de la fila, o pizarra oscura y poco saturada (cubre la viñeta de la caja aunque un
  // rayo toque el borde y ensucie la muestra). El contorno también cae aquí: se repone después como aro.
  const near = (i) => {
    const y = (i / w) | 0, c = rowBg[y], o = i * 4, r = buf[o], g = buf[o + 1], b = buf[o + 2];
    if (Math.hypot(r - c[0], g - c[1], b - c[2]) < 30) return true;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    return mx < 92 && mx - mn < 36;
  };
  const bg = new Uint8Array(n), q = new Int32Array(n);
  let qh = 0, qt = 0;
  const seed = (i) => { if (!bg[i] && near(i)) { bg[i] = 1; q[qt++] = i; } };
  for (let x = 0; x < w; x++) { seed(x); seed((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { seed(y * w); seed(y * w + w - 1); }
  while (qh < qt) { const i = q[qh++], x = i % w; if (x > 0) seed(i - 1); if (x < w - 1) seed(i + 1); if (i >= w) seed(i - w); if (i < n - w) seed(i + w); }
  // Aro de contorno (2 px) sobre el fondo pegado a la figura
  const ring = new Uint8Array(n);
  for (let pass = 1; pass <= 2; pass++) {
    for (let i = 0; i < n; i++) {
      if (!bg[i] || ring[i]) continue;
      const x = i % w;
      const solid = (j) => j >= 0 && j < n && (!bg[j] || (ring[j] && ring[j] < pass));
      if ((x > 0 && solid(i - 1)) || (x < w - 1 && solid(i + 1)) || solid(i - w) || solid(i + w)) ring[i] = pass;
    }
  }
  for (let i = 0; i < n; i++) {
    if (!bg[i]) continue;
    if (ring[i]) { const o = i * 4; buf[o] = 0x23; buf[o + 1] = 0x21; buf[o + 2] = 0x36; buf[o + 3] = ring[i] === 1 ? 255 : 150; }
    else buf[i * 4 + 3] = 0;
  }
  // Motas sueltas (polvo del fondo, < 30 px) fuera
  const seen = new Uint8Array(n);
  for (let s0 = 0; s0 < n; s0++) {
    if (seen[s0] || !buf[s0 * 4 + 3]) continue;
    const comp = [s0]; seen[s0] = 1;
    for (let k = 0; k < comp.length; k++) {
      const i = comp[k], x = i % w;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && !seen[j] && buf[j * 4 + 3]) { seen[j] = 1; comp.push(j); }
    }
    if (comp.length < 30) for (const i of comp) buf[i * 4 + 3] = 0;
  }
  return { buf, w, h };
}
// Tramos de columnas con figura → n cuadros (une los huecos más angostos; si no hay huecos, partes iguales)
function splitCols(c, n) {
  const cnt = new Int32Array(c.w);
  for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) if (c.buf[(y * c.w + x) * 4 + 3] > 120) cnt[x]++;
  const runs = [];
  let s = -1;
  for (let x = 0; x <= c.w; x++) { const on = x < c.w && cnt[x] > 3; if (on && s < 0) s = x; if (!on && s >= 0) { runs.push([s, x - 1]); s = -1; } }
  while (runs.length > n) {
    let k = 0, g = Infinity;
    for (let i = 0; i < runs.length - 1; i++) { const d = runs[i + 1][0] - runs[i][1]; if (d < g) { g = d; k = i; } }
    runs.splice(k, 2, [runs[k][0], runs[k + 1][1]]);
  }
  if (runs.length < n) return Array.from({ length: n }, (_, i) => [Math.round(i * c.w / n), Math.round((i + 1) * c.w / n)]);
  return runs.map((r, i) => [i ? ((runs[i - 1][1] + r[0]) >> 1) : 0, i < n - 1 ? ((r[1] + runs[i + 1][0]) >> 1) : c.w]);
}
// Pedazos del cuadro vecino que se cuelan por el borde del tramo [a, z): componentes que tocan el borde y son
// angostos (< 22 % del tramo) se borran de este cuadro.
function dropEdgeBits(c, a, z) {
  const { buf, w, h } = c, seen = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = a; x < z; x++) {
    const s0 = y * w + x;
    if (seen[s0] || buf[s0 * 4 + 3] < 25) continue;
    const comp = [s0]; seen[s0] = 1;
    let mnx = x, mxx = x;
    for (let k = 0; k < comp.length; k++) {
      const i = comp[k], xx = i % w;
      if (xx < mnx) mnx = xx; if (xx > mxx) mxx = xx;
      for (const j of [xx > a ? i - 1 : -1, xx < z - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !seen[j] && buf[j * 4 + 3] >= 25) { seen[j] = 1; comp.push(j); }
    }
    if ((mnx <= a + 1 || mxx >= z - 2) && (mxx - mnx) < (z - a) * 0.22) for (const i of comp) buf[i * 4 + 3] = 0;
  }
}
async function bossLienzo() {
  const file = await findRaw('lienzo_cero_sprites');
  if (!file) { console.warn('  falta lienzo_cero_sprites.*: Lienzo Cero usa su dibujo de respaldo en Canvas'); return null; }
  const sheet = await load(file), kx = sheet.W / SHEET_W, ky = sheet.H / SHEET_H;
  const frames = [];
  for (const [name, n, boxes] of BOSS_BOXES) {
    const slots = [];
    for (const b of boxes) {
      const c = clearBox(sheet, [Math.round(b[0] * kx), Math.round(b[1] * ky), Math.round(b[2] * kx), Math.round(b[3] * ky)]);
      for (const [a, z] of (boxes.length === 1 ? splitCols(c, n) : [[0, c.w]])) slots.push({ c, a, z });
    }
    for (const [k, { c, a, z }] of slots.entries()) {
      dropEdgeBits(c, a, z);
      // Caja del contenido del cuadro + centro del cuerpo (columna con más figura opaca)
      let x0 = z, x1 = -1, y0 = c.h, y1 = -1, best = 0, bx = (a + z) >> 1;
      for (let x = a; x < z; x++) {
        let col = 0;
        for (let y = 0; y < c.h; y++) if (c.buf[(y * c.w + x) * 4 + 3] > 24) { col++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        if (col > best) { best = col; bx = x; }
      }
      frames.push({ name, k, c, x0, x1, y0, y1, bx });
    }
  }
  // Pivote inferior-central unificado: lienzo común; cada cuadro con su cuerpo centrado y la base abajo
  const half = Math.max(...frames.map((f) => Math.max(f.bx - f.x0, f.x1 - f.bx))) + 4;
  const MH = Math.max(...frames.map((f) => f.y1 - f.y0 + 1)) + 4, MW = half * 2, S = Math.min(1, 300 / MH);
  await mkdir(OUT + 'bosses/lienzo_cero', { recursive: true });
  const out = { w: Math.round(MW * S), h: Math.round(MH * S), frames: {} };
  for (const f of frames) {
    const fw = f.x1 - f.x0 + 1, fh = f.y1 - f.y0 + 1;
    const piece = await sharp(f.c.buf, { raw: { width: f.c.w, height: f.c.h, channels: 4 } }).extract({ left: f.x0, top: f.y0, width: fw, height: fh }).png().toBuffer();
    const canvas = await sharp({ create: { width: MW, height: MH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([{ input: piece, left: half - (f.bx - f.x0), top: MH - 2 - fh }]).png().toBuffer();
    const webp = await sharp(canvas).resize(out.w, out.h, { kernel: 'lanczos3' }).webp({ quality: 85, alphaQuality: 92, effort: 6 }).toBuffer();
    await writeFile(OUT + `bosses/lienzo_cero/${f.name}_${f.k}.webp`, webp);
    checks.push({ label: `${f.name}_${f.k}`, png: webp, w: out.w, h: out.h });
    (out.frames[f.name] ||= []).push(`${f.name}_${f.k}`);
  }
  console.log(`  bosses/lienzo_cero/  ${frames.length} cuadros · ${out.w}×${out.h} (pivote abajo-centro)`);
  return { sheet, kx, ky };
}
// Retrato del Bestiario/HUD: lienzo_cero_concept.* si existe; si no, el cuadro «Ruptura de Núcleo» (phase_2) de la
// hoja de sprites con su fondo pizarra, recortado a cuadrado sobre la cabeza y el pecho.
async function bossPortrait(boss) {
  const file = await findRaw('lienzo_cero_concept');
  await mkdir(OUT + 'bosses/lienzo_cero', { recursive: true });
  let img;
  if (file) {
    const m = await sharp(RAW + file).metadata(), side = Math.min(m.height, m.width >> 1);
    img = sharp(RAW + file).extract({ left: Math.max(0, ((m.width >> 1) - side) >> 1), top: (m.height - side) >> 1, width: side, height: side });
  } else if (boss) {
    const { kx, ky } = boss, side = Math.round(300 * ky);
    img = sharp(RAW + (await findRaw('lienzo_cero_sprites'))).extract({ left: Math.round(985 * kx), top: Math.round(684 * ky), width: Math.round(300 * kx), height: side });
  } else { console.warn('  sin hoja del jefe ni concepto: el Bestiario usa el retrato de respaldo'); return; }
  const webp = await img.resize(384, 384, { fit: 'cover' }).webp({ quality: 86, effort: 6 }).toBuffer();
  await writeFile(OUT + 'bosses/lienzo_cero/lienzo_portrait.webp', webp);
  checks.push({ label: `lienzo_portrait${file ? '' : ' (de phase_2)'}`, png: webp, w: 384, h: 384 });
  console.log(`  bosses/lienzo_cero/lienzo_portrait.webp  384×384${file ? '' : ' (desde phase_2: falta lienzo_cero_concept.*)'}`);
}

console.log('Kromi v1.0 · recortes');
await skinLienzo();
await props();
const boss = await bossLienzo();
await bossPortrait(boss);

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
