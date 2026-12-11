// Temporada 0 (Pase de Batalla), Tienda de Gemas Prisma, Medallas de Rango y disfraces de Temporada.
//   npm run slice-season
// Entradas (raw-assets/, no versionado; fondo blanco sólido, sin texto ni rejilla):
//   battlepass-shop-ranks-raw.png  hoja 3×4 → public/assets/sprites/season/<id>.webp (12 íconos)
//   season-astro-raw.png           hoja 3×4 del disfraz integral Astro Prisma
//   season-arkaden-raw.png         hoja 3×4 del disfraz integral Campeón Arkaden
//     cuadros en orden de lectura: 0–2 idle · 3–5 move · 6–7 dash · 8 attack · 9 hurt · 10 rainbow · 11 portrait
//   → public/assets/sprites/season-costumes-atlas.webp + .json ({ costumes: { astro: { idle: [..], … } } })
//   → public/assets/sprites/costumes/portrait_<id>.webp (retrato del Vestidor, sale del cuadro 11)
// Fondo: flood-fill desde el borde de cada celda por píxeles claros y casi sin color. El contorno oscuro
// hace de muro: brillos, ojos, cristales y el interior del casco nunca se perforan. Lo alcanzado no se
// borra de golpe: se le quita el blanco ("color a alfa"), así destellos y estelas suaves quedan como luz
// semitransparente. Pivote de los disfraces: inferior-centro de la gelatina (como slice-kromi-costumes).
// Control visual: raw-assets/debug-season-check.png (sobre damero).
import sharp from 'sharp';
import { mkdir, access, writeFile } from 'node:fs/promises';
import { hue, chroma, lum } from './lib/slice-core.mjs';

const RAW = 'raw-assets/';
const OUT = 'public/assets/sprites/';
const ICONS = [
  ['season_shield', 'season_vip_ticket', 'season_chest', 'season_crown'],
  ['gem_pack_1', 'gem_pack_2', 'gem_pack_3', 'gem_pack_4'],
  ['rank_1_aprendiz', 'rank_2_alquimista', 'rank_3_maestro', 'rank_4_leyenda'],
];
const ICON_SIDE = 224;
const SKINS = [['astro', 'season-astro-raw.png'], ['arkaden', 'season-arkaden-raw.png']];
const STATE_OF = ['idle', 'idle', 'idle', 'move', 'move', 'move', 'dash', 'dash', 'attack', 'hurt', 'rainbow', 'portrait'];
const FRAME_H = 196;      // alto máximo de un cuadro en el atlas (como kromi-costumes-atlas)
const PORTRAIT_SIDE = 256;
const PAD = 3, GAP = 2;

const exists = (p) => access(p).then(() => true, () => false);

// Flood-fill 4-conexo desde el borde del rectángulo [x0,x1)×[y0,y1)
function flood(W, x0, y0, x1, y1, ok) {
  const out = new Uint8Array(W * y1), q = new Int32Array((x1 - x0) * (y1 - y0) + 4);
  let qh = 0, qt = 0;
  const seed = (x, y) => { const i = y * W + x; if (!out[i] && ok(i)) { out[i] = 1; q[qt++] = i; } };
  for (let x = x0; x < x1; x++) { seed(x, y0); seed(x, y1 - 1); }
  for (let y = y0; y < y1; y++) { seed(x0, y); seed(x1 - 1, y); }
  while (qh < qt) {
    const i = q[qh++], x = i % W, y = (i / W) | 0;
    if (x > x0) seed(x - 1, y);
    if (x < x1 - 1) seed(x + 1, y);
    if (y > y0) seed(x, y - 1);
    if (y < y1 - 1) seed(x, y + 1);
  }
  return out;
}
// "Color a alfa": alfa mínimo que reproduce el color sobre blanco
function unWhite(px, o) {
  const r = px[o], g = px[o + 1], b = px[o + 2];
  const a = Math.max(255 - r, 255 - g, 255 - b) / 255;
  if (a <= 0.03) { px[o + 3] = 0; return; }
  const k = 1 - a;
  px[o] = Math.round((r - 255 * k) / a); px[o + 1] = Math.round((g - 255 * k) / a); px[o + 2] = Math.round((b - 255 * k) / a);
  px[o + 3] = Math.round(a * 255);
}
// Corte por el hueco más limpio del perfil de tinta, cerca de la fracción esperada
function cutAt(prof, from, to) {
  let best = from, bv = Infinity;
  for (let k = from; k < to; k++) { const v = prof[k - 2] + prof[k - 1] + prof[k] + prof[k + 1] + prof[k + 2]; if (v < bv) { bv = v; best = k; } }
  return best;
}
// Rejilla 3×4 por los huecos más limpios (filas globales; columnas por fila)
function grid(px, W, H) {
  const ink = (i) => Math.min(px[i], px[i + 1], px[i + 2]) < 232;
  const rowP = new Float64Array(H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (ink((y * W + x) * 4)) rowP[y]++;
  const ys = [0, cutAt(rowP, Math.round(H * 0.26), Math.round(H * 0.40)), cutAt(rowP, Math.round(H * 0.60), Math.round(H * 0.73)), H];
  const cells = [];
  for (let r = 0; r < 3; r++) {
    const colP = new Float64Array(W);
    for (let y = ys[r]; y < ys[r + 1]; y++) for (let x = 0; x < W; x++) if (ink((y * W + x) * 4)) colP[x]++;
    const xs = [0];
    for (let c = 1; c < 4; c++) xs.push(cutAt(colP, Math.round(W * (c / 4 - 0.07)), Math.round(W * (c / 4 + 0.07))));
    xs.push(W);
    for (let c = 0; c < 4; c++) cells.push({ r, c, x0: xs[c], x1: xs[c + 1], y0: ys[r], y1: ys[r + 1] });
  }
  return cells;
}
// Celda → buffer RGBA con fondo quitado + caja del contenido visible
function cutCell(px, W, cell, pale) {
  const { x0, x1, y0, y1 } = cell;
  const bg = flood(W, x0, y0, x1, y1, (i) => pale(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]));
  const cw = x1 - x0, ch = y1 - y0, buf = Buffer.alloc(cw * ch * 4);
  let minX = cw, minY = ch, maxX = -1, maxY = -1;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = y * W + x, o = ((y - y0) * cw + (x - x0)) * 4;
    buf[o] = px[i * 4]; buf[o + 1] = px[i * 4 + 1]; buf[o + 2] = px[i * 4 + 2]; buf[o + 3] = 255;
    if (bg[i]) unWhite(buf, o);
  }
  // Motas sueltas de JPEG (componentes diminutos y casi transparentes) fuera
  despeckle(buf, cw, ch);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (buf[(y * cw + x) * 4 + 3] > 12) {
    if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  return { buf, cw, ch, minX, minY, maxX, maxY };
}
function despeckle(buf, W, H) {
  const N = W * H, lab = new Int32Array(N), q = new Int32Array(N);
  let id = 0;
  for (let s = 0; s < N; s++) {
    if (lab[s] || buf[s * 4 + 3] <= 12) continue;
    id++;
    let qh = 0, qt = 0, amax = 0;
    q[qt++] = s; lab[s] = id;
    while (qh < qt) {
      const i = q[qh++], x = i % W;
      amax = Math.max(amax, buf[i * 4 + 3]);
      for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) {
        if (j >= 0 && j < N && !lab[j] && buf[j * 4 + 3] > 12) { lab[j] = id; q[qt++] = j; }
      }
    }
    if (qt < 30 || (qt < 400 && amax < 90)) for (let k = 0; k < qt; k++) buf[q[k] * 4 + 3] = 0;
  }
}
const sub = (c, P = 6) => {
  const l = Math.max(0, c.minX - P), t = Math.max(0, c.minY - P);
  return { left: l, top: t, width: Math.min(c.cw - 1, c.maxX + P) - l + 1, height: Math.min(c.ch - 1, c.maxY + P) - t + 1 };
};

// ---------------------------------------------------------------- 12 íconos
async function icons() {
  const { data: px, info } = await sharp(RAW + 'battlepass-shop-ranks-raw.png').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width;
  // Fondo y halos muy claros (el resplandor celeste del cofre queda como luz semitransparente)
  const pale = (r, g, b) => Math.min(r, g, b) > 214 && chroma(r, g, b) < 42;
  const out = [];
  for (const cell of grid(px, W, info.height)) {
    const id = ICONS[cell.r][cell.c];
    const c = cutCell(px, W, cell, pale);
    const webp = await sharp(c.buf, { raw: { width: c.cw, height: c.ch, channels: 4 } }).extract(sub(c))
      .resize(ICON_SIDE, ICON_SIDE, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 88, alphaQuality: 92, effort: 6 }).toBuffer();
    await writeFile(OUT + 'season/' + id + '.webp', webp);
    const m = await sharp(webp).metadata();
    console.log(`  ${id.padEnd(18)} ${m.width}×${m.height} · ${(webp.length / 1024).toFixed(1)} KB`);
    out.push({ id, webp, w: m.width, h: m.height });
  }
  return out;
}

// ---------------------------------------------------------------- Disfraces de Temporada
const isBody = (r, g, b) => { const h = hue(r, g, b); return chroma(r, g, b) > 45 && h > 105 && h < 190 && lum(r, g, b) > 70; };

async function skin(name, file) {
  const { data: px, info } = await sharp(RAW + file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width;
  // Solo el blanco del papel: el cristal del casco (celeste pálido) lo protege su contorno azul
  const pale = (r, g, b) => Math.min(r, g, b) > 222 && chroma(r, g, b) < 30;
  const frames = [];
  for (const cell of grid(px, W, info.height)) {
    const c = cutCell(px, W, cell, pale);
    // Gelatina: columnas con ≥30 % del máximo de píxeles verdes → centro y ancho; base = verde más bajo
    const gc = new Int32Array(c.cw);
    for (let y = 0; y < c.ch; y++) for (let x = 0; x < c.cw; x++) {
      const o = (y * c.cw + x) * 4;
      if (c.buf[o + 3] > 200 && isBody(c.buf[o], c.buf[o + 1], c.buf[o + 2])) gc[x]++;
    }
    const gmax = Math.max(...gc);
    let mL = -1, mR = -1;
    for (let x = 0; x < c.cw; x++) if (gc[x] >= gmax * 0.3) { if (mL < 0) mL = x; mR = x; }
    let bottom = 0, topY = c.ch;
    for (let y = 0; y < c.ch; y++) for (let x = mL; x <= mR; x++) {
      const o = (y * c.cw + x) * 4;
      if (c.buf[o + 3] > 200 && isBody(c.buf[o], c.buf[o + 1], c.buf[o + 2])) { if (y > bottom) bottom = y; if (y < topY) topY = y; }
    }
    frames.push({ ...c, row: cell.r, k: frames.length, ax: (mL + mR) / 2, bw: mR - mL + 1, bottom, topY });
  }
  // Línea de suelo por fila de la hoja: mediana de las bases (el cuadro en el aire conserva su salto)
  for (let r = 0; r < 3; r++) {
    const fr = frames.filter((f) => f.row === r && f.k < 11), b = fr.map((f) => f.bottom).sort((a, z) => a - z);
    const ground = b[b.length >> 1];
    for (const f of fr) f.ay = Math.max(f.bottom, ground) + 4;
  }
  frames[11].ay = frames[11].bottom + 4;
  return frames;
}

async function skins() {
  const all = {};
  for (const [name, file] of SKINS) all[name] = await skin(name, file);
  let hMax = 0;
  for (const list of Object.values(all)) for (const f of list) hMax = Math.max(hMax, f.maxY - f.minY + 1);
  const S = Math.min(1, (FRAME_H - PAD * 2) / hMax);
  const layers = [], meta = { image: 'season-costumes-atlas.webp', scale: +S.toFixed(4), cols: STATE_OF, costumes: {} };
  let y0 = 0, atlasW = 0;
  const portraits = [];
  for (const [name, list] of Object.entries(all)) {
    let x0 = 0, rowH = 0;
    meta.costumes[name] = {};
    for (const f of list) {
      const sw = f.maxX - f.minX + 1, sh = f.maxY - f.minY + 1;
      const crop = await sharp(f.buf, { raw: { width: f.cw, height: f.ch, channels: 4 } })
        .extract({ left: f.minX, top: f.minY, width: sw, height: sh }).png().toBuffer();
      const tw = Math.max(1, Math.round(sw * S)), th = Math.max(1, Math.round(sh * S));
      const small = await sharp(crop).resize(tw, th, { kernel: 'lanczos3' }).png().toBuffer();
      const w = tw + PAD * 2, h = th + PAD * 2;
      layers.push({ input: small, left: x0 + PAD, top: y0 + PAD });
      (meta.costumes[name][STATE_OF[f.k]] ||= []).push({
        x: x0, y: y0, w, h,
        anchorX: Math.round((f.ax - f.minX) * S) + PAD, anchorY: Math.round((f.ay - f.minY) * S) + PAD,
        top: Math.round((f.topY - f.ay) * S), bw: Math.round(f.bw * S),
      });
      x0 += w + GAP; rowH = Math.max(rowH, h);
      if (f.k === 11) {   // retrato del Vestidor a mayor resolución
        const pw = await sharp(f.buf, { raw: { width: f.cw, height: f.ch, channels: 4 } }).extract(sub(f, 4))
          .resize(PORTRAIT_SIDE, PORTRAIT_SIDE, { fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 86, alphaQuality: 90, effort: 6 }).toBuffer();
        await writeFile(OUT + `costumes/portrait_${name}.webp`, pw);
        portraits.push({ id: 'portrait_' + name, webp: pw, ...(await sharp(pw).metadata()) });
      }
    }
    atlasW = Math.max(atlasW, x0);
    y0 += rowH + GAP;
  }
  const atlasPng = await sharp({ create: { width: atlasW, height: y0, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(layers).png().toBuffer();
  const webp = await sharp(atlasPng).webp({ quality: 80, alphaQuality: 88, effort: 6, smartSubsample: true }).toBuffer();
  meta.size = { w: atlasW, h: y0 };
  await writeFile(OUT + 'season-costumes-atlas.webp', webp);
  await writeFile(OUT + 'season-costumes-atlas.json', JSON.stringify(meta));
  console.log(`  atlas ${atlasW}×${y0} · escala ${S.toFixed(3)} · ${(webp.length / 1024).toFixed(1)} KB`);
  for (const [name, list] of Object.entries(all)) console.log(`  ${name.padEnd(8)} ` + list.map((f) => `${f.maxX - f.minX + 1}×${f.maxY - f.minY + 1}`).join(' '));
  return { atlasPng, meta, atlasW, atlasH: y0, portraits };
}

// ---------------------------------------------------------------- Control visual
async function debug(iconList, sk) {
  const CW = 260, CH = 270, top = CH * 3 + 10, W = Math.max(CW * 4, sk.atlasW + 20), H = top + sk.atlasH + 30 + 290, CHK = 14;
  const chk = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = ((x / CHK | 0) + (y / CHK | 0)) % 2 ? 200 : 242, i = (y * W + x) * 4;
    // Fila de medallas sobre obsidiana, para ver los bordes sobre fondo oscuro
    const dark = y >= CH * 2 && y < CH * 3;
    chk[i] = dark ? 0x16 : v; chk[i + 1] = dark ? 0x14 : v; chk[i + 2] = dark ? 0x26 : v + 8; chk[i + 3] = 255;
  }
  const comp = [];
  iconList.forEach((s, k) => {
    const c = k % 4, r = (k / 4) | 0;
    comp.push({ input: s.webp, left: c * CW + Math.round((CW - s.w) / 2), top: r * CH + Math.round((CH - 24 - s.h) / 2) });
  });
  comp.push({ input: sk.atlasPng, left: 10, top: top + 20 });
  sk.portraits.forEach((p, k) => comp.push({ input: p.webp, left: 10 + k * 280, top: top + sk.atlasH + 30 }));
  const svg = [`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">`];
  iconList.forEach((s, k) => svg.push(`<text x="${(k % 4) * CW + 8}" y="${((k / 4) | 0) * CH + CH - 8}" font-size="14" font-weight="bold" font-family="sans-serif" fill="${k >= 8 ? '#fff' : '#232136'}">${s.id}</text>`));
  for (const [name, states] of Object.entries(sk.meta.costumes)) for (const [st, list] of Object.entries(states)) for (const [k, f] of list.entries()) {
    const X = 10 + f.x, Y = top + 20 + f.y;
    svg.push(`<rect x="${X + 0.5}" y="${Y + 0.5}" width="${f.w - 1}" height="${f.h - 1}" fill="none" stroke="#FF4D6D"/>`);
    svg.push(`<line x1="${X + f.anchorX - f.bw / 2}" x2="${X + f.anchorX + f.bw / 2}" y1="${Y + f.anchorY}" y2="${Y + f.anchorY}" stroke="#29C5F6" stroke-width="2"/>`);
    svg.push(`<circle cx="${X + f.anchorX}" cy="${Y + f.anchorY}" r="3" fill="#29C5F6"/>`);
    svg.push(`<text x="${X + 3}" y="${Y + 11}" font-size="10" font-family="sans-serif" fill="#232136">${name} ${st}${list.length > 1 ? ' ' + (k + 1) : ''}</text>`);
  }
  svg.push('</svg>');
  comp.push({ input: Buffer.from(svg.join('')) });
  await sharp(chk, { raw: { width: W, height: H, channels: 4 } }).composite(comp).png().toFile(RAW + 'debug-season-check.png');
  console.log('control → ' + RAW + 'debug-season-check.png');
}

for (const f of ['battlepass-shop-ranks-raw.png', ...SKINS.map((s) => s[1])]) {
  if (!(await exists(RAW + f))) { console.error(`Falta ${RAW + f}`); process.exit(1); }
}
await mkdir(OUT + 'season', { recursive: true });
await mkdir(OUT + 'costumes', { recursive: true });
console.log('Íconos de Temporada, Tienda y Rangos:');
const list = await icons();
console.log('Disfraces de Temporada:');
const sk = await skins();
await debug(list, sk);
