// Recorta la hoja VFX del Rayo Arcoíris (raw-assets/rainbow-beam-vfx-raw.png, 3 filas × 2 columnas,
// todo apuntando a la derecha sobre fondo blanco) → 6 WebP con alfa en public/assets/sprites/vfx/
// + vfx/beam.json con el ancla de cada pieza.
//   muzzle_1/2 : destello en la boca de Kromi  (ancla = núcleo brillante)
//   body_1/2   : tramo repetible del haz        (ancla = centro vertical de la banda de colores)
//   impact_1/2 : estallido en la punta          (ancla = núcleo brillante del impacto)
// Fondo: flood-fill EXTERIOR desde los bordes de cada celda sobre píxeles claros; los blancos internos
// (brillos, núcleo) nunca se perforan. El halo luminoso que toca el fondo conserva su color
// (alfa = qué tan lejos está del blanco) sin oscurecerlo, así el brillo queda suave y luminoso.
// Uso: npm run slice-rainbow-vfx
import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';

const SRC = 'raw-assets/rainbow-beam-vfx-raw.png';
const OUT = 'public/assets/sprites/vfx/';
const NAMES = [['muzzle_1', 'muzzle_2'], ['body_1', 'body_2'], ['impact_1', 'impact_2']];
const ROW_CUT = [0, 0.397, 0.606, 1];
const MAX_W = { muzzle: 420, body: 640, impact: 520 };   // ancho final (px) — se dibuja a ~0,3×

const { data: px, info } = await sharp(SRC).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height;
await mkdir(OUT, { recursive: true });
const meta = {};

for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) {
  const name = NAMES[r][c], kind = name.split('_')[0];
  const cx0 = Math.round(c * W / 2), cx1 = Math.round((c + 1) * W / 2);
  // Las filas no se separan en tercios exactos: el estallido de muzzle_2 baja hasta la fila del cuerpo
  const cy0 = Math.round(ROW_CUT[r] * H), cy1 = Math.round(ROW_CUT[r + 1] * H);
  const cw = cx1 - cx0, ch = cy1 - cy0, N = cw * ch;
  const at = (x, y) => ((cy0 + y) * W + cx0 + x) * 4;
  const light = new Uint8Array(N);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const i = at(x, y), mn = Math.min(px[i], px[i + 1], px[i + 2]);
    const mx = Math.max(px[i], px[i + 1], px[i + 2]);
    light[y * cw + x] = mn > 182 && mx - mn < 48 ? 1 : 0;   // blanco / halo pálido (no el brillo amarillo del núcleo)
  }
  // Flood-fill exterior
  const bg = new Uint8Array(N), q = new Int32Array(N);
  let qh = 0, qt = 0;
  const seed = (x, y) => { const k = y * cw + x; if (!bg[k] && light[k]) { bg[k] = 1; q[qt++] = k; } };
  for (let x = 0; x < cw; x++) { seed(x, 0); seed(x, ch - 1); }
  for (let y = 0; y < ch; y++) { seed(0, y); seed(cw - 1, y); }
  while (qh < qt) {
    const k = q[qh++], x = k % cw, y = (k / cw) | 0;
    if (x > 0) seed(x - 1, y); if (x < cw - 1) seed(x + 1, y);
    if (y > 0) seed(x, y - 1); if (y < ch - 1) seed(x, y + 1);
  }
  // Alfa + halo exterior: conserva su color claro y gana alfa según lo lejos que esté del blanco
  const out = Buffer.alloc(N * 4);
  let x0 = cw, x1 = -1, y0 = ch, y1 = -1;
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const k = y * cw + x, i = at(x, y);
    let R = px[i], G = px[i + 1], B = px[i + 2], a = 255;
    if (bg[k]) {
      const mn = Math.min(R, G, B);
      const f = Math.max(0, Math.min(1, (255 - mn - 6) / 100));
      a = Math.round(f * 255);
    }
    out[k * 4] = R; out[k * 4 + 1] = G; out[k * 4 + 2] = B; out[k * 4 + 3] = a;
    if (a > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  // Piezas que se cuelan desde la fila vecina (tocan el borde superior/inferior de la celda): fuera
  dropEdgeBlobs(out, cw, ch);
  x0 = cw; x1 = -1; y0 = ch; y1 = -1;
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (out[(y * cw + x) * 4 + 3] > 24) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  // El cuerpo se corta limpio por dentro de sus extremos (sin el borde recto de la ilustración)
  if (kind === 'body') { x0 += 6; x1 -= 6; }
  else { x0 = Math.max(0, x0 - 4); x1 = Math.min(cw - 1, x1 + 4); y0 = Math.max(0, y0 - 4); y1 = Math.min(ch - 1, y1 + 4); }
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;

  // Ancla: núcleo brillante (muzzle/impact) o centro de la banda de colores (body)
  let ax, ay;
  const band = [];
  if (kind === 'body') {
    // banda = filas donde casi todo el ancho es opaco
    for (let y = y0; y <= y1; y++) {
      let n = 0;
      for (let x = x0; x <= x1; x++) if (out[(y * cw + x) * 4 + 3] > 200) n++;
      if (n > bw * 0.6) band.push(y);
    }
    ax = 0; ay = (band[0] + band[band.length - 1]) / 2 - y0;
  } else {
    let sx = 0, sy = 0, n = 0;
    const xlim = kind === 'impact' ? x1 : x0 + bw * 0.6;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= xlim; x++) {
      const k = y * cw + x, i = at(x, y);
      if (!bg[k] && Math.min(px[i], px[i + 1], px[i + 2]) > 238) { sx += x; sy += y; n++; }
    }
    ax = (n ? sx / n : x0 + bw * 0.2) - x0; ay = (n ? sy / n : y0 + bh / 2) - y0;
  }
  const scale = Math.min(1, MAX_W[kind] / bw);
  const crop = await sharp(out, { raw: { width: cw, height: ch, channels: 4 } })
    .extract({ left: x0, top: y0, width: bw, height: bh })
    .resize(Math.round(bw * scale), Math.round(bh * scale), { kernel: 'lanczos3' })
    .webp({ quality: 86, alphaQuality: 90, effort: 6 })
    .toBuffer();
  await writeFile(OUT + name + '.webp', crop);
  const m = { w: Math.round(bw * scale), h: Math.round(bh * scale), ax: +(ax * scale).toFixed(1), ay: +(ay * scale).toFixed(1) };
  if (kind === 'body') m.band = +((band[band.length - 1] - band[0] + 1) * scale).toFixed(1);
  meta[name] = m;
  console.log(name, m, (crop.length / 1024).toFixed(1) + ' KB');
}
function dropEdgeBlobs(out, cw, ch) {
  // Componentes opacos (alfa > 90). Se borran los que tocan el borde superior/inferior salvo el mayor
  // (la pieza principal); en las franjas de borde se limpia además el halo suelto de la fila vecina.
  const N = cw * ch, lab = new Int32Array(N).fill(-1), q = new Int32Array(N), comps = [];
  for (let s = 0; s < N; s++) {
    if (lab[s] >= 0 || out[s * 4 + 3] <= 90) continue;
    let qh = 0, qt = 0, edge = false;
    lab[s] = s; q[qt++] = s;
    while (qh < qt) {
      const k = q[qh++], x = k % cw, y = (k / cw) | 0;
      if (y < 3 || y > ch - 4) edge = true;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= cw || ny >= ch) continue;
        const n = ny * cw + nx;
        if (lab[n] < 0 && out[n * 4 + 3] > 90) { lab[n] = s; q[qt++] = n; }
      }
    }
    comps.push({ id: s, area: qt, edge });
  }
  const big = comps.reduce((m, c) => (c.area > m.area ? c : m), { area: 0 });
  const drop = new Set(comps.filter((c) => c.edge && c !== big).map((c) => c.id));
  const band = Math.round(ch * 0.14);
  for (let k = 0; k < N; k++) {
    const y = (k / cw) | 0;
    if (drop.has(lab[k])) out[k * 4 + 3] = 0;
    else if (lab[k] < 0 && (y < band || y >= ch - band)) out[k * 4 + 3] = 0;
  }
}
await writeFile(OUT + 'beam.json', JSON.stringify(meta, null, 1) + '\n');
console.log('→', OUT + 'beam.json');
