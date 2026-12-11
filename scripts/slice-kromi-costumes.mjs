// Kromi con disfraz integral: recorta la hoja de 6 disfraces × 11 cuadros → atlas WebP + JSON.
//
//   npm run slice-kromi-costumes
//
// Entrada: raw-assets/kromi-costumes-sheet-raw.png (fondo blanco sólido, sin rejilla ni texto)
//   filas:    painter · cyber · wizard · king · crystal · seraph
//   columnas: 0–2 idle · 3–5 move · 6–7 dash · 8 attack · 9 hurt · 10 rainbow
// Salida: public/assets/sprites/kromi-costumes-atlas.webp + .json ({ costumes: { painter: { idle: [..] } } })
//         raw-assets/debug-costumes-sheet-check.png (tablero + cajas + pivotes)
//
// 1. Fondo: flood-fill desde los bordes por píxeles claros y casi grises (blanco + la sombra ovalada
//    gris-azulada de cada personaje). El contorno oscuro hace de muro: ojos, brillos, el marco del visor
//    o la piel de la capa no se perforan. Dos pasadas extra comen el borde gris antialias de la sombra.
// 2. Filas por huecos horizontales; en cada fila, 11 centros de cuerpo (columnas de gelatina verde).
//    Cada pieza suelta (estelas del dash, gotitas, halo, chorro) va al centro de cuerpo más cercano.
// 3. Pivote inferior-centro: x = centro de la gelatina; y = línea de suelo de la fila (mediana de las
//    bases), así el cuadro en el aire de move conserva su salto.
// 4. Cada cuadro se empaqueta ajustado con su propio pivote (dash y rainbow quedan más anchos).
import sharp from 'sharp';
import { writeFile, mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hue, chroma, lum } from './lib/slice-core.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'raw-assets', 'kromi-costumes-sheet-raw.png');
const OUT = join(ROOT, 'public', 'assets', 'sprites');
const DEBUG = join(ROOT, 'raw-assets', 'debug-costumes-sheet-check.png');
const COSTUMES = ['painter', 'cyber', 'wizard', 'king', 'crystal', 'seraph'];
const COLS = 11;
const STATE_OF = ['idle', 'idle', 'idle', 'move', 'move', 'move', 'dash', 'dash', 'attack', 'hurt', 'rainbow'];
const MAX_H = 196;            // alto máximo de un cuadro en el atlas
const PAD = 3, GAP = 2;

const bgLike = (r, g, b) => lum(r, g, b) > 185 && chroma(r, g, b) < 34;
const edgeLike = (r, g, b) => lum(r, g, b) > 140 && chroma(r, g, b) < 30;     // antialias de la sombra
const isBody = (r, g, b) => { const h = hue(r, g, b); return chroma(r, g, b) > 45 && h > 115 && h < 190 && lum(r, g, b) > 70; };

const { data: px, info } = await sharp(SRC).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height, N = W * H;
const at = (i) => [px[i * 3], px[i * 3 + 1], px[i * 3 + 2]];

// ---------- 1. Fondo ----------
const bg = new Uint8Array(N), q = new Int32Array(N);
let qh = 0, qt = 0;
const seed = (i) => { if (!bg[i] && bgLike(...at(i))) { bg[i] = 1; q[qt++] = i; } };
for (let x = 0; x < W; x++) { seed(x); seed((H - 1) * W + x); }
for (let y = 0; y < H; y++) { seed(y * W); seed(y * W + W - 1); }
const nb = (i, fn) => { const x = i % W; if (x > 0) fn(i - 1); if (x < W - 1) fn(i + 1); if (i >= W) fn(i - W); if (i < N - W) fn(i + W); };
while (qh < qt) nb(q[qh++], seed);
// Huecos de fondo encerrados por el dibujo (el flood-fill desde los bordes no llega): blancos puros
// rodeados por lo que los delimita. Cada zona blanca encerrada se mide por su borde: gelatina (mint),
// metal/gris (grey), contorno oscuro (dark) u otro color (col).
//   A. entre la diadema de los audífonos y la cabeza: toca gelatina y metal/contorno a la vez
//      (los brillos de la cabeza solo tocan gelatina; el visor y el aro del audífono, poco gelatina)
//   B. interior de un aro (halo): grande, sin contorno oscuro y rodeado por el color del aro
// Ojos, dientes, brillos, piel de la capa, visor y cristales no cumplen ninguna de las dos.
const isWhite = (r, g, b) => lum(r, g, b) > 225 && chroma(r, g, b) < 22;
const edgeCls = (r, g, b) => {
  const l = lum(r, g, b), c = chroma(r, g, b), h = hue(r, g, b);
  return l < 100 ? 'dark' : c > 14 && h > 100 && h < 200 ? 'mint' : c < 22 ? 'grey' : 'col';
};
// A solo se aplica a la fila de Cyber (la única con diadema): en las demás el blanco de los ojos tiene
// el mismo borde (iris turquesa + contorno) y se perdería. En Cyber los ojos quedan bajo el visor.
const holeKind = (k, rowName) => {
  if (rowName === 'cyber' && k.area >= 60 && k.h >= 8 && k.mint >= 0.45 && k.grey >= 0.04 && (k.dark >= 0.03 || k.grey >= 0.12)) return 'band';
  if (k.area >= 300 && k.dark < 0.02 && k.col >= 0.4 && k.chr < 11) return 'ring';
  return null;
};
const holes = [];
// Fila aproximada de cada píxel (las filas definitivas se calculan en el paso 2; aquí basta el tramo)
const rowAt = (() => {
  const on = new Uint8Array(H);
  for (let y = 0; y < H; y++) { let n = 0; for (let x = 0; x < W; x++) if (!bg[y * W + x]) n++; on[y] = n > 2 ? 1 : 0; }
  let rr = [];
  for (let y = 0, s0 = -1; y <= H; y++) {
    const o = y < H && on[y];
    if (o && s0 < 0) s0 = y;
    if (!o && s0 >= 0) { if (y - s0 > 40) rr.push([s0, y - 1]); s0 = -1; }
  }
  while (rr.length > COSTUMES.length) {
    let bi = 0, bgp = Infinity;
    for (let k = 0; k < rr.length - 1; k++) { const g = rr[k + 1][0] - rr[k][1]; if (g < bgp) { bgp = g; bi = k; } }
    rr.splice(bi, 2, [rr[bi][0], rr[bi + 1][1]]);
  }
  return (y) => { const k = rr.findIndex(([a, b]) => y >= a && y <= b); return k >= 0 && rr.length === COSTUMES.length ? COSTUMES[k] : null; };
})();
{
  const hl = new Int32Array(N);
  let L = 0;
  for (let s = 0; s < N; s++) {
    if (bg[s] || hl[s] || !isWhite(...at(s))) continue;
    L++; const pix = [s]; hl[s] = L;
    let sc = 0, y0 = H, y1 = 0, tot = 0;
    const B = { dark: 0, mint: 0, grey: 0, col: 0 };
    for (let k = 0; k < pix.length; k++) {
      const p = pix[k], y = (p / W) | 0;
      sc += chroma(...at(p)); if (y < y0) y0 = y; if (y > y1) y1 = y;
      nb(p, (j) => {
        if (hl[j] === L) return;
        if (!bg[j] && isWhite(...at(j))) { hl[j] = L; pix.push(j); } else if (!bg[j]) { tot++; B[edgeCls(...at(j))]++; }
      });
    }
    const k = { area: pix.length, h: y1 - y0 + 1, chr: sc / pix.length };
    for (const c in B) k[c] = tot ? B[c] / tot : 0;
    const kind = holeKind(k, rowAt(y0));
    if (kind) { holes.push({ kind, y: y0, x: pix[0] % W, area: k.area, k }); for (const p of pix) bg[p] = 1; }
  }
}
if (process.env.HOLES_LOG) for (const h of holes) console.error(h.kind, h.x, h.y, h.area, JSON.stringify(h.k));   // depuración
console.log(`huecos encerrados quitados: ${holes.length} (${holes.filter((h) => h.kind === 'band').length} junto a la diadema, ${holes.filter((h) => h.kind === 'ring').length} dentro de aros)`);
for (let pass = 0; pass < 2; pass++) {          // borde gris de la sombra (y de los huecos) pegado al fondo
  const add = [];
  for (let i = 0; i < N; i++) {
    if (bg[i] || !edgeLike(...at(i))) continue;
    let touch = false;
    nb(i, (j) => { if (bg[j]) touch = true; });
    if (touch) add.push(i);
  }
  for (const i of add) bg[i] = 1;
}

// ---------- Componentes (sin motas de JPEG) ----------
const lab = new Int32Array(N), comps = [null];
for (let s = 0; s < N; s++) {
  if (bg[s] || lab[s]) continue;
  const id = comps.length;
  let area = 0, sx = 0, minX = W, maxX = 0, minY = H, maxY = 0;
  qh = qt = 0; q[qt++] = s; lab[s] = id;
  while (qh < qt) {
    const i = q[qh++], x = i % W, y = (i / W) | 0;
    area++; sx += x;
    if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
    nb(i, (j) => { if (!bg[j] && !lab[j]) { lab[j] = id; q[qt++] = j; } });
  }
  comps.push({ id, area, cx: sx / area, minX, maxX, minY, maxY, keep: area >= 24 });
}
const fg = (i) => !bg[i] && comps[lab[i]].keep;

// ---------- 2. Filas ----------
const rowN = new Int32Array(H);
for (let y = 0; y < H; y++) { let n = 0; for (let x = 0; x < W; x++) n += fg(y * W + x) ? 1 : 0; rowN[y] = n; }
let runs = [];
for (let y = 0, s = -1; y <= H; y++) {
  const on = y < H && rowN[y] > 2;
  if (on && s < 0) s = y;
  if (!on && s >= 0) { if (y - s > 40) runs.push([s, y - 1]); s = -1; }
}
while (runs.length > COSTUMES.length) {         // une los tramos separados por el hueco más angosto
  let bi = 0, bgp = Infinity;
  for (let k = 0; k < runs.length - 1; k++) { const g = runs[k + 1][0] - runs[k][1]; if (g < bgp) { bgp = g; bi = k; } }
  runs.splice(bi, 2, [runs[bi][0], runs[bi + 1][1]]);
}
if (runs.length !== COSTUMES.length) throw new Error(`se esperaban ${COSTUMES.length} filas y hay ${runs.length}`);

const frames = {};   // costume -> [11 cuadros]
for (const [r, name] of COSTUMES.entries()) {
  const [ry0, ry1] = runs[r];
  // Centros de cuerpo: columnas con gelatina, partidas en 11 tramos
  const gc = new Int32Array(W);
  for (let x = 0; x < W; x++) { let n = 0; for (let y = ry0; y <= ry1; y++) { const i = y * W + x; if (fg(i) && isBody(...at(i))) n++; } gc[x] = n; }
  let segs = [];
  for (let x = 0, s = -1; x <= W; x++) {
    const on = x < W && gc[x] > 3;
    if (on && s < 0) s = x;
    if (!on && s >= 0) { if (x - s > 8) segs.push([s, x - 1]); s = -1; }
  }
  while (segs.length > COLS) {
    let bi = 0, bgp = Infinity;
    for (let k = 0; k < segs.length - 1; k++) { const g = segs[k + 1][0] - segs[k][1]; if (g < bgp) { bgp = g; bi = k; } }
    segs.splice(bi, 2, [segs[bi][0], segs[bi + 1][1]]);
  }
  if (segs.length !== COLS) throw new Error(`${name}: se esperaban ${COLS} cuerpos y hay ${segs.length}`);
  // Cada componente de la fila → centro de cuerpo más cercano (por su centroide)
  const centers = segs.map(([a, b]) => (a + b) / 2);
  const owner = new Map();
  for (let y = ry0; y <= ry1; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (!fg(i) || owner.has(lab[i])) continue;
    const c = comps[lab[i]];
    let best = 0, bd = Infinity;
    for (let k = 0; k < COLS; k++) { const d = Math.abs(c.cx - centers[k]); if (d < bd) { bd = d; best = k; } }
    owner.set(lab[i], best);
  }
  frames[name] = segs.map(([sx0, sx1], k) => {
    let minX = W, maxX = 0, minY = H, maxY = 0;
    for (const [id, o] of owner) if (o === k) {
      const c = comps[id];
      minX = Math.min(minX, c.minX); maxX = Math.max(maxX, c.maxX); minY = Math.min(minY, c.minY); maxY = Math.max(maxY, c.maxY);
    }
    // Gelatina: columnas con ≥30 % del máximo → centro y ancho; base = píxel verde más bajo
    let gmax = 0;
    for (let x = sx0; x <= sx1; x++) gmax = Math.max(gmax, gc[x]);
    let mL = -1, mR = -1;
    for (let x = sx0; x <= sx1; x++) if (gc[x] >= gmax * 0.3) { if (mL < 0) mL = x; mR = x; }
    let bottom = 0, topY = H;
    for (let y = ry0; y <= ry1; y++) for (let x = mL; x <= mR; x++) {
      const i = y * W + x;
      if (fg(i) && isBody(...at(i))) { if (y > bottom) bottom = y; if (y < topY) topY = y; }
    }
    return { k, owner: [...owner].filter(([, o]) => o === k).map(([id]) => id), minX, maxX, minY, maxY, ax: (mL + mR) / 2, bw: mR - mL + 1, bottom, topY };
  });
  // Línea de suelo de la fila: mediana de las bases (el cuadro en el aire queda por encima)
  const bases = frames[name].map((f) => f.bottom).sort((a, b) => a - b);
  const ground = bases[COLS >> 1];
  for (const f of frames[name]) f.ay = Math.max(f.bottom, ground) + 4;
}

// ---------- Escala ----------
let hMax = 0;
for (const list of Object.values(frames)) for (const f of list) hMax = Math.max(hMax, f.maxY - f.minY + 1);
const S = Math.min(1, (MAX_H - PAD * 2) / hMax);

// ---------- Alfa suave: máscara erosionada 1 px + desenfoque ----------
const mask = Buffer.alloc(N);
for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
  const i = y * W + x;
  mask[i] = fg(i) && fg(i - 1) && fg(i + 1) && fg(i - W) && fg(i + W) ? 255 : 0;
}
const soft = await sharp(mask, { raw: { width: W, height: H, channels: 1 } }).blur(0.8).extractChannel(0).raw().toBuffer();

// ---------- 4. Empaquetado: una fila del atlas por disfraz ----------
const layers = [], meta = { image: 'kromi-costumes-atlas.webp', scale: +S.toFixed(4), cols: STATE_OF, costumes: {} };
let y0 = 0, atlasW = 0;
for (const name of COSTUMES) {
  let x0 = 0, rowH = 0;
  meta.costumes[name] = {};
  for (const f of frames[name]) {
    const sw = f.maxX - f.minX + 1, sh = f.maxY - f.minY + 1;
    const ids = new Set(f.owner);
    const crop = Buffer.alloc(sw * sh * 4);
    for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
      const i = (f.minY + y) * W + f.minX + x;
      if (bg[i] || !ids.has(lab[i])) continue;
      const a = mask[i] ? Math.max(soft[i], 200) : Math.min(soft[i], 110);
      if (!a) continue;
      const o = (y * sw + x) * 4;
      crop[o] = px[i * 3]; crop[o + 1] = px[i * 3 + 1]; crop[o + 2] = px[i * 3 + 2]; crop[o + 3] = a;
    }
    const tw = Math.max(1, Math.round(sw * S)), th = Math.max(1, Math.round(sh * S));
    const small = S < 1 ? await sharp(crop, { raw: { width: sw, height: sh, channels: 4 } }).resize(tw, th, { kernel: 'lanczos3' }).png().toBuffer()
      : await sharp(crop, { raw: { width: sw, height: sh, channels: 4 } }).png().toBuffer();
    const w = tw + PAD * 2, h = th + PAD * 2;
    layers.push({ input: small, left: x0 + PAD, top: y0 + PAD });
    (meta.costumes[name][STATE_OF[f.k]] ||= []).push({
      x: x0, y: y0, w, h,
      anchorX: Math.round((f.ax - f.minX) * S) + PAD, anchorY: Math.round((f.ay - f.minY) * S) + PAD,
      top: Math.round((f.topY - f.ay) * S), bw: Math.round(f.bw * S),
    });
    x0 += w + GAP; rowH = Math.max(rowH, h);
  }
  atlasW = Math.max(atlasW, x0);
  y0 += rowH + GAP;
}
const atlasPng = await sharp({ create: { width: atlasW, height: y0, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(layers).png().toBuffer();
const webp = await sharp(atlasPng).webp({ quality: 80, alphaQuality: 88, effort: 6, smartSubsample: true }).toBuffer();
meta.size = { w: atlasW, h: y0 };
await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, 'kromi-costumes-atlas.webp'), webp);
await writeFile(join(OUT, 'kromi-costumes-atlas.json'), JSON.stringify(meta));

// ---------- Hoja de verificación ----------
const CH = 14, chk = Buffer.alloc(atlasW * y0 * 4);
for (let y = 0; y < y0; y++) for (let x = 0; x < atlasW; x++) {
  const v = ((x / CH | 0) + (y / CH | 0)) % 2 ? 196 : 238, i = (y * atlasW + x) * 4;
  chk[i] = v; chk[i + 1] = v; chk[i + 2] = v + 12; chk[i + 3] = 255;
}
const svg = [`<svg xmlns="http://www.w3.org/2000/svg" width="${atlasW}" height="${y0}">`];
for (const [name, states] of Object.entries(meta.costumes)) for (const [st, list] of Object.entries(states)) for (const [k, f] of list.entries()) {
  svg.push(`<rect x="${f.x + 0.5}" y="${f.y + 0.5}" width="${f.w - 1}" height="${f.h - 1}" fill="none" stroke="#FF4D6D"/>`);
  svg.push(`<line x1="${f.x + f.anchorX - f.bw / 2}" x2="${f.x + f.anchorX + f.bw / 2}" y1="${f.y + f.anchorY}" y2="${f.y + f.anchorY}" stroke="#29C5F6" stroke-width="2"/>`);
  svg.push(`<circle cx="${f.x + f.anchorX}" cy="${f.y + f.anchorY}" r="3" fill="#29C5F6"/>`);
  svg.push(`<text x="${f.x + 3}" y="${f.y + 11}" font-size="10" font-family="sans-serif" fill="#232136">${name} ${st}${list.length > 1 ? ' ' + (k + 1) : ''}</text>`);
}
svg.push('</svg>');
await sharp(chk, { raw: { width: atlasW, height: y0, channels: 4 } })
  .composite([{ input: atlasPng }, { input: Buffer.from(svg.join('')) }]).png().toFile(DEBUG);
console.log(`Atlas ${atlasW}×${y0} · escala ${S.toFixed(3)} · ${(webp.length / 1024).toFixed(1)} KB`);
for (const name of COSTUMES) console.log(`  ${name.padEnd(8)} ` + frames[name].map((f) => `${f.maxX - f.minX + 1}×${f.maxY - f.minY + 1}`).join(' '));
console.log('Verificación:', DEBUG.replace(ROOT + '/', ''));
