// v1.0 — Props del Mundo 3 + Compañero #5 → world3-props-atlas.webp/.json + hoja de verificación.
//
//   npm run slice-w3-props
//
// Entrada: raw-assets/world3-props-companion-raw.png (4 filas × 3 columnas, fondo blanco)
//   fila 1 void_siphon       intact · damaged · shattered
//   fila 2 lost_prism_altar  corrupted · purified · cursed_boon
//   fila 3 obsidian_barrel   intact · cracked · smashed
//   fila 4 npc_prism_spirit  idle · hop · celebrate
// Salidas:
//   public/assets/sprites/world3-props-atlas.webp/.json  { props: { void_siphon: { intact: {x,y,w,h,anchorX,anchorY,top,bw} … } } }
//   raw-assets/debug-world3-props-check.png              (tablero + cajas + pivotes)
//
// Algoritmo:
//  1. Fondo: flood-fill desde los bordes EXTERIORES por píxeles claros (distancia al blanco < BG_D). El
//     contorno oscuro hace de muro: los brillos blancos, el cristal del altar y las alas del Espíritu nunca
//     se perforan (quedan encerrados).
//  2. Los píxeles inundados NO se tiran en seco: se "desblanquean" (alfa = distancia al blanco, color sin el
//     blanco mezclado). Así los resplandores (vórtice morado, fuego dorado, chispas) quedan semitransparentes
//     y el antialias del contorno no deja halo blanco. Las sombras grises del piso (sin color y lejos del
//     dibujo) se eliminan: el juego pinta su propia sombra elíptica.
//  3. Filas/columnas por huecos; cada pieza suelta (astillas, gotas, chispas) va a la celda de su centroide.
//  4. Pivote inferior-centro: x = centro de la pieza principal, y = su base. Escala uniforme por fila.
import sharp from 'sharp';
import { writeFile, mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'raw-assets', 'world3-props-companion-raw.png');
const OUT = join(ROOT, 'public', 'assets', 'sprites');
const DEBUG = join(ROOT, 'raw-assets', 'debug-world3-props-check.png');
const NAME = 'world3-props-atlas';
const ROWS = [
  { id: 'void_siphon', states: ['intact', 'damaged', 'shattered'], maxH: 190 },
  { id: 'lost_prism_altar', states: ['corrupted', 'purified', 'cursed_boon'], maxH: 160 },
  { id: 'obsidian_barrel', states: ['intact', 'cracked', 'smashed'], maxH: 120 },
  { id: 'npc_prism_spirit', states: ['idle', 'hop', 'celebrate'], maxH: 150 },
];
const COLS = 3, BG_D = 74, A_MIN = 10, PAD = 3, GAP = 2;

const { data: px, info } = await sharp(SRC).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height, N = W * H;
const dist = (i) => 255 - Math.min(px[i * 3], px[i * 3 + 1], px[i * 3 + 2]);            // distancia al blanco
const chr = (i) => Math.max(px[i * 3], px[i * 3 + 1], px[i * 3 + 2]) - Math.min(px[i * 3], px[i * 3 + 1], px[i * 3 + 2]);
const nb4 = (i, fn) => { const x = i % W; if (x > 0) fn(i - 1); if (x < W - 1) fn(i + 1); if (i >= W) fn(i - W); if (i < N - W) fn(i + W); };

// ---------- 1. Fondo exterior ----------
const bg = new Uint8Array(N), q = new Int32Array(N);
let qh = 0, qt = 0;
const seed = (i) => { if (!bg[i] && dist(i) < BG_D) { bg[i] = 1; q[qt++] = i; } };
for (let x = 0; x < W; x++) { seed(x); seed((H - 1) * W + x); }
for (let y = 0; y < H; y++) { seed(y * W); seed(y * W + W - 1); }
while (qh < qt) nb4(q[qh++], seed);

// Distancia (en pasos) de cada píxel de fondo al dibujo sólido, hasta 3: para distinguir antialias de sombra
const near = new Uint8Array(N).fill(255);
qh = qt = 0;
for (let i = 0; i < N; i++) if (!bg[i]) { near[i] = 0; q[qt++] = i; }
while (qh < qt) { const i = q[qh++]; if (near[i] >= 3) continue; nb4(i, (j) => { if (near[j] > near[i] + 1) { near[j] = near[i] + 1; q[qt++] = j; } }); }

// ---------- 2. Alfa + desblanqueo ----------
const rgba = Buffer.alloc(N * 4);
for (let i = 0; i < N; i++) {
  const r = px[i * 3], g = px[i * 3 + 1], b = px[i * 3 + 2];
  let a = 255, R = r, G = g, B = b;
  if (bg[i]) {
    const d = dist(i);
    a = Math.min(255, Math.max(0, Math.round(((d - 6) / (BG_D - 6)) * 255)));
    // sombra gris del piso (o neblina gris): fuera, salvo el antialias pegado al contorno
    if (chr(i) < 14 && near[i] > 2) a = 0;
    if (a > 0) { const k = 255 / a; R = 255 - (255 - r) * k; G = 255 - (255 - g) * k; B = 255 - (255 - b) * k; }
  }
  rgba[i * 4] = Math.max(0, Math.min(255, R)); rgba[i * 4 + 1] = Math.max(0, Math.min(255, G));
  rgba[i * 4 + 2] = Math.max(0, Math.min(255, B)); rgba[i * 4 + 3] = a;
}

// ---------- 3. Componentes y celdas ----------
const lab = new Int32Array(N), comps = [null];
for (let s = 0; s < N; s++) {
  if (rgba[s * 4 + 3] < A_MIN || lab[s]) continue;
  const id = comps.length;
  let area = 0, solid = 0, sx = 0, sy = 0, minX = W, maxX = 0, minY = H, maxY = 0;
  qh = qt = 0; q[qt++] = s; lab[s] = id;
  while (qh < qt) {
    const i = q[qh++], x = i % W, y = (i / W) | 0;
    area++; if (!bg[i]) solid++; sx += x; sy += y;
    if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
    nb4(i, (j) => { if (!lab[j] && rgba[j * 4 + 3] >= A_MIN) { lab[j] = id; q[qt++] = j; } });
  }
  comps.push({ id, area, solid, cx: sx / area, cy: sy / area, minX, maxX, minY, maxY });
}
const keep = comps.filter((c) => c && (c.solid >= 14 || c.area >= 120));

function split(counts, len, parts) {
  const runs = [];
  let s = -1;
  for (let k = 0; k <= len; k++) {
    const on = k < len && counts[k] > 0;
    if (on && s < 0) s = k;
    if (!on && s >= 0) { runs.push([s, k - 1]); s = -1; }
  }
  while (runs.length > parts) {
    let bi = 0, bgp = Infinity;
    for (let k = 0; k < runs.length - 1; k++) { const g = runs[k + 1][0] - runs[k][1]; if (g < bgp) { bgp = g; bi = k; } }
    runs.splice(bi, 2, [runs[bi][0], runs[bi + 1][1]]);
  }
  if (runs.length !== parts) return Array.from({ length: parts }, (_, k) => [Math.round((k * len) / parts), Math.round(((k + 1) * len) / parts) - 1]);
  return runs;
}
const big = keep.filter((c) => c.solid >= 400);
const rowCnt = new Int32Array(H);
for (const c of big) for (let y = c.minY; y <= c.maxY; y++) rowCnt[y]++;
const rowRuns = split(rowCnt, H, ROWS.length);
const rowMids = rowRuns.map(([a, b]) => (a + b) / 2);
const nearestRow = (cy) => rowMids.reduce((best, m, i) => (Math.abs(cy - m) < Math.abs(cy - rowMids[best]) ? i : best), 0);
const cells = [];
for (const [r, [y0, y1]] of rowRuns.entries()) {
  const inRow = (c) => c.cy >= y0 - 40 && c.cy <= y1 + 40;
  const colCnt = new Int32Array(W);
  for (const c of big) if (inRow(c)) for (let x = c.minX; x <= c.maxX; x++) colCnt[x]++;
  const cols = split(colCnt, W, COLS), mids = cols.map(([a, b]) => (a + b) / 2);
  const own = Array.from({ length: COLS }, () => []);
  for (const c of keep) {
    if (nearestRow(c.cy) !== r) continue;   // cada pieza suelta va a la fila cuyo centro le queda más cerca
    let best = 0, bd = Infinity;
    for (let k = 0; k < COLS; k++) { const d = Math.abs(c.cx - mids[k]); if (d < bd) { bd = d; best = k; } }
    own[best].push(c);
  }
  for (let k = 0; k < COLS; k++) {
    const list = own[k];
    const main = list.reduce((m, c) => (c.solid > (m?.solid ?? -1) ? c : m), null);
    const box = list.reduce((b, c) => ({ minX: Math.min(b.minX, c.minX), maxX: Math.max(b.maxX, c.maxX), minY: Math.min(b.minY, c.minY), maxY: Math.max(b.maxY, c.maxY) }), { minX: W, maxX: 0, minY: H, maxY: 0 });
    cells.push({ r, k, ids: new Set(list.map((c) => c.id)), main, ...box });
  }
}

// ---------- 4. Recorte, escala, pivote ----------
async function cut(cell, scale) {
  const w = cell.maxX - cell.minX + 1, h = cell.maxY - cell.minY + 1;
  const buf = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (cell.minY + y) * W + cell.minX + x;
    if (!cell.ids.has(lab[i])) continue;
    rgba.copy(buf, (y * w + x) * 4, i * 4, i * 4 + 4);
  }
  const tw = Math.max(1, Math.round(w * scale)), th = Math.max(1, Math.round(h * scale));
  const img = await sharp(buf, { raw: { width: w, height: h, channels: 4 } })
    .resize(tw, th, { kernel: 'lanczos3' }).extend({ top: PAD, bottom: PAD, left: PAD, right: PAD, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .raw().toBuffer();
  const m = cell.main;
  const anchorX = Math.round(((m.minX + m.maxX) / 2 - cell.minX) * scale) + PAD;
  const anchorY = Math.round((m.maxY - cell.minY) * scale) + PAD;
  return { img, w: tw + PAD * 2, h: th + PAD * 2, anchorX, anchorY, top: -anchorY, bw: Math.round((m.maxX - m.minX + 1) * scale) };
}
const items = [];
for (const [r, row] of ROWS.entries()) {
  const rc = cells.filter((c) => c.r === r);
  const scale = Math.min(1, row.maxH / Math.max(...rc.map((c) => c.main.maxY - c.main.minY + 1)));
  for (const [k, st] of row.states.entries()) items.push({ id: row.id, state: st, ...(await cut(rc[k], scale)) });
}

// Empaquetado por estantes (una fila del atlas por prop)
const atlasW = Math.max(...ROWS.map((_, r) => items.slice(r * 3, r * 3 + 3).reduce((s, it) => s + it.w + GAP, 0)));
let y = 0;
for (let r = 0; r < ROWS.length; r++) {
  let x = 0, hMax = 0;
  for (const it of items.slice(r * 3, r * 3 + 3)) { it.x = x; it.y = y; x += it.w + GAP; hMax = Math.max(hMax, it.h); }
  y += hMax + GAP;
}
const atlasH = y;
const base = sharp({ create: { width: atlasW, height: atlasH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite(items.map((it) => ({ input: it.img, raw: { width: it.w, height: it.h, channels: 4 }, left: it.x, top: it.y })));
const png = await base.png().toBuffer();
const webp = await sharp(png).webp({ quality: 88, alphaQuality: 95, effort: 6 }).toBuffer();
await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, NAME + '.webp'), webp);
const meta = { image: NAME + '.webp', size: { w: atlasW, h: atlasH }, props: {} };
for (const it of items) (meta.props[it.id] ||= {})[it.state] = { x: it.x, y: it.y, w: it.w, h: it.h, anchorX: it.anchorX, anchorY: it.anchorY, top: it.top, bw: it.bw };
await writeFile(join(OUT, NAME + '.json'), JSON.stringify(meta));
console.log(`→ ${NAME} ${atlasW}×${atlasH} · ${(webp.length / 1024).toFixed(1)} KB · ${items.length} sprites`);

// ---------- Hoja de verificación (tablero contrastado: delata halos blancos y huecos) ----------
{
  const CH = 12, chk = Buffer.alloc(atlasW * atlasH * 4);
  for (let yy = 0; yy < atlasH; yy++) for (let xx = 0; xx < atlasW; xx++) {
    const v = ((xx / CH | 0) + (yy / CH | 0)) % 2 ? 140 : 222, i = (yy * atlasW + xx) * 4;
    chk[i] = v; chk[i + 1] = v; chk[i + 2] = v + 16; chk[i + 3] = 255;
  }
  const svg = [`<svg xmlns="http://www.w3.org/2000/svg" width="${atlasW}" height="${atlasH}">`];
  for (const it of items) {
    svg.push(`<rect x="${it.x + 0.5}" y="${it.y + 0.5}" width="${it.w - 1}" height="${it.h - 1}" fill="none" stroke="#FF4D6D"/>`);
    svg.push(`<line x1="${it.x + it.anchorX - it.bw / 2}" x2="${it.x + it.anchorX + it.bw / 2}" y1="${it.y + it.anchorY}" y2="${it.y + it.anchorY}" stroke="#29C5F6" stroke-width="2"/>`);
    svg.push(`<circle cx="${it.x + it.anchorX}" cy="${it.y + it.anchorY}" r="3" fill="#29C5F6"/>`);
    svg.push(`<text x="${it.x + 3}" y="${it.y + 11}" font-size="10" font-family="sans-serif" fill="#232136">${it.id.split('_').pop()} ${it.state}</text>`);
  }
  svg.push('</svg>');
  await sharp(chk, { raw: { width: atlasW, height: atlasH, channels: 4 } })
    .composite([{ input: png, left: 0, top: 0 }, { input: Buffer.from(svg.join('')), left: 0, top: 0 }]).png().toFile(DEBUG);
  console.log('Verificación:', DEBUG.replace(ROOT + '/', ''));
}
