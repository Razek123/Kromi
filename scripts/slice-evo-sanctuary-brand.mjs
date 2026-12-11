// Recorte de la marca ARKADEN GAMES + Evoluciones de carta + compañeros del Santuario Vivo.
//   npm run slice-evo-brand
// Entradas (raw-assets/, no versionado):
//   logo-arkaden-games-raw.png  → public/assets/sprites/logo-arkaden-games.webp (lado mayor ≤ 512)
//   evo-and-sanctuary-raw.png   → public/assets/sprites/extras/<id>.webp (hoja 2×4)
// Fondo: flood-fill desde los bordes exteriores. El contorno oscuro hace de muro, así que ojos, brillos y
// rellenos blancos internos nunca se perforan. Para los halos suaves (resplandores pintados sobre blanco)
// el píxel alcanzado no se borra de golpe: se le quita el blanco ("color a alfa"), así el brillo queda como
// luz semitransparente que funciona sobre fondos oscuros.
// Salida de control: raw-assets/debug-evo-sanctuary-brand-check.png (sobre damero).
import sharp from 'sharp';
import { mkdir, access } from 'node:fs/promises';

const RAW = 'raw-assets/';
const OUT = 'public/assets/sprites/';
const ROWS = [
  ['evo_electric_rain', 'evo_solar_comet', 'evo_prism_vortex', 'evo_immortal_heart'],
  ['npc_brush_elder', 'npc_mini_slimes', 'npc_prism_flower', 'npc_crystal_owl'],
];
const MAX_SIDE = { evo: 256, npc: 288 };

const exists = (p) => access(p).then(() => true, () => false);
const lum = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;

// Flood-fill 4-conexo desde el borde del rectángulo [x0,x1)×[y0,y1) sobre píxeles que cumplan ok(i)
function flood(W, x0, y0, x1, y1, ok) {
  const out = new Uint8Array(W * (y1 + 1)), q = new Int32Array((x1 - x0) * (y1 - y0) + 4);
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

// Quita el blanco de un píxel: alfa mínimo que reproduce el color sobre blanco (como el "color a alfa" de GIMP)
function unWhite(px, i, keepA) {
  const r = px[i], g = px[i + 1], b = px[i + 2];
  const a = Math.max(255 - r, 255 - g, 255 - b) / 255;
  if (a <= 0.02) { px[i + 3] = 0; return; }
  const k = 1 - a;
  px[i] = Math.round((r - 255 * k) / a); px[i + 1] = Math.round((g - 255 * k) / a); px[i + 2] = Math.round((b - 255 * k) / a);
  px[i + 3] = Math.round(Math.min(keepA, a * 255));
}

// ---------------------------------------------------------------- Logo
async function logo() {
  const src = RAW + 'logo-arkaden-games-raw.png';
  const { data: px, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, N = W * H;
  const corners = [0, W - 1, (H - 1) * W, N - 1].map((i) => px[i * 4 + 3]);
  const hasAlpha = corners.every((a) => a < 16);
  // Blanco de fondo: claro y sin color. Con alfa propio solo cuenta lo que ya es visible.
  const white = (i) => px[i * 4 + 3] > 16 && lum(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]) > 232 && Math.max(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]) - Math.min(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]) < 26;
  const passable = (i) => px[i * 4 + 3] <= 16 || white(i);
  let cleared = 0;
  if (!hasAlpha) {
    const bg = flood(W, 0, 0, W, H, white);
    for (let i = 0; i < N; i++) if (bg[i]) { unWhite(px, i * 4, 255); cleared++; }
  }
  // Triángulo interior de la "A": componente blanco/transparente encerrado más grande de la mitad
  // superior (el isotipo). Las letras de ARKADEN quedan más abajo y sus rellenos blancos no se tocan;
  // los brillos especulares son pequeños y no compiten con el triángulo por tamaño.
  const ext = flood(W, 0, 0, W, H, passable);
  const lab = new Int32Array(N), q = new Int32Array(N);
  let best = null, id = 0;
  for (let s = 0; s < N; s++) {
    if (lab[s] || ext[s] || !passable(s)) continue;
    id++;
    let qh = 0, qt = 0, cx = 0, cy = 0, minY = H;
    q[qt++] = s; lab[s] = id;
    while (qh < qt) {
      const i = q[qh++], x = i % W, y = (i / W) | 0;
      cx += x; cy += y; if (y < minY) minY = y;
      for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) {
        if (j >= 0 && !lab[j] && !ext[j] && passable(j)) { lab[j] = id; q[qt++] = j; }
      }
    }
    cy /= qt; cx /= qt;
    if (cy < H * 0.52 && Math.abs(cx - W / 2) < W * 0.2 && qt > N * 0.002 && (!best || qt > best.n)) best = { id, n: qt };
  }
  let tri = 0;
  if (best) for (let i = 0; i < N; i++) if (lab[i] === best.id && px[i * 4 + 3] > 0) { px[i * 4 + 3] = 0; tri++; }
  // Recorte al contenido visible (el PNG trae ruido de color bajo el alfa 0, así que se mide por alfa)
  let minX = W, minY = H, maxX = -1, maxY = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (px[(y * W + x) * 4 + 3] > 8) {
    if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  const P = 8;
  minX = Math.max(0, minX - P); minY = Math.max(0, minY - P); maxX = Math.min(W - 1, maxX + P); maxY = Math.min(H - 1, maxY + P);
  const out = await sharp(px, { raw: { width: W, height: H, channels: 4 } })
    .extract({ left: minX, top: minY, width: maxX - minX + 1, height: maxY - minY + 1 }).resize(512, 512, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 90, alphaQuality: 95, effort: 6 }).toBuffer();
  await sharp(out).toFile(OUT + 'logo-arkaden-games.webp');
  const m = await sharp(out).metadata();
  console.log(`logo: alfa ${hasAlpha ? 'propio' : 'por flood-fill'} (${cleared} px), triángulo ${best ? best.n : 0} px (${tri} hechos transparentes) → ${m.width}×${m.height}, ${(out.length / 1024).toFixed(1)} KB`);
  return out;
}

// ---------------------------------------------------------------- Hoja 2×4
// Cortes por el hueco más limpio entre bandas: perfil de píxeles "con tinta" (no casi blancos)
function cutAt(prof, from, to) {
  let best = from, bv = Infinity;
  for (let k = from; k < to; k++) { const v = prof[k - 2] + prof[k - 1] + prof[k] + prof[k + 1] + prof[k + 2]; if (v < bv) { bv = v; best = k; } }
  return best;
}

async function sheet() {
  const src = RAW + 'evo-and-sanctuary-raw.png';
  const { data: px, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  const ink = (i) => Math.min(px[i], px[i + 1], px[i + 2]) < 236;
  const rowP = new Float64Array(H), colP = [new Float64Array(W), new Float64Array(W)];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (ink((y * W + x) * 4)) rowP[y]++;
  const yMid = cutAt(rowP, Math.round(H * 0.4), Math.round(H * 0.6));
  const ys = [[0, yMid], [yMid, H]];
  for (let r = 0; r < 2; r++) for (let y = ys[r][0]; y < ys[r][1]; y++) for (let x = 0; x < W; x++) if (ink((y * W + x) * 4)) colP[r][x]++;
  const results = [];
  for (let r = 0; r < 2; r++) {
    const xs = [0];
    for (let c = 1; c < 4; c++) xs.push(cutAt(colP[r], Math.round(W * (c / 4 - 0.08)), Math.round(W * (c / 4 + 0.08))));
    xs.push(W);
    for (let c = 0; c < 4; c++) {
      const [x0, x1] = [xs[c], xs[c + 1]], [y0, y1] = ys[r];
      // Fondo y halos claros: todos los canales altos (blanco o pastel muy claro). Los colores saturados
      // y el contorno oscuro cortan el paso, así los brillos internos quedan protegidos.
      const pale = (i) => Math.min(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]) > (r === 0 ? 168 : 205) &&
        Math.max(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]) - Math.min(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]) < (r === 0 ? 88 : 40);
      const bg = flood(W, x0, y0, x1, y1, pale);
      const cw = x1 - x0, ch = y1 - y0, cell = Buffer.alloc(cw * ch * 4);
      let minX = cw, minY = ch, maxX = -1, maxY = -1;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const i = y * W + x, o = ((y - y0) * cw + (x - x0)) * 4;
        cell[o] = px[i * 4]; cell[o + 1] = px[i * 4 + 1]; cell[o + 2] = px[i * 4 + 2]; cell[o + 3] = 255;
        if (bg[i]) unWhite(cell, o, 255);
        if (cell[o + 3] > 10) { const lx = x - x0, ly = y - y0; if (lx < minX) minX = lx; if (lx > maxX) maxX = lx; if (ly < minY) minY = ly; if (ly > maxY) maxY = ly; }
      }
      const P = 6;
      minX = Math.max(0, minX - P); minY = Math.max(0, minY - P); maxX = Math.min(cw - 1, maxX + P); maxY = Math.min(ch - 1, maxY + P);
      const id = ROWS[r][c], side = MAX_SIDE[id.slice(0, 3)];
      const webp = await sharp(cell, { raw: { width: cw, height: ch, channels: 4 } })
        .extract({ left: minX, top: minY, width: maxX - minX + 1, height: maxY - minY + 1 })
        .resize(side, side, { fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 88, alphaQuality: 92, effort: 6 }).toBuffer();
      await sharp(webp).toFile(OUT + 'extras/' + id + '.webp');
      const m = await sharp(webp).metadata();
      console.log(`${id}: celda ${cw}×${ch} → ${m.width}×${m.height}, ${(webp.length / 1024).toFixed(1)} KB`);
      results.push({ id, webp, w: m.width, h: m.height });
    }
  }
  return results;
}

// ---------------------------------------------------------------- Control visual
async function debug(logoBuf, list) {
  const CW = 300, CH = 320, W = CW * 4, top = 540, H = top + CH * 2, CHK = 16;
  const chk = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    // Mitad superior del logo sobre obsidiana (como el splash); el resto sobre damero claro
    const dark = y < top && x >= W / 2;
    const v = ((x / CHK | 0) + (y / CHK | 0)) % 2 ? 205 : 245, i = (y * W + x) * 4;
    chk[i] = dark ? 0x16 : v; chk[i + 1] = dark ? 0x14 : v; chk[i + 2] = dark ? 0x26 : v; chk[i + 3] = 255;
  }
  const lm = await sharp(logoBuf).metadata();
  const comp = [
    { input: logoBuf, left: Math.round(W / 4 - lm.width / 2), top: 14 },
    { input: logoBuf, left: Math.round(3 * W / 4 - lm.width / 2), top: 14 },
  ];
  list.forEach((s, k) => {
    const c = k % 4, r = (k / 4) | 0;
    comp.push({ input: s.webp, left: c * CW + Math.round((CW - s.w) / 2), top: top + r * CH + Math.round((CH - 22 - s.h) / 2) });
  });
  const svg = [`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">`];
  list.forEach((s, k) => svg.push(`<text x="${(k % 4) * CW + 8}" y="${top + ((k / 4) | 0) * CH + CH - 8}" font-size="15" font-weight="bold" font-family="sans-serif" fill="#232136">${s.id}</text>`));
  svg.push('</svg>');
  comp.push({ input: Buffer.from(svg.join('')) });
  await sharp(chk, { raw: { width: W, height: H, channels: 4 } }).composite(comp).png().toFile(RAW + 'debug-evo-sanctuary-brand-check.png');
  console.log('control → ' + RAW + 'debug-evo-sanctuary-brand-check.png');
}

for (const f of ['logo-arkaden-games-raw.png', 'evo-and-sanctuary-raw.png']) {
  if (!(await exists(RAW + f))) { console.error(`Falta ${RAW + f}`); process.exit(1); }
}
await mkdir(OUT + 'extras', { recursive: true });
const lg = await logo();
const list = await sheet();
await debug(lg, list);
