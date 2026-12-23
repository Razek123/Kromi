// v1.0 · Opción A (cero tintes): recorte y empaquetado de las hojas nuevas.
//
//   npm run slice-option-a
//
// Entradas (raw-assets/, fondo blanco sólido, sin texto ni rejilla):
//   mythic-forms-sheet-raw.png   6×11 · galaxia_cosmica obsidiana_forja cristal_helado fresa_glaseada ambar_solar espectro_neon
//                                 × idle[0,1,2] move[3,4,5] dash[6,7] attack[8] hurt[9] rainbow[10]
//   kromi-shoot-puff-raw.png     3×3  · none painter cyber / wizard king crystal / seraph astro arkaden (cachetes inflados, sin burbuja)
//   ui-missions-icons-raw.png    2×4  · nav_wardrobe nav_upgrades nav_missions nav_codex / mission_combat mission_alchemy mission_waves nav_trails
//   light-trails-icons-raw.png   2×3  · trail_cyan_comet trail_stardust trail_solar_fire / trail_neon_crystal trail_cosmic_galaxy trail_arkaden_prism
//   (una hoja que falte se omite con aviso: el juego usa su respaldo)
// Salidas:
//   public/assets/sprites/mythic-forms-atlas.webp/.json     mismo formato que kromi-costumes-atlas (assets.costumeAtlas)
//   public/assets/sprites/kromi-shoot-puff-atlas.webp/.json { refBw, puff: { none: f, painter: f, … } }
//   public/assets/sprites/ui-icons/<id>.webp                íconos sueltos (DOM)
//   raw-assets/debug-v1-option-a-check.png                   tablero + cajas + pivotes + boca
//
// Algoritmo:
//  1. Fondo: flood-fill desde los bordes EXTERIORES por píxeles claros (distancia al blanco < BG_D). El contorno
//     oscuro hace de muro: ojos, reflejos blancos, el casco de Astro y el brillo interno de cristales y bocas
//     nunca se perforan (están encerrados).
//  2. Personajes: del fondo inundado solo se conserva el antialias pegado al dibujo (1 px, "desblanqueado"):
//     sin sombras del piso ni halos blancos. Íconos: todo el fondo inundado se desblanquea (alfa = distancia al
//     blanco) para conservar resplandores y estelas semitransparentes.
//  3. Filas por huecos horizontales, columnas por huecos dentro de la fila (rejilla uniforme si se tocan);
//     cada pieza suelta (gotitas, chispas) va a la celda más cercana a su centroide.
//  4. Pivote inferior-centro del CUERPO (columnas con ≥ 30 % del máximo de cuerpo; base = fila más baja).
//     Escala uniforme por hoja (ancho de cuerpo mediano del idle → REF_BW).
import sharp from 'sharp';
import { writeFile, mkdir, access } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hue, chroma, lum } from './lib/slice-core.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const RAW = join(ROOT, 'raw-assets');
const OUT = join(ROOT, 'public', 'assets', 'sprites');
const ICONS = join(OUT, 'ui-icons');
const DEBUG = join(RAW, 'debug-v1-option-a-check.png');
const PAD = 3, GAP = 2, BG_D = 70, REF_BW = 124, ICON_SIDE = 160;
const exists = (p) => access(p).then(() => true, () => false);
const isMint = (r, g, b) => { const h = hue(r, g, b); return chroma(r, g, b) > 40 && h > 120 && h < 185 && lum(r, g, b) > 80; };

// ---------------------------------------------------------------------------------------------------
async function segment(file, rows, cols, { icon = false, body = null } = {}) {
  const { data: px, info } = await sharp(join(RAW, file)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, N = W * H;
  const at = (i) => [px[i * 3], px[i * 3 + 1], px[i * 3 + 2]];
  const dist = (i) => 255 - Math.min(px[i * 3], px[i * 3 + 1], px[i * 3 + 2]);
  const nb = (i, fn) => { const x = i % W; if (x > 0) fn(i - 1); if (x < W - 1) fn(i + 1); if (i >= W) fn(i - W); if (i < N - W) fn(i + W); };
  const q = new Int32Array(N);
  let qh = 0, qt = 0;
  // 1. Fondo exterior
  const bg = new Uint8Array(N);
  const seed = (i) => { if (!bg[i] && dist(i) < BG_D) { bg[i] = 1; q[qt++] = i; } };
  for (let x = 0; x < W; x++) { seed(x); seed((H - 1) * W + x); }
  for (let y = 0; y < H; y++) { seed(y * W); seed(y * W + W - 1); }
  while (qh < qt) nb(q[qh++], seed);
  // Distancia (pasos) del fondo al dibujo sólido, hasta 3
  const near = new Uint8Array(N).fill(255);
  qh = qt = 0;
  for (let i = 0; i < N; i++) if (!bg[i]) { near[i] = 0; q[qt++] = i; }
  while (qh < qt) { const i = q[qh++]; if (near[i] >= 3) continue; nb(i, (j) => { if (near[j] > near[i] + 1) { near[j] = near[i] + 1; q[qt++] = j; } }); }
  // 2. Alfa + desblanqueo
  const rgba = Buffer.alloc(N * 4);
  for (let i = 0; i < N; i++) {
    const [r, g, b] = at(i);
    let a = 255, R = r, G = g, B = b;
    if (bg[i]) {
      const d = dist(i);
      a = Math.min(255, Math.max(0, Math.round(((d - 6) / (BG_D - 6)) * 255)));
      if (icon) { if (chroma(r, g, b) < 12 && near[i] > 2) a = 0; }   // sombra gris lejos del dibujo: fuera
      else if (near[i] > 1) a = 0;                                     // personaje: solo el antialias del borde
      if (a > 0) { const k = 255 / a; R = 255 - (255 - r) * k; G = 255 - (255 - g) * k; B = 255 - (255 - b) * k; }
    }
    rgba[i * 4] = Math.max(0, Math.min(255, R)); rgba[i * 4 + 1] = Math.max(0, Math.min(255, G));
    rgba[i * 4 + 2] = Math.max(0, Math.min(255, B)); rgba[i * 4 + 3] = a;
  }
  // 3. Componentes
  const lab = new Int32Array(N), comps = [null];
  for (let s = 0; s < N; s++) {
    if (rgba[s * 4 + 3] < 12 || lab[s]) continue;
    const id = comps.length;
    let area = 0, solid = 0, sx = 0, sy = 0, minX = W, maxX = 0, minY = H, maxY = 0, lsum = 0, csum = 0;
    qh = qt = 0; q[qt++] = s; lab[s] = id;
    while (qh < qt) {
      const i = q[qh++], x = i % W, y = (i / W) | 0;
      area++; sx += x; sy += y;
      if (!bg[i]) { solid++; const c = at(i); lsum += lum(...c); csum += chroma(...c); }
      if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
      nb(i, (j) => { if (!lab[j] && rgba[j * 4 + 3] >= 12) { lab[j] = id; q[qt++] = j; } });
    }
    comps.push({ id, area, solid, cx: sx / area, cy: sy / area, minX, maxX, minY, maxY, lm: solid ? lsum / solid : 255, cm: solid ? csum / solid : 0 });
  }
  const keep = comps.filter((c) => c && (c.solid >= 12 || (icon && c.area >= 120)));
  // Filas / columnas
  const big = keep.filter((c) => c.solid >= 300);
  const cnt = new Int32Array(Math.max(W, H));
  for (const c of big) for (let y = c.minY; y <= c.maxY; y++) cnt[y]++;
  const rowRuns = split(cnt, H, rows);
  const rowMid = rowRuns.map(([a, b]) => (a + b) / 2);
  const nearest = (arr, v) => arr.reduce((bi, m, i) => (Math.abs(v - m) < Math.abs(v - arr[bi]) ? i : bi), 0);
  const cells = [];
  for (const [r, [y0, y1]] of rowRuns.entries()) {
    const inRow = keep.filter((c) => nearest(rowMid, c.cy) === r);
    const cc = new Int32Array(W);
    for (const c of inRow) if (c.solid >= 300) for (let x = c.minX; x <= c.maxX; x++) cc[x]++;
    const colRuns = split(cc, W, cols), colMid = colRuns.map(([a, b]) => (a + b) / 2);
    const own = Array.from({ length: cols }, () => []);
    for (const c of inRow) own[nearest(colMid, c.cx)].push(c);
    for (let k = 0; k < cols; k++) {
      const list = own[k];
      const main = list.reduce((m, c) => (c.solid > (m?.solid ?? -1) ? c : m), null);
      if (!main) throw new Error(`${file}: celda vacía fila ${r} col ${k}`);
      // Sombra del piso dibujada (plana, clara, poco saturada, bajo el cuerpo): fuera
      const ids = list.filter((c) => c === main || !(c.maxY > main.maxY - 6 && (c.maxY - c.minY) < (c.maxX - c.minX) * 0.35 && c.lm > 150 && c.cm < 60 && (c.maxX - c.minX) > (main.maxX - main.minX) * 0.3)).map((c) => c.id);
      const set = new Set(ids);
      let minX = W, maxX = 0, minY = H, maxY = 0;
      for (const id of ids) { const c = comps[id]; minX = Math.min(minX, c.minX); maxX = Math.max(maxX, c.maxX); minY = Math.min(minY, c.minY); maxY = Math.max(maxY, c.maxY); }
      // Pivote: columnas de cuerpo dentro del componente principal
      const bodyFn = body || (() => true);
      const gc = new Int32Array(main.maxX - main.minX + 1);
      let bottom = 0, top = H;
      for (let y = main.minY; y <= main.maxY; y++) for (let x = main.minX; x <= main.maxX; x++) {
        const i = y * W + x;
        if (lab[i] !== main.id || bg[i] || !bodyFn(...at(i))) continue;
        gc[x - main.minX]++;
        if (y > bottom) bottom = y; if (y < top) top = y;
      }
      let gmax = 0; for (const v of gc) gmax = Math.max(gmax, v);
      let mL = -1, mR = -1;
      for (let x = 0; x < gc.length; x++) if (gmax && gc[x] >= gmax * 0.3) { if (mL < 0) mL = x; mR = x; }
      if (mL < 0) { mL = 0; mR = gc.length - 1; top = main.minY; }
      bottom = main.maxY;   // la base es el borde inferior real del dibujo (contorno incluido)
      if (!icon) {
        // Sombra del piso pegada al cuerpo (Ámbar): bajo el contorno oscuro más bajo de cada columna, lo claro
        // y poco saturado se borra; la base pasa a ser ese contorno.
        let lowest = 0;
        for (let x = main.minX; x <= main.maxX; x++) {
          let yd = -1;
          for (let y = main.maxY; y >= main.minY; y--) { const i = y * W + x; if (lab[i] === main.id && !bg[i] && lum(...at(i)) < 110) { yd = y; break; } }
          if (yd < 0) continue;
          lowest = Math.max(lowest, yd);
          for (let y = yd + 2; y <= main.maxY; y++) {
            const i = y * W + x;
            if (lab[i] !== main.id) continue;
            const c = at(i);
            if (bg[i] || (lum(...c) > 140 && chroma(...c) < 80)) rgba[i * 4 + 3] = 0;
          }
        }
        if (lowest) bottom = lowest + 1;
      }
      cells.push({ r, k, set, minX, maxX, minY, maxY, ax: main.minX + (mL + mR) / 2, ay: bottom, bw: mR - mL + 1, topY: top, main });
    }
  }
  console.log(`${file}: ${W}×${H} · ${cells.length} cuadros`);
  return { W, H, px, rgba, lab, bg, cells, at };
}

function split(counts, len, parts) {
  const runs = [];
  let s = -1;
  for (let k = 0; k <= len; k++) {
    const on = k < len && counts[k] > 0;
    if (on && s < 0) s = k;
    if (!on && s >= 0) { if (k - s >= 8) runs.push([s, k - 1]); s = -1; }
  }
  while (runs.length > parts) {
    let bi = 0, bg = Infinity;
    for (let k = 0; k < runs.length - 1; k++) { const g = runs[k + 1][0] - runs[k][1]; if (g < bg) { bg = g; bi = k; } }
    runs.splice(bi, 2, [runs[bi][0], runs[bi + 1][1]]);
  }
  if (runs.length !== parts) return Array.from({ length: parts }, (_, k) => [Math.round((k * len) / parts), Math.round(((k + 1) * len) / parts) - 1]);
  return runs;
}

// Boca abierta (Ulti): núcleo de brillo más grande dentro del cuerpo, al frente y bajo los ojos
function mouthOf(S, c) {
  const { W, at, lab, bg } = S;
  const x0 = Math.round(c.ax - c.bw * 0.05), x1 = Math.round(c.ax + c.bw * 0.62);
  const y0 = Math.round(c.ay - c.bw * 0.8), y1 = Math.round(c.ay - c.bw * 0.08);
  const w = x1 - x0 + 1, h = y1 - y0 + 1, core = new Uint8Array(w * h);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = y * W + x;
    if (bg[i] || !c.set.has(lab[i])) continue;
    if (lum(...at(i)) > 228) core[(y - y0) * w + (x - x0)] = 1;
  }
  let best = null;
  const seen = new Uint8Array(core.length);
  for (let s0 = 0; s0 < core.length; s0++) {
    if (!core[s0] || seen[s0]) continue;
    const st = [s0]; seen[s0] = 1; let n = 0, sx = 0, sy = 0;
    while (st.length) {
      const p = st.pop(), x = p % w, y = (p / w) | 0; n++; sx += x; sy += y;
      for (const j of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1]) if (j >= 0 && core[j] && !seen[j]) { seen[j] = 1; st.push(j); }
    }
    if (n >= 40 && (!best || n > best.n)) best = { n, x: x0 + sx / n, y: y0 + sy / n };
  }
  return best;
}

async function crop(S, c, scale) {
  const w = c.maxX - c.minX + 1, h = c.maxY - c.minY + 1, buf = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (c.minY + y) * S.W + c.minX + x;
    if (c.set.has(S.lab[i])) S.rgba.copy(buf, (y * w + x) * 4, i * 4, i * 4 + 4);
  }
  const tw = Math.max(1, Math.round(w * scale)), th = Math.max(1, Math.round(h * scale));
  const img = await sharp(buf, { raw: { width: w, height: h, channels: 4 } }).resize(tw, th, { kernel: 'lanczos3' })
    .extend({ top: PAD, bottom: PAD, left: PAD, right: PAD, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  return {
    png: img, w: tw + PAD * 2, h: th + PAD * 2,
    anchorX: Math.round((c.ax - c.minX) * scale) + PAD, anchorY: Math.round((c.ay - c.minY) * scale) + PAD,
    top: Math.round((c.topY - c.ay) * scale), bw: Math.round(c.bw * scale),
  };
}

async function pack(name, items, MAXW = 2048, quality = 84) {
  let x = 0, y = 0, rowH = 0, atlasW = 0;
  for (const it of items) {
    if (x + it.w > MAXW) { x = 0; y += rowH + GAP; rowH = 0; }
    it.x = x; it.y = y; x += it.w + GAP; rowH = Math.max(rowH, it.h); atlasW = Math.max(atlasW, x);
  }
  const atlasH = y + rowH;
  const png = await sharp({ create: { width: atlasW, height: atlasH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(items.map((it) => ({ input: it.png, left: it.x, top: it.y }))).png().toBuffer();
  const webp = await sharp(png).webp({ quality, alphaQuality: 90, effort: 6, smartSubsample: true }).toBuffer();
  await writeFile(join(OUT, name + '.webp'), webp);
  console.log(`→ ${name} ${atlasW}×${atlasH} · ${(webp.length / 1024).toFixed(1)} KB`);
  return { png, w: atlasW, h: atlasH };
}
const meta = (it) => {
  const f = { x: it.x, y: it.y, w: it.w, h: it.h, anchorX: it.anchorX, anchorY: it.anchorY, top: it.top, bw: it.bw };
  if (it.mouthX !== undefined) { f.mouthX = it.mouthX; f.mouthY = it.mouthY; }
  return f;
};
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };

await mkdir(ICONS, { recursive: true });
const debug = [];

// =============================== 1. Formas Míticas (6 × 11) ===============================
const MYTHIC = ['galaxia_cosmica', 'obsidiana_forja', 'cristal_helado', 'fresa_glaseada', 'ambar_solar', 'espectro_neon'];
const COLS = ['idle', 'idle', 'idle', 'move', 'move', 'move', 'dash', 'dash', 'attack', 'hurt', 'rainbow'];
if (await exists(join(RAW, 'mythic-forms-sheet-raw.png'))) {
  const S = await segment('mythic-forms-sheet-raw.png', 6, 11);
  const k = REF_BW / median(S.cells.filter((c) => c.k === 0).map((c) => c.bw));
  const items = [];
  for (const c of S.cells) {
    const it = { ...(await crop(S, c, k)), id: MYTHIC[c.r], state: COLS[c.k] };
    if (c.k === 10) {
      const m = mouthOf(S, c);
      const mx = m ? m.x : c.ax + c.bw * 0.28, my = m ? m.y : c.ay - c.bw * 0.42;
      if (!m) console.warn(`  ⚠ ${it.id}: boca no detectada, posición por defecto`);
      it.mouthX = Math.round((mx - c.ax) * k); it.mouthY = Math.round((my - c.ay) * k);
    }
    items.push(it);
  }
  const A = await pack('mythic-forms-atlas', items);
  const M = { image: 'mythic-forms-atlas.webp', scale: 1, cols: COLS, costumes: {} };
  for (const it of items) (((M.costumes[it.id] ||= {})[it.state]) ||= []).push(meta(it));
  await writeFile(join(OUT, 'mythic-forms-atlas.json'), JSON.stringify(M));
  debug.push({ name: 'mythic-forms', A, items, label: (it) => `${it.id.split('_')[0]} ${it.state}` });
} else console.warn('⚠ falta raw-assets/mythic-forms-sheet-raw.png: sin Formas Míticas');

// =============================== 2. Disparo sin burbuja (3 × 3) ===============================
const PUFF = ['none', 'painter', 'cyber', 'wizard', 'king', 'crystal', 'seraph', 'astro', 'arkaden'];
if (await exists(join(RAW, 'kromi-shoot-puff-raw.png'))) {
  const S = await segment('kromi-shoot-puff-raw.png', 3, 3, { body: isMint });
  const k = REF_BW / median(S.cells.map((c) => c.bw));
  const items = [];
  for (const c of S.cells) items.push({ ...(await crop(S, c, k)), id: PUFF[c.r * 3 + c.k], state: 'puff' });
  const A = await pack('kromi-shoot-puff-atlas', items);
  // refBw: ancho de gelatina de referencia de la hoja (el del Kromi base) → escala igual que su disfraz
  const M = { image: 'kromi-shoot-puff-atlas.webp', refBw: items[0].bw, puff: {} };
  for (const it of items) M.puff[it.id] = meta(it);
  await writeFile(join(OUT, 'kromi-shoot-puff-atlas.json'), JSON.stringify(M));
  debug.push({ name: 'kromi-shoot-puff', A, items, label: (it) => it.id });
} else console.warn('⚠ falta raw-assets/kromi-shoot-puff-raw.png: el disparo usa el cuadro attack del atlas');

// =============================== 3. Íconos (WebP sueltos) ===============================
const ICON_SHEETS = [
  { file: 'ui-missions-icons-raw.png', rows: 2, cols: 4, ids: ['nav_wardrobe', 'nav_upgrades', 'nav_missions', 'nav_codex', 'mission_combat', 'mission_alchemy', 'mission_waves', 'nav_trails'] },
  { file: 'light-trails-icons-raw.png', rows: 2, cols: 3, ids: ['trail_cyan_comet', 'trail_stardust', 'trail_solar_fire', 'trail_neon_crystal', 'trail_cosmic_galaxy', 'trail_arkaden_prism'] },
];
for (const sh of ICON_SHEETS) {
  if (!(await exists(join(RAW, sh.file)))) { console.warn(`⚠ falta raw-assets/${sh.file}: esos íconos usan su respaldo (${sh.ids.join(', ')})`); continue; }
  const S = await segment(sh.file, sh.rows, sh.cols, { icon: true });
  const items = [];
  for (const c of S.cells) {
    const side = Math.max(c.maxX - c.minX + 1, c.maxY - c.minY + 1);
    const it = { ...(await crop(S, c, Math.min(1, ICON_SIDE / side))), id: sh.ids[c.r * sh.cols + c.k] };
    await sharp(it.png).webp({ quality: 88, alphaQuality: 92, effort: 6 }).toFile(join(ICONS, it.id + '.webp'));
    items.push(it);
  }
  const A = await pack('_tmp_icons', items, 1200);
  debug.push({ name: sh.file.replace('-raw.png', ''), A, items, label: (it) => it.id, icons: true });
  console.log(`→ ui-icons/: ${items.map((i) => i.id).join(', ')}`);
}
// el atlas temporal de íconos solo sirve para la hoja de verificación
await import('node:fs/promises').then((fs) => fs.rm(join(OUT, '_tmp_icons.webp'), { force: true }));

// =============================== 4. Ulti limpia: kromi-fluid-atlas solo con inhale/mouth ===============================
// Opción A retira el ciclo de movimiento fluido del jugador: se re-empaqueta el atlas existente conservando
// solo los 2 cuadros de la Ulti por aspecto (memoria y peso de descarga). Idempotente.
{
  const J = join(OUT, 'kromi-fluid-atlas.json');
  if (await exists(J)) {
    const fm = JSON.parse(await (await import('node:fs/promises')).readFile(J, 'utf8'));
    const extra = Object.values(fm.rows).some((r) => Object.keys(r).some((k) => k !== 'inhale' && k !== 'mouth'));
    if (extra) {
      const src = await sharp(join(OUT, 'kromi-fluid-atlas.webp')).ensureAlpha().png().toBuffer();
      const items = [];
      for (const [cos, rows] of Object.entries(fm.rows)) for (const st of ['inhale', 'mouth']) for (const f of rows[st] || []) {
        const png = await sharp(src).extract({ left: f.x, top: f.y, width: f.w, height: f.h }).png().toBuffer();
        items.push({ cos, st, f, png, w: f.w, h: f.h });
      }
      const A = await pack('kromi-fluid-atlas', items, 2048, 86);
      const M = { image: 'kromi-fluid-atlas.webp', refSide: fm.refSide, size: { w: A.w, h: A.h }, rows: {} };
      for (const it of items) (((M.rows[it.cos] ||= {})[it.st]) ||= []).push({ ...it.f, x: it.x, y: it.y });
      await writeFile(J, JSON.stringify(M));
      console.log(`  kromi-fluid-atlas: ${items.length} cuadros de Ulti (sin el ciclo de movimiento)`);
    } else console.log('  kromi-fluid-atlas: ya solo tiene la Ulti');
  }
}

// =============================== Hoja de verificación ===============================
{
  const totalW = Math.max(...debug.map((d) => d.A.w)), totalH = debug.reduce((s, d) => s + d.A.h + 24, 0);
  const CH = 12, chk = Buffer.alloc(totalW * totalH * 4);
  for (let y = 0; y < totalH; y++) for (let x = 0; x < totalW; x++) {
    const v = ((x / CH | 0) + (y / CH | 0)) % 2 ? 140 : 222, i = (y * totalW + x) * 4;
    chk[i] = v; chk[i + 1] = v; chk[i + 2] = v + 16; chk[i + 3] = 255;
  }
  const layers = [], svg = [`<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}">`];
  let oy = 0;
  for (const d of debug) {
    svg.push(`<text x="4" y="${oy + 17}" font-size="16" font-weight="bold" font-family="sans-serif" fill="#232136">${d.name}</text>`);
    oy += 24;
    layers.push({ input: d.A.png, left: 0, top: oy });
    for (const it of d.items) {
      const X = it.x, Y = it.y + oy;
      svg.push(`<rect x="${X + 0.5}" y="${Y + 0.5}" width="${it.w - 1}" height="${it.h - 1}" fill="none" stroke="#FF4D6D"/>`);
      if (!d.icons) {
        svg.push(`<line x1="${X + it.anchorX - it.bw / 2}" x2="${X + it.anchorX + it.bw / 2}" y1="${Y + it.anchorY}" y2="${Y + it.anchorY}" stroke="#29C5F6" stroke-width="2"/>`);
        svg.push(`<circle cx="${X + it.anchorX}" cy="${Y + it.anchorY}" r="3" fill="#29C5F6"/>`);
      }
      if (it.mouthX !== undefined) svg.push(`<circle cx="${X + it.anchorX + it.mouthX}" cy="${Y + it.anchorY + it.mouthY}" r="5" fill="none" stroke="#FFD23F" stroke-width="2.5"/>`);
      svg.push(`<text x="${X + 3}" y="${Y + 11}" font-size="10" font-family="sans-serif" fill="#232136">${d.label(it)}</text>`);
    }
    oy += d.A.h;
  }
  svg.push('</svg>');
  await sharp(chk, { raw: { width: totalW, height: totalH, channels: 4 } })
    .composite([...layers, { input: Buffer.from(svg.join('')), left: 0, top: 0 }]).png().toFile(DEBUG);
  console.log('Verificación:', DEBUG.replace(ROOT + '/', ''));
}
