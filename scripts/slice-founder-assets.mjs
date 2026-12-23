// Recompensas de Fundador (Beta Final):
//   npm run slice-founder
// Entradas (raw-assets/, no versionado; fondo blanco, una sola fila de 11 cuadros):
//   kromi_proto_sheet.png     Kromi Prototipo (boceto a lápiz)
//   kromi_prisma01_sheet.png  Kromi Prisma 01 (corona)
//     cuadros: 0–2 idle · 3–5 move · 6–7 dash · 8 attack · 9 hurt · 10 rainbow (como los demás aspectos)
//   founder_rewards_raw.png   cofre (izquierda) + insignia (derecha)
// Salidas:
//   public/assets/sprites/skins/skin_proto.webp + .json · skins/skin_prisma01.webp + .json (formato de atlas de aspectos)
//   public/assets/sprites/ui/founder_chest.webp · ui/founder_badge.webp
//   raw-assets/debug-founder-check.png (damero)
// Fondo: flood-fill desde los bordes por píxeles claros; el contorno oscuro hace de muro. Lo alcanzado
// con color (destellos, brillo dorado) queda como luz semitransparente; lo gris (sombra a lápiz, líneas
// de velocidad) se borra: el juego dibuja su propia sombra.
import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';
import { chroma } from './lib/slice-core.mjs';

const RAW = 'raw-assets/', OUT = 'public/assets/sprites/';
// Mapa EXPLÍCITO de columnas por aspecto (auditado en el Parche de Balance): la columna 7 de las hojas de
// Fundador es el gesto de DISPARO y la 9 el golpe recibido. El mapa viejo (… 'dash', 'dash', 'attack', 'hurt' …)
// hacía que Kromi Prototipo y Prisma 01 mostraran la cara de dolor al disparar. Los .json publicados llevan
// además ajustes finos de recorte; si se vuelve a cortar, revisar render/kromi.js (case 'attack') con cada aspecto.
const STATE_BY_SKIN = {
  skin_proto: ['idle', 'idle', 'idle', 'move', 'move', 'move', 'attack', 'dash', 'hurt', 'ko', 'rainbow'],
  skin_prisma01: ['idle', 'idle', 'idle', 'move', 'move', 'move', 'attack', 'dash', 'hurt', 'ko', 'rainbow'],
};
const STATE_OF = STATE_BY_SKIN.skin_proto;
const FRAME_H = 196, PAD = 3, GAP = 2;
const SKINS = [['skin_proto', 'kromi_proto_sheet.png'], ['skin_prisma01', 'kromi_prisma01_sheet.png']];

async function load(file) {
  const { data, info } = await sharp(RAW + file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { px: data, W: info.width, H: info.height };
}
// Recorta [x0,x1)×[y0,y1): RGBA con fondo transparente
function cut({ px, W }, x0, y0, x1, y1) {
  const cw = x1 - x0, ch = y1 - y0, n = cw * ch, buf = Buffer.alloc(n * 4);
  for (let y = 0; y < ch; y++) px.copy(buf, y * cw * 4, ((y0 + y) * W + x0) * 4, ((y0 + y) * W + x1) * 4);
  // Papel (blanco casi puro) o trazo gris de lápiz; el crema del Prototipo (croma ~30) hace de muro
  const pale = (o) => { const m = Math.min(buf[o], buf[o + 1], buf[o + 2]), k = chroma(buf[o], buf[o + 1], buf[o + 2]); return (m > 205 && k < 20) || (m > 110 && k < 13); };
  const bg = new Uint8Array(n), q = new Int32Array(n);
  let qh = 0, qt = 0;
  const seed = (i) => { if (!bg[i] && pale(i * 4)) { bg[i] = 1; q[qt++] = i; } };
  for (let x = 0; x < cw; x++) { seed(x); seed((ch - 1) * cw + x); }
  for (let y = 0; y < ch; y++) { seed(y * cw); seed(y * cw + cw - 1); }
  while (qh < qt) {
    const i = q[qh++], x = i % cw;
    if (x > 0) seed(i - 1); if (x < cw - 1) seed(i + 1);
    if (i >= cw) seed(i - cw); if (i < n - cw) seed(i + cw);
  }
  for (let i = 0; i < n; i++) {
    if (!bg[i]) continue;
    const o = i * 4, r = buf[o], g = buf[o + 1], b = buf[o + 2];
    if (chroma(r, g, b) < 26) { buf[o + 3] = 0; continue; }       // papel, sombra y trazos grises
    const a = Math.max(255 - r, 255 - g, 255 - b) / 255;          // color a alfa (brillos)
    if (a <= 0.04) { buf[o + 3] = 0; continue; }
    const k = 1 - a;
    buf[o] = Math.round((r - 255 * k) / a); buf[o + 1] = Math.round((g - 255 * k) / a); buf[o + 2] = Math.round((b - 255 * k) / a);
    buf[o + 3] = Math.round(a * 255 * 0.85);
  }
  return { buf, cw, ch, bg };
}
// Componente opaco más grande (cuerpo + contorno): caja, centro, base
function body(c) {
  const { buf, cw, ch } = c, n = cw * ch, seen = new Uint8Array(n), q = new Int32Array(n);
  let best = null;
  for (let s = 0; s < n; s++) {
    if (seen[s] || buf[s * 4 + 3] < 200) continue;
    let qh = 0, qt = 0, cnt = 0, x0 = cw, x1 = 0, y0 = ch, y1 = 0;
    seen[s] = 1; q[qt++] = s;
    while (qh < qt) {
      const i = q[qh++], x = i % cw, y = (i / cw) | 0; cnt++;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (const j of [x > 0 ? i - 1 : -1, x < cw - 1 ? i + 1 : -1, i - cw, i + cw]) if (j >= 0 && j < n && !seen[j] && buf[j * 4 + 3] >= 200) { seen[j] = 1; q[qt++] = j; }
    }
    if (!best || cnt > best.cnt) best = { cnt, x0, x1, y0, y1 };
  }
  return best;
}
function bbox(c, minA = 24) {
  let x0 = c.cw, y0 = c.ch, x1 = -1, y1 = -1;
  for (let y = 0; y < c.ch; y++) for (let x = 0; x < c.cw; x++) if (c.buf[(y * c.cw + x) * 4 + 3] > minA) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return { x0, y0, x1, y1 };
}
// Columnas de tinta (no papel) → 11 tramos: los huecos más anchos separan los cuadros
function columns({ px, W, H }, n) {
  const cnt = new Int32Array(W);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = (y * W + x) * 4, r = px[o], g = px[o + 1], b = px[o + 2];
    if (Math.min(r, g, b) < 150) cnt[x]++;
  }
  const runs = [];
  let s = -1;
  for (let x = 0; x <= W; x++) { const on = x < W && cnt[x] > 2; if (on && s < 0) s = x; if (!on && s >= 0) { runs.push([s, x - 1]); s = -1; } }
  while (runs.length > n) {   // une los tramos separados por el hueco más angosto
    let k = 0, g = Infinity;
    for (let i = 0; i < runs.length - 1; i++) { const d = runs[i + 1][0] - runs[i][1]; if (d < g) { g = d; k = i; } }
    runs.splice(k, 2, [runs[k][0], runs[k + 1][1]]);
  }
  if (runs.length !== n) throw new Error(`se esperaban ${n} cuadros y salieron ${runs.length}`);
  // Corte a mitad de cada hueco (los destellos sueltos caen con su cuadro)
  return runs.map((r, i) => [i ? ((runs[i - 1][1] + r[0]) >> 1) : 0, i < n - 1 ? ((r[1] + runs[i + 1][0]) >> 1) : W]);
}
// Banda vertical con contenido
function rows({ px, W, H }) {
  let y0 = H, y1 = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x += 2) { const o = (y * W + x) * 4; if (Math.min(px[o], px[o + 1], px[o + 2]) < 150) { if (y < y0) y0 = y; if (y > y1) y1 = y; break; } }
  return [Math.max(0, y0 - 40), Math.min(H, y1 + 40)];
}

async function skin(name, file) {
  const sheet = await load(file), [ry0, ry1] = rows(sheet);
  const frames = columns(sheet, 11).map(([x0, x1]) => {
    const c = cut(sheet, x0, ry0, x1, ry1), b = body(c), bb = bbox(c);
    return { ...c, ...bb, ax: (b.x0 + b.x1) / 2, bw: b.x1 - b.x0 + 1, bottom: b.y1, topY: b.y0 };
  });
  // Suelo común: mediana de las bases (el cuadro en el aire conserva su salto)
  const bs = frames.map((f) => f.bottom).sort((a, z) => a - z), ground = bs[bs.length >> 1];
  for (const f of frames) f.ay = Math.max(f.bottom, ground) + 2;
  const hMax = Math.max(...frames.map((f) => f.y1 - f.y0 + 1)), S = Math.min(1, (FRAME_H - PAD * 2) / hMax);
  const layers = [], meta = { image: `${name}.webp`, scale: +S.toFixed(4), cols: STATE_BY_SKIN[name] || STATE_OF, costumes: { [name]: {} } };
  let x = 0, rowH = 0;
  for (const [k, f] of frames.entries()) {
    const sw = f.x1 - f.x0 + 1, sh = f.y1 - f.y0 + 1, tw = Math.max(1, Math.round(sw * S)), th = Math.max(1, Math.round(sh * S));
    const small = await sharp(f.buf, { raw: { width: f.cw, height: f.ch, channels: 4 } }).extract({ left: f.x0, top: f.y0, width: sw, height: sh })
      .resize(tw, th, { kernel: 'lanczos3' }).png().toBuffer();
    const w = tw + PAD * 2, h = th + PAD * 2;
    layers.push({ input: small, left: x + PAD, top: PAD });
    (meta.costumes[name][(STATE_BY_SKIN[name] || STATE_OF)[k]] ||= []).push({
      x, y: 0, w, h, anchorX: Math.round((f.ax - f.x0) * S) + PAD, anchorY: Math.round((f.ay - f.y0) * S) + PAD,
      top: Math.round((f.topY - f.ay) * S), bw: Math.round(f.bw * S),
    });
    x += w + GAP; rowH = Math.max(rowH, h);
  }
  const png = await sharp({ create: { width: x, height: rowH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(layers).png().toBuffer();
  const webp = await sharp(png).webp({ quality: 82, alphaQuality: 90, effort: 6, smartSubsample: true }).toBuffer();
  meta.size = { w: x, h: rowH };
  await writeFile(OUT + `skins/${name}.webp`, webp);
  await writeFile(OUT + `skins/${name}.json`, JSON.stringify(meta));
  console.log(`  ${name.padEnd(14)} ${x}×${rowH} · escala ${S.toFixed(3)} · ${(webp.length / 1024).toFixed(1)} KB`);
  return { png, w: x, h: rowH };
}

async function rewards() {
  const sheet = await load('founder_rewards_raw.png'), half = sheet.W >> 1, out = [];
  for (const [name, x0, x1] of [['founder_chest', 0, half], ['founder_badge', half, sheet.W]]) {
    const c = cut(sheet, x0, 0, x1, sheet.H), b = bbox(c, 12), P = 6;
    const left = Math.max(0, b.x0 - P), top = Math.max(0, b.y0 - P);
    const webp = await sharp(c.buf, { raw: { width: c.cw, height: c.ch, channels: 4 } })
      .extract({ left, top, width: Math.min(c.cw - 1, b.x1 + P) - left + 1, height: Math.min(c.ch - 1, b.y1 + P) - top + 1 })
      .resize(320, 320, { fit: 'inside', withoutEnlargement: true, kernel: 'lanczos3' })
      .webp({ quality: 86, alphaQuality: 90, effort: 6 }).toBuffer();
    await writeFile(OUT + `ui/${name}.webp`, webp);
    const m = await sharp(webp).metadata();
    console.log(`  ${name.padEnd(14)} ${m.width}×${m.height} · ${(webp.length / 1024).toFixed(1)} KB`);
    out.push({ webp, w: m.width, h: m.height });
  }
  return out;
}

await mkdir(OUT + 'skins', { recursive: true });
await mkdir(OUT + 'ui', { recursive: true });
const sk = [];
for (const [name, file] of SKINS) sk.push(await skin(name, file));
const rw = await rewards();
// Damero de verificación
const DW = Math.max(...sk.map((s) => s.w), 700) + 20, DH = sk.reduce((a, s) => a + s.h + 10, 10) + 340, chk = Buffer.alloc(DW * DH * 4);
for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) { const v = ((x >> 4) + (y >> 4)) % 2 ? 196 : 240, i = (y * DW + x) * 4; chk[i] = v; chk[i + 1] = v; chk[i + 2] = v + 8; chk[i + 3] = 255; }
let yy = 10;
const comp = sk.map((s) => { const c = { input: s.png, left: 10, top: yy }; yy += s.h + 10; return c; });
let xx = 10;
for (const r of rw) { comp.push({ input: r.webp, left: xx, top: yy }); xx += r.w + 20; }
await sharp(chk, { raw: { width: DW, height: DH, channels: 4 } }).composite(comp).png().toFile(RAW + 'debug-founder-check.png');
console.log('verificación: raw-assets/debug-founder-check.png');
