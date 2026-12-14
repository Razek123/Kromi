// Recortador compartido de hojas de íconos (fondo blanco sólido, rejilla filas × columnas, sin texto).
// Flood-fill del fondo SOLO desde el borde exterior: los brillos blancos internos (cristales, orbes, focos,
// palomitas) no se perforan. El antialias del contorno se "desblanquea"; con glow: true, los halos de color
// (orbe, foco) se conservan como transparencia suave en vez de cortarse en seco. Cada ícono sale en un
// cuadrado centrado con margen uniforme. También arma una hoja de verificación sobre cuadriculado gris.
import sharp from 'sharp';
import { join } from 'node:path';

const chroma = (r, g, b) => Math.max(r, g, b) - Math.min(r, g, b);

// trimH: en vez de un cuadrado, sale el recorte justo del dibujo escalado a esa altura (sprites con pivote
// abajo-al-centro: pilares, rompibles y arcos de puerta). La sombra gris del piso no se conserva.
export async function sliceIconSheet({ file, ids, rows, cols, outDir, debugPath = null, side = 160, margin = 0.06, bgD = 60, minSpeck = 40, glow = false, trimH = 0 }) {
  const { data: px, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, N = W * H;
  const dist = (i) => 255 - Math.min(px[i * 3], px[i * 3 + 1], px[i * 3 + 2]);   // 0 = blanco puro
  const nb = (i, fn) => { const x = i % W; if (x > 0) fn(i - 1); if (x < W - 1) fn(i + 1); if (i >= W) fn(i - W); if (i < N - W) fn(i + W); };
  const q = new Int32Array(N);
  // 1) Fondo exterior conectado al borde
  const bg = new Uint8Array(N);
  let qh = 0, qt = 0;
  const seed = (i) => { if (!bg[i] && dist(i) < bgD) { bg[i] = 1; q[qt++] = i; } };
  for (let x = 0; x < W; x++) { seed(x); seed((H - 1) * W + x); }
  for (let y = 0; y < H; y++) { seed(y * W); seed(y * W + W - 1); }
  while (qh < qt) nb(q[qh++], seed);
  // 2) Distancia al dibujo (hasta 3 px)
  const near = new Uint8Array(N).fill(255);
  qh = qt = 0;
  for (let i = 0; i < N; i++) if (!bg[i]) { near[i] = 0; q[qt++] = i; }
  while (qh < qt) { const i = q[qh++]; if (near[i] >= 3) continue; nb(i, (j) => { if (near[j] > near[i] + 1) { near[j] = near[i] + 1; q[qt++] = j; } }); }
  const rgba = Buffer.alloc(N * 4);
  for (let i = 0; i < N; i++) {
    let r = px[i * 3], g = px[i * 3 + 1], b = px[i * 3 + 2], a = 255;
    if (bg[i]) {
      const keep = near[i] <= 2 || (glow && chroma(r, g, b) > 16);
      a = keep ? Math.max(0, Math.min(255, Math.round(((dist(i) - 4) / (bgD - 4)) * 255))) : 0;
      if (a > 0) { const k = 255 / a; r = 255 - (255 - r) * k; g = 255 - (255 - g) * k; b = 255 - (255 - b) * k; }
    }
    rgba[i * 4] = Math.max(0, Math.min(255, r)); rgba[i * 4 + 1] = Math.max(0, Math.min(255, g));
    rgba[i * 4 + 2] = Math.max(0, Math.min(255, b)); rgba[i * 4 + 3] = a;
  }
  // 3) Componentes; motas diminutas fuera
  const lab = new Int32Array(N), comps = [null];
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
  // 4) Celdas (rejilla uniforme por el centro de cada componente) → cuadrado centrado
  const cw = W / cols, ch = H / rows, tiles = [];
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
    let own = comps.filter((c) => c && c.area >= minSpeck && Math.floor(c.cx / cw) === k && Math.floor(c.cy / ch) === r);
    if (!own.length) throw new Error(`${file}: celda vacía fila ${r} col ${k}`);
    if (trimH) {   // sprites recortados: fuera las piezas sueltas lejos del dibujo principal (ensanchan el recorte)
      const M = own.reduce((a, c) => (c.area > a.area ? c : a));
      const gap = (c) => Math.max(0, M.minX - c.maxX, c.minX - M.maxX, M.minY - c.maxY, c.minY - M.maxY);
      own = own.filter((c) => gap(c) <= 40);
    }
    const set = new Set(own.map((c) => c.id));
    let minX = W, maxX = 0, minY = H, maxY = 0;
    for (const c of own) { minX = Math.min(minX, c.minX); maxX = Math.max(maxX, c.maxX); minY = Math.min(minY, c.minY); maxY = Math.max(maxY, c.maxY); }
    const bw = maxX - minX + 1, bh = maxY - minY + 1;
    if (trimH) {
      const buf = Buffer.alloc(bw * bh * 4);
      for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
        const i = (minY + y) * W + minX + x;
        if (set.has(lab[i])) rgba.copy(buf, (y * bw + x) * 4, i * 4, i * 4 + 4);
      }
      const id = ids[r * cols + k], h = Math.min(trimH, bh), w = Math.max(1, Math.round((bw * h) / bh));
      const img = sharp(buf, { raw: { width: bw, height: bh, channels: 4 } }).resize(w, h, { kernel: 'lanczos3' });
      const sq = Math.max(w, h);
      const png = await img.clone().resize(sq, sq, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
      await img.webp({ quality: 90, alphaQuality: 95, effort: 6 }).toFile(join(outDir, id + '.webp'));
      tiles.push({ id, png, src: `${bw}×${bh}→${w}×${h}`, side: sq });
      console.log(`✓ ${outDir.split('/').pop()}/${id}.webp  (dibujo ${bw}×${bh} → ${w}×${h})`);
      continue;
    }
    const S = Math.ceil(Math.max(bw, bh) / (1 - 2 * margin));
    const ox = Math.round(minX - (S - bw) / 2), oy = Math.round(minY - (S - bh) / 2);
    const buf = Buffer.alloc(S * S * 4);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const sx = ox + x, sy = oy + y;
      if (sx < 0 || sy < 0 || sx >= W || sy >= H) continue;
      const i = sy * W + sx;
      if (set.has(lab[i])) rgba.copy(buf, (y * S + x) * 4, i * 4, i * 4 + 4);
    }
    const id = ids[r * cols + k];
    const img = sharp(buf, { raw: { width: S, height: S, channels: 4 } }).resize(side, side, { kernel: 'lanczos3' });
    const png = await img.clone().png().toBuffer();
    await img.webp({ quality: 90, alphaQuality: 95, effort: 6 }).toFile(join(outDir, id + '.webp'));
    tiles.push({ id, png, src: `${bw}×${bh}` });
    console.log(`✓ ${outDir.split('/').pop()}/${id}.webp  (dibujo ${bw}×${bh} → ${side}×${side})`);
  }
  if (debugPath) await debugSheet(tiles, cols, trimH ? Math.max(...tiles.map((t) => t.side)) : side, debugPath);
  return tiles;
}

// Hoja de verificación: cada ícono a tamaño real y ampliado sobre cuadriculado gris, con su nombre
export async function debugSheet(tiles, cols, side, path) {
  const rows = Math.ceil(tiles.length / cols), T = 360, LBL = 34, DW = cols * T, DH = rows * (T + LBL);
  const cb = Buffer.alloc(DW * DH * 3);
  for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) { const v = ((x >> 4) + (y >> 4)) & 1 ? 150 : 190; cb.fill(v, (y * DW + x) * 3, (y * DW + x) * 3 + 3); }
  const B = Math.min((side * 1.15) | 0, T - 20), solo = side >= 180, layers = [];   // sprites grandes: solo la copia ampliada
  const big = await Promise.all(tiles.map((t) => sharp(t.png).resize(B, B, { kernel: 'nearest' }).png().toBuffer()));
  tiles.forEach((t, n) => {
    const x0 = (n % cols) * T, y0 = Math.floor(n / cols) * (T + LBL);
    if (!solo) layers.push({ input: t.png, left: x0 + 12, top: y0 + 12 });
    layers.push({ input: big[n], left: x0 + T - B - 8, top: y0 + T - B - 8 });
    const svg = `<svg width="${T}" height="${LBL}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#232136"/><text x="10" y="23" font-family="sans-serif" font-size="17" font-weight="bold" fill="#fff">${t.id}.webp · ${t.src}</text></svg>`;
    layers.push({ input: Buffer.from(svg), left: x0, top: y0 + T });
  });
  await sharp(cb, { raw: { width: DW, height: DH, channels: 3 } }).composite(layers).png().toFile(path);
  console.log('→ ' + path);
}
