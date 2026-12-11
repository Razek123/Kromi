// Núcleo compartido para recortar hojas de animación → atlas WebP + JSON (lo usan slice-kromi y
// slice-enemies). Algoritmo:
//  1. Fondo: flood-fill desde los bordes sobre píxeles "de fondo" (claros y poco saturados). El contorno
//     oscuro del personaje hace de muro: nunca se perforan los blancos internos (ojos, brillos).
//  2. Componentes conectados → se descartan motas; cada fila se parte en N frames por los N−1 huecos de
//     columna más anchos (las gotitas sueltas quedan con su frame).
//  3. Recorte opcional de efectos pintados (proyectiles, chorros) por columnas de "cuerpo" y/o soltando
//     las piezas que no tocan al cuerpo.
//  4. Pivote inferior-centro del cuerpo, celdas consistentes por estado, escala uniforme y borde suave.
import sharp from 'sharp';
import { writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';

export function hue(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (!d) return 0;
  const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}
export const chroma = (r, g, b) => Math.max(r, g, b) - Math.min(r, g, b);
export const lum = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;

function splitBy(counts, from, to, parts, minRun) {
  // Tramos con contenido separados por huecos; si sobran, se unen por los huecos más angostos
  const runs = [];
  let s = -1;
  for (let k = from; k <= to; k++) {
    const on = k < to && counts[k] > 0;
    if (on && s < 0) s = k;
    if (!on && s >= 0) { if (k - s >= minRun) runs.push([s, k - 1]); s = -1; }
  }
  while (runs.length > parts) {
    let bi = 0, bg = Infinity;
    for (let k = 0; k < runs.length - 1; k++) { const g = runs[k + 1][0] - runs[k][1]; if (g < bg) { bg = g; bi = k; } }
    runs.splice(bi, 2, [runs[bi][0], runs[bi + 1][1]]);
  }
  return runs;
}

/**
 * o = {
 *   src, rows: [[state, n]], labelFrac = 0,
 *   bgLike(r,g,b), body(r,g,b), keepComp({ area, body }),
 *   target (px), fit: 'first' (alto/ancho del 1.er estado ×1,15, como Kromi) | 'all' (lado mayor de todos),
 *   extent: true → en todos los frames se recorta lo que quede fuera de las columnas con cuerpo (Kromi),
 *   fx: { 'state:i': { side: 'right'|'left'|'both', detach: bool } } → recortes puntuales de efectos,
 *   quality, imageName,
 * }
 * Devuelve { meta, atlasPng, webp, scale, cells, frames }.
 */
export async function sliceSheet(o) {
  const { data: px, info } = await sharp(o.src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, N = W * H;
  const x0 = Math.round(W * (o.labelFrac || 0));
  const PAD = o.pad ?? 4, GAP = 2;
  const isBg = new Uint8Array(N), isBody = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2];
    isBg[i] = o.bgLike(r, g, b) ? 1 : 0;
    isBody[i] = o.body(r, g, b) ? 1 : 0;
  }

  // ---------- Flood-fill del fondo ----------
  const bg = new Uint8Array(N), q = new Int32Array(N);
  let qh = 0, qt = 0;
  const seed = (x, y) => { const i = y * W + x; if (!bg[i] && isBg[i]) { bg[i] = 1; q[qt++] = i; } };
  for (let x = x0; x < W; x++) { seed(x, 0); seed(x, H - 1); }
  for (let y = 0; y < H; y++) { seed(x0, y); seed(W - 1, y); }
  while (qh < qt) {
    const i = q[qh++], x = i % W, y = (i / W) | 0;
    if (x > x0) seed(x - 1, y);
    if (x < W - 1) seed(x + 1, y);
    if (y > 0) seed(x, y - 1);
    if (y < H - 1) seed(x, y + 1);
  }
  const fg = new Uint8Array(N);
  for (let y = 0; y < H; y++) for (let x = x0; x < W; x++) { const i = y * W + x; fg[i] = bg[i] ? 0 : 1; }

  // ---------- Componentes ----------
  const lab = new Int32Array(N);
  const comps = [null];
  for (let s = 0; s < N; s++) {
    if (!fg[s] || lab[s]) continue;
    const id = comps.length;
    let area = 0, bodyN = 0, minX = W, maxX = 0, minY = H, maxY = 0;
    qh = qt = 0; q[qt++] = s; lab[s] = id;
    while (qh < qt) {
      const i = q[qh++], x = i % W, y = (i / W) | 0;
      area++; bodyN += isBody[i];
      if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
      for (const j of [i - 1, i + 1, i - W, i + W]) {
        if (j < 0 || j >= N || lab[j] || !fg[j]) continue;
        if (Math.abs((j % W) - x) > 1) continue;
        lab[j] = id; q[qt++] = j;
      }
    }
    comps.push({ id, area, body: bodyN, minX, maxX, minY, maxY });
  }
  const keep = new Uint8Array(comps.length);
  for (let k = 1; k < comps.length; k++) keep[k] = o.keepComp(comps[k]) ? 1 : 0;
  for (let i = 0; i < N; i++) if (fg[i] && !keep[lab[i]]) fg[i] = 0;

  // ---------- Filas ----------
  const rowCount = new Int32Array(H);
  for (let y = 0; y < H; y++) { let n = 0; for (let x = x0; x < W; x++) n += fg[y * W + x]; rowCount[y] = n; }
  // grid: true → hoja en cuadrícula uniforme (efectos que casi tocan el cuadro vecino)
  const rows = o.grid ? o.rows.map((_, r) => [Math.round(r * H / o.rows.length), Math.round((r + 1) * H / o.rows.length) - 1])
    : splitBy(rowCount, 0, H, o.rows.length, 20);
  if (rows.length !== o.rows.length) throw new Error(`${o.src}: se esperaban ${o.rows.length} filas y se detectaron ${rows.length}`);

  // ---------- Frames, recortes y pivotes ----------
  const frames = {};
  for (let r = 0; r < o.rows.length; r++) {
    const [state, count] = o.rows[r];
    const [ry0, ry1] = rows[r];
    const col = new Int32Array(W);
    for (let x = x0; x < W; x++) { let n = 0; for (let y = ry0; y <= ry1; y++) n += fg[y * W + x]; col[x] = n; }
    const cw = (W - x0) / (o.gridCols || count);
    const segs = o.grid ? Array.from({ length: count }, (_, k) => [x0 + Math.round(k * cw), x0 + Math.round((k + 1) * cw) - 1])
      : splitBy(col, x0, W, count, 6);
    if (segs.length !== count) throw new Error(`${o.src} fila ${state}: se esperaban ${count} frames y se detectaron ${segs.length}`);
    frames[state] = segs.map(([fx0, fx1], fi) => {
      const fx = o.fx?.[`${state}:${fi}`];
      // Columnas de cuerpo
      const gcol = new Int32Array(fx1 - fx0 + 1);
      let gmax = 0;
      for (let x = fx0; x <= fx1; x++) { let n = 0; for (let y = ry0; y <= ry1; y++) { const i = y * W + x; if (fg[i] && isBody[i]) n++; } gcol[x - fx0] = n; if (n > gmax) gmax = n; }
      let mL = -1, mR = -1;
      for (let k = 0; k < gcol.length; k++) if (gcol[k] >= gmax * 0.3) { if (mL < 0) mL = k; mR = k; }
      const m = Math.round((mR - mL) * 0.07) + 6;
      let cx0 = fx0, cx1 = fx1;
      if (o.extent) {
        let bL = mL, bR = mR;
        while (bL > 0 && gcol[bL - 1] >= Math.max(3, gmax * 0.06)) bL--;
        while (bR < gcol.length - 1 && gcol[bR + 1] >= Math.max(3, gmax * 0.06)) bR++;
        cx0 = fx0 + Math.max(0, bL - m); cx1 = fx0 + Math.min(gcol.length - 1, bR + m);
      }
      if (fx?.side === 'right' || fx?.side === 'both') cx1 = Math.min(cx1, fx0 + mR + m + (fx.extra || 0));
      if (fx?.side === 'left' || fx?.side === 'both') cx0 = Math.max(cx0, fx0 + mL - m - (fx.extra || 0));
      if (fx?.cutAt) cx1 = Math.min(cx1, Math.round(fx0 + (fx1 - fx0) * fx.cutAt));   // corte manual (fracción del cuadro)
      if (process.env.SLICE_DIAG && fx) console.log(`[diag] ${state}:${fi} frame ${fx0}-${fx1} masa ${fx0 + mL}-${fx0 + mR} corte ${cx0}-${cx1}`);
      const fw = cx1 - cx0 + 1, fh = ry1 - ry0 + 1;
      // Soltar piezas que no son el cuerpo principal (gotas de proyectil que vuelan sueltas): se queda
      // solo lo que toque la pieza más grande dilatada detachGap px (gotitas pegadas al cuerpo).
      let keepIds = null;
      if (fx?.detach) {
        const seen = new Map();
        for (let y = ry0; y <= ry1; y++) for (let x = cx0; x <= cx1; x++) { const i = y * W + x; if (fg[i]) seen.set(lab[i], (seen.get(lab[i]) || 0) + 1); }
        let mainId = 0, best = 0;
        for (const [id, n] of seen) if (n > best) { best = n; mainId = id; }
        const dg = fx.detachGap ?? 0;
        // Dilatación separable (cuadrado de lado 2·dg+1) con sumas de prefijo
        const near = new Uint8Array(fw * fh), tmp = new Uint8Array(fw * fh);
        for (let y = 0; y < fh; y++) {
          const row = y * fw;
          const pre = new Int32Array(fw + 1);
          for (let x = 0; x < fw; x++) pre[x + 1] = pre[x] + (lab[(ry0 + y) * W + cx0 + x] === mainId ? 1 : 0);
          for (let x = 0; x < fw; x++) tmp[row + x] = pre[Math.min(fw, x + dg + 1)] - pre[Math.max(0, x - dg)] > 0 ? 1 : 0;
        }
        for (let x = 0; x < fw; x++) {
          const pre = new Int32Array(fh + 1);
          for (let y = 0; y < fh; y++) pre[y + 1] = pre[y] + tmp[y * fw + x];
          for (let y = 0; y < fh; y++) near[y * fw + x] = pre[Math.min(fh, y + dg + 1)] - pre[Math.max(0, y - dg)] > 0 ? 1 : 0;
        }
        keepIds = new Set([mainId]);
        for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
          const i = (ry0 + y) * W + cx0 + x;
          if (fg[i] && near[y * fw + x]) keepIds.add(lab[i]);
        }
      }
      const inFrame = (i) => fg[i] && (!keepIds || keepIds.has(lab[i]));
      // Borde de corte difuminado (el chorro recortado no termina en una línea dura)
      const feather = fx ? (fx.feather ?? 14) : 0;
      const fadeR = fx && (fx.side === 'right' || fx.side === 'both') ? feather : 0;
      const fadeL = fx && (fx.side === 'left' || fx.side === 'both') ? feather : 0;
      let minX = W, maxX = 0, minY = H, maxY = 0, bodyBottom = 0, bodyTop = H;
      const mask = new Uint8Array(fw * fh);
      for (let y = ry0; y <= ry1; y++) for (let x = cx0; x <= cx1; x++) {
        const i = y * W + x;
        if (!inFrame(i)) continue;
        let a = 255;
        if (fadeR && cx1 - x < fadeR) a = Math.min(a, Math.round(255 * (cx1 - x) / fadeR));
        if (fadeL && x - cx0 < fadeL) a = Math.min(a, Math.round(255 * (x - cx0) / fadeL));
        mask[(y - ry0) * fw + x - cx0] = a;
        if (!a) continue;
        if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
        if (x >= fx0 + mL && x <= fx0 + mR && isBody[i]) { if (y > bodyBottom) bodyBottom = y; if (y < bodyTop) bodyTop = y; }
      }
      return {
        fi, sx: minX, sy: minY, sw: maxX - minX + 1, sh: maxY - minY + 1, cx0, cx1, mask,
        ax: fx0 + (mL + mR) / 2, ay: bodyBottom + 6,
        top: bodyTop - 6, bw: mR - mL + 1, ry0, ry1,
      };
    });
  }

  // ---------- Escala y celdas ----------
  const TARGET = o.target;
  let S;
  if (o.fit === 'all') {
    // El lado mayor del cuadro más grande (con su celda centrada en el pivote) mide TARGET
    let side = 0;
    for (const list of Object.values(frames)) for (const f of list) {
      const half = Math.max(f.ax - f.sx, f.sx + f.sw - f.ax);
      side = Math.max(side, half * 2, f.sh);
    }
    S = (TARGET - PAD * 2) / side;
  } else {
    const first = frames[o.rows[0][0]];
    const h0 = Math.max(...first.map((f) => f.ay - f.top)), w0 = Math.max(...first.map((f) => f.bw));
    S = (TARGET - PAD * 2) / Math.max(h0 * 1.15, w0 * 1.15);
  }
  const cells = {};
  for (const [state] of o.rows) {
    let left = 0, right = 0, up = 0, down = 0;
    for (const f of frames[state]) {
      left = Math.max(left, f.ax - f.sx); right = Math.max(right, f.sx + f.sw - f.ax);
      up = Math.max(up, f.ay - f.sy); down = Math.max(down, f.sy + f.sh - f.ay);
    }
    const half = Math.max(left, right);
    cells[state] = { w: Math.ceil(half * 2 * S) + PAD * 2, h: Math.ceil((up + down) * S) + PAD * 2, ax: Math.ceil(half * S) + PAD, ay: Math.ceil(up * S) + PAD };
  }

  // ---------- Alfa: máscara erosionada 1 px + borde suavizado ----------
  const alpha = Buffer.alloc(N);
  for (let y = 1; y < H - 1; y++) for (let x = Math.max(1, x0); x < W - 1; x++) {
    const i = y * W + x;
    alpha[i] = fg[i] && fg[i - 1] && fg[i + 1] && fg[i - W] && fg[i + W] ? 255 : 0;
  }
  const soft = await sharp(alpha, { raw: { width: W, height: H, channels: 1 } }).blur(0.9).extractChannel(0).raw().toBuffer();
  const rgba = Buffer.from(px);
  for (let i = 0; i < N; i++) rgba[i * 4 + 3] = alpha[i] ? Math.max(soft[i], 200) : Math.min(soft[i], 120);

  // ---------- Empaquetado (una fila del atlas por estado) ----------
  const atlasW = Math.max(...o.rows.map(([s, n]) => n * (cells[s].w + GAP)));
  let yCursor = 0;
  const layers = [], meta = { image: o.imageName, scale: +S.toFixed(4), states: {} };
  for (const [state] of o.rows) {
    const c = cells[state];
    meta.states[state] = [];
    for (const [k, f] of frames[state].entries()) {
      const cx = k * (c.w + GAP), cy = yCursor;
      const fw = f.cx1 - f.cx0 + 1, fh = f.ry1 - f.ry0 + 1;
      const crop = Buffer.alloc(fw * fh * 4);
      for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
        const mk = f.mask[y * fw + x];
        if (!mk) continue;   // fuera del frame (otra pieza o efecto recortado): transparente
        const si = ((f.ry0 + y) * W + f.cx0 + x) * 4, di = (y * fw + x) * 4;
        rgba.copy(crop, di, si, si + 4);
        if (mk < 255) crop[di + 3] = (crop[di + 3] * mk / 255) | 0;   // borde de corte difuminado
      }
      const tw = Math.max(1, Math.round(fw * S)), th = Math.max(1, Math.round(fh * S));
      const small = await sharp(crop, { raw: { width: fw, height: fh, channels: 4 } }).resize(tw, th, { kernel: 'lanczos3' }).png().toBuffer();
      const left = Math.round(cx + c.ax - (f.ax - f.cx0) * S), top = Math.round(cy + c.ay - (f.ay - f.ry0) * S);
      const ox = Math.max(0, cx - left), oy = Math.max(0, cy - top);
      const ew = Math.min(tw - ox, cx + c.w - (left + ox)), eh = Math.min(th - oy, cy + c.h - (top + oy));
      if (ew > 0 && eh > 0) {
        const part = await sharp(small).extract({ left: ox, top: oy, width: ew, height: eh }).toBuffer();
        layers.push({ input: part, left: left + ox, top: top + oy });
      }
      meta.states[state].push({
        x: cx, y: cy, w: c.w, h: c.h, anchorX: c.ax, anchorY: c.ay,
        top: Math.round((f.top - f.ay) * S), bw: Math.round(f.bw * S),
      });
    }
    yCursor += c.h + GAP;
  }
  const atlasPng = await sharp({ create: { width: atlasW, height: yCursor, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(layers).png().toBuffer();
  const webp = await sharp(atlasPng).webp({ quality: o.quality ?? 80, alphaQuality: o.alphaQuality ?? 88, effort: 6, smartSubsample: true }).toBuffer();
  meta.size = { w: atlasW, h: yCursor };
  return { meta, atlasPng, webp, scale: S, cells, frames };
}

export async function writeAtlas(res, outImg, outJson) {
  await mkdir(dirname(outImg), { recursive: true });
  await writeFile(outImg, res.webp);
  await writeFile(outJson, JSON.stringify(res.meta));
}

// Recortes sobre cuadrícula + cajas (rojo), pivotes (azul) y coronilla (amarillo). Devuelve PNG.
export async function debugImage(res, title = '') {
  const { w: aw, h: ah } = res.meta.size, TOP = title ? 22 : 0;
  const W = aw, H = ah + TOP, CH = 16;
  const chk = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = y < TOP ? 255 : ((x / CH | 0) + (y / CH | 0)) % 2 ? 205 : 245, i = (y * W + x) * 4;
    chk[i] = v; chk[i + 1] = v; chk[i + 2] = v; chk[i + 3] = 255;
  }
  const svg = [`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">`];
  if (title) svg.push(`<text x="6" y="16" font-size="15" font-weight="bold" font-family="sans-serif" fill="#232136">${title}</text>`);
  for (const [state, list] of Object.entries(res.meta.states)) for (const [k, f] of list.entries()) {
    const y = f.y + TOP;
    svg.push(`<rect x="${f.x + 0.5}" y="${y + 0.5}" width="${f.w - 1}" height="${f.h - 1}" fill="none" stroke="#FF4D6D" stroke-width="1"/>`);
    svg.push(`<circle cx="${f.x + f.anchorX}" cy="${y + f.anchorY}" r="3" fill="#29C5F6"/>`);
    svg.push(`<line x1="${f.x + f.anchorX - f.bw / 2}" x2="${f.x + f.anchorX + f.bw / 2}" y1="${y + f.anchorY + f.top}" y2="${y + f.anchorY + f.top}" stroke="#FFD23F" stroke-width="2"/>`);
    svg.push(`<text x="${f.x + 4}" y="${y + 12}" font-size="11" font-family="sans-serif" fill="#232136">${state} ${k + 1}</text>`);
  }
  svg.push('</svg>');
  return sharp(chk, { raw: { width: W, height: H, channels: 4 } })
    .composite([{ input: res.atlasPng, left: 0, top: TOP }, { input: Buffer.from(svg.join('')) }]).png().toBuffer();
}
