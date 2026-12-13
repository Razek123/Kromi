// v1.0 · Recorte de la hoja de íconos de UI (2 filas × 4 columnas, fondo blanco sólido):
//   raw-assets/ui-missions-icons-raw.png →
//     public/assets/sprites/ui-icons/{nav_wardrobe,nav_upgrades,nav_missions,nav_codex,
//                                     mission_combat,mission_alchemy,mission_waves,nav_trails}.webp
//   raw-assets/debug-ui-icons-check.png (fondo gris cuadriculado para revisar bordes)
// Método: flood-fill del fondo SOLO desde el borde exterior (los reflejos blancos internos, palomitas y
// cristales no se perforan), antialias del contorno "desblanqueado", motas sueltas fuera, recorte al
// cuadrado centrado con margen uniforme y salida de 160 px.
// Uso: npm run slice-ui-icons
import sharp from 'sharp';
import { join } from 'node:path';

const RAW = 'raw-assets', OUT = 'public/assets/sprites/ui-icons';
const FILE = 'ui-missions-icons-raw.png';
const IDS = ['nav_wardrobe', 'nav_upgrades', 'nav_missions', 'nav_codex', 'mission_combat', 'mission_alchemy', 'mission_waves', 'nav_trails'];
const ROWS = 2, COLS = 4, SIDE = 160, MARGIN = 0.06, BG_D = 60, MIN_SPECK = 40;

const { data: px, info } = await sharp(join(RAW, FILE)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height, N = W * H;
const dist = (i) => 255 - Math.min(px[i * 3], px[i * 3 + 1], px[i * 3 + 2]);   // 0 = blanco puro
const nb = (i, fn) => { const x = i % W; if (x > 0) fn(i - 1); if (x < W - 1) fn(i + 1); if (i >= W) fn(i - W); if (i < N - W) fn(i + W); };
const q = new Int32Array(N);

// 1) Fondo exterior conectado al borde de la hoja
const bg = new Uint8Array(N);
let qh = 0, qt = 0;
const seed = (i) => { if (!bg[i] && dist(i) < BG_D) { bg[i] = 1; q[qt++] = i; } };
for (let x = 0; x < W; x++) { seed(x); seed((H - 1) * W + x); }
for (let y = 0; y < H; y++) { seed(y * W); seed(y * W + W - 1); }
while (qh < qt) nb(q[qh++], seed);

// 2) Distancia al dibujo (hasta 3 px): el antialias solo se conserva pegado al contorno
const near = new Uint8Array(N).fill(255);
qh = qt = 0;
for (let i = 0; i < N; i++) if (!bg[i]) { near[i] = 0; q[qt++] = i; }
while (qh < qt) { const i = q[qh++]; if (near[i] >= 3) continue; nb(i, (j) => { if (near[j] > near[i] + 1) { near[j] = near[i] + 1; q[qt++] = j; } }); }

const rgba = Buffer.alloc(N * 4);
for (let i = 0; i < N; i++) {
  let r = px[i * 3], g = px[i * 3 + 1], b = px[i * 3 + 2], a = 255;
  if (bg[i]) {
    a = near[i] > 2 ? 0 : Math.max(0, Math.min(255, Math.round(((dist(i) - 4) / (BG_D - 4)) * 255)));
    if (a > 0) { const k = 255 / a; r = 255 - (255 - r) * k; g = 255 - (255 - g) * k; b = 255 - (255 - b) * k; }   // desblanqueo
  }
  rgba[i * 4] = Math.max(0, Math.min(255, r)); rgba[i * 4 + 1] = Math.max(0, Math.min(255, g));
  rgba[i * 4 + 2] = Math.max(0, Math.min(255, b)); rgba[i * 4 + 3] = a;
}

// 3) Componentes; motas diminutas fuera
const lab = new Int32Array(N);
const comps = [null];
for (let s = 0; s < N; s++) {
  if (rgba[s * 4 + 3] < 16 || lab[s]) continue;
  const id = comps.length;
  let area = 0, sx = 0, sy = 0, minX = W, maxX = 0, minY = H, maxY = 0;
  qh = qt = 0; q[qt++] = s; lab[s] = id;
  while (qh < qt) {
    const i = q[qh++], x = i % W, y = (i / W) | 0;
    area++; sx += x; sy += y;
    if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
    nb(i, (j) => { if (!lab[j] && rgba[j * 4 + 3] >= 16) { lab[j] = id; q[qt++] = j; } });
  }
  comps.push({ id, area, cx: sx / area, cy: sy / area, minX, maxX, minY, maxY });
}
for (const c of comps) if (c && c.area < MIN_SPECK) for (let y = c.minY; y <= c.maxY; y++) for (let x = c.minX; x <= c.maxX; x++) { const i = y * W + x; if (lab[i] === c.id) rgba[i * 4 + 3] = 0; }

// 4) Celdas por centro de cada componente (rejilla uniforme 2×4) → recorte cuadrado centrado
const cw = W / COLS, ch = H / ROWS;
const tiles = [];
for (let r = 0; r < ROWS; r++) for (let k = 0; k < COLS; k++) {
  const own = comps.filter((c) => c && c.area >= MIN_SPECK && Math.floor(c.cx / cw) === k && Math.floor(c.cy / ch) === r);
  if (!own.length) throw new Error(`celda vacía fila ${r} col ${k}`);
  const ids = new Set(own.map((c) => c.id));
  let minX = W, maxX = 0, minY = H, maxY = 0;
  for (const c of own) { minX = Math.min(minX, c.minX); maxX = Math.max(maxX, c.maxX); minY = Math.min(minY, c.minY); maxY = Math.max(maxY, c.maxY); }
  const bw = maxX - minX + 1, bh = maxY - minY + 1, core = Math.max(bw, bh);
  const side = Math.ceil(core / (1 - 2 * MARGIN));
  const ox = Math.round(minX - (side - bw) / 2), oy = Math.round(minY - (side - bh) / 2);
  const buf = Buffer.alloc(side * side * 4);
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    const sx = ox + x, sy = oy + y;
    if (sx < 0 || sy < 0 || sx >= W || sy >= H) continue;
    const i = sy * W + sx;
    if (!ids.has(lab[i])) continue;   // solo lo de esta celda (nada de la vecina)
    rgba.copy(buf, (y * side + x) * 4, i * 4, i * 4 + 4);
  }
  const id = IDS[r * COLS + k];
  const img = sharp(buf, { raw: { width: side, height: side, channels: 4 } }).resize(SIDE, SIDE, { kernel: 'lanczos3' });
  const png = await img.clone().png().toBuffer();
  await img.webp({ quality: 90, alphaQuality: 95, effort: 6 }).toFile(join(OUT, id + '.webp'));
  tiles.push({ id, png, src: `${bw}×${bh}` });
  console.log(`✓ ui-icons/${id}.webp  (dibujo ${bw}×${bh} → ${SIDE}×${SIDE})`);
}

// 5) Hoja de verificación: cada ícono a tamaño real y ×2 sobre cuadriculado gris
const T = 360, LBL = 34, DW = COLS * T, DH = ROWS * (T + LBL);
const cb = Buffer.alloc(DW * DH * 3);
for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) { const v = ((x >> 4) + (y >> 4)) & 1 ? 150 : 190; cb.fill(v, (y * DW + x) * 3, (y * DW + x) * 3 + 3); }
const layers = [];
tiles.forEach((t, n) => {
  const x0 = (n % COLS) * T, y0 = Math.floor(n / COLS) * (T + LBL);
  layers.push({ input: t.png, left: x0 + 12, top: y0 + 12 });
});
const big = await Promise.all(tiles.map((t) => sharp(t.png).resize(SIDE * 1.15 | 0, SIDE * 1.15 | 0, { kernel: 'nearest' }).png().toBuffer()));
tiles.forEach((t, n) => {
  const x0 = (n % COLS) * T, y0 = Math.floor(n / COLS) * (T + LBL);
  layers.push({ input: big[n], left: x0 + T - (SIDE * 1.15 | 0) - 8, top: y0 + T - (SIDE * 1.15 | 0) - 8 });
  const svg = `<svg width="${T}" height="${LBL}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#232136"/><text x="10" y="23" font-family="sans-serif" font-size="18" font-weight="bold" fill="#fff">${t.id}.webp · ${t.src}</text></svg>`;
  layers.push({ input: Buffer.from(svg), left: x0, top: y0 + T });
});
await sharp(cb, { raw: { width: DW, height: DH, channels: 3 } }).composite(layers).png().toFile(join(RAW, 'debug-ui-icons-check.png'));
console.log('→ raw-assets/debug-ui-icons-check.png');
