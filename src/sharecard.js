// Run Card compartible (1200×675, estilo arcade): logo de KROMI, Kromi con su gelatina y disfraz,
// modo/mundo y récord u oleada, los 3 colores de la Paleta, las cartas y Evoluciones de la run, el
// Epílogo conseguido y el sello de ARKADEN GAMES abajo a la derecha.
// Vista previa en un modal con "GUARDAR / COMPARTIR": navigator.share con el PNG si el navegador lo
// permite; si no, descarga directa como kromi-arkaden-run.png. El lienzo se crea solo al abrirlo.
import { logoImg, loadImage, spriteUrl, CARD_IMG, ARKADEN_LOGO_FILE, SEASON_IMG } from './assets.js';
import { rankInfo } from './ranks.js';
import { drawKromi, makeKromiState } from './render/kromi.js';
import { PIGMENTS, COLORS, RAINBOW } from './config.js';
import { save } from './storage.js';
import { jellyById, costumeById } from './customization.js';
import { CARDS } from './blessings.js';
import { EVOS } from './evolutions.js';
import { ENDINGS, ROUTES } from './data/routes.js';
import { sfxTap } from './audio.js';

const W = 1200, H = 675, FILE = 'kromi-arkaden-run.png';
const OUT = COLORS.outline;
const MODE_TXT = {
  rift: ['GRIETA DE TINTA', 'Mundo 1 · Pradera Prisma'], assault: ['ASALTO RÁPIDO', 'Mundo 1 · Arena'],
  boss: ['JEFE: EL TINTERO MAYOR', 'Mundo 1 · La Gran Mancha'], abyss: ['ABISMO INFINITO', 'Modo sin fin'],
  garden: ['JARDÍN DE CRISTAL', 'Mundo 2 · 7 salas'],
};

const imgCache = new Map();
function img(file) {
  if (!imgCache.has(file)) imgCache.set(file, loadImage(spriteUrl(file)));
  return imgCache.get(file);
}

function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function toonText(c, txt, x, y, size, fill, align = 'left', stroke = 10) {
  c.font = `900 ${size}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  c.textAlign = align; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
  c.lineWidth = stroke; c.strokeStyle = OUT;
  c.strokeText(txt, x, y + 4); c.fillStyle = OUT; c.fillText(txt, x, y + 4);
  c.strokeText(txt, x, y); c.fillStyle = fill; c.fillText(txt, x, y);
}
function contain(c, im, x, y, w, h) {
  const k = Math.min(w / im.width, h / im.height), dw = im.width * k, dh = im.height * k;
  c.drawImage(im, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

// snap = { mode, title, stat, statLbl, cards: [{id, lv}], evos: [id], ending: id|null, endingNew }
export async function renderRunCard(snap) {
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  const R = rankInfo(), vip = save.vanity.vip, crown = save.vanity.crown;
  const files = [...snap.cards.map((k) => CARD_IMG[k.id]), ...snap.evos.map((id) => CARD_IMG[id]), ARKADEN_LOGO_FILE, R.img,
    vip ? SEASON_IMG.vip : null, crown ? SEASON_IMG.crown : null].filter(Boolean);
  const ims = {};
  await Promise.all(files.map(async (f) => { ims[f] = await Promise.race([img(f), new Promise((r) => setTimeout(() => r(null), 2500))]); }));

  // Fondo: obsidiana con rayos arcade y franja arcoíris
  const g = c.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#1E1A38'); g.addColorStop(0.55, '#2D2152'); g.addColorStop(1, '#161426');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.save();
  c.translate(330, 400);
  for (let i = 0; i < 16; i++) {
    c.rotate(Math.PI / 8);
    c.fillStyle = i % 2 ? 'rgba(255,255,255,0.035)' : 'rgba(255,210,63,0.05)';
    c.beginPath(); c.moveTo(0, 0); c.lineTo(-90, -900); c.lineTo(90, -900); c.closePath(); c.fill();
  }
  c.restore();
  const rg = c.createRadialGradient(330, 420, 20, 330, 420, 330);
  rg.addColorStop(0, 'rgba(255,190,80,0.35)'); rg.addColorStop(1, 'rgba(255,190,80,0)');
  c.fillStyle = rg; c.fillRect(0, 0, W, H);
  RAINBOW.forEach((col, i) => { c.fillStyle = col; c.fillRect(0, H - 18 + i * 3, W, 3); });
  // Estrellitas
  for (let i = 0; i < 40; i++) {
    const x = (i * 337) % W, y = (i * 173) % (H - 60), s = 1.5 + (i % 3);
    c.fillStyle = i % 4 ? 'rgba(255,255,255,0.5)' : RAINBOW[i % RAINBOW.length];
    c.beginPath(); c.arc(x, y, s, 0, Math.PI * 2); c.fill();
  }
  // Marco (Insignia VIP del Pase Premium: Marco Dorado doble con brillo y cinta VIP)
  if (vip) {
    const gg = c.createLinearGradient(0, 0, W, H);
    gg.addColorStop(0, '#FFF3B0'); gg.addColorStop(0.3, '#FFC93C'); gg.addColorStop(0.55, '#FFF7D6'); gg.addColorStop(0.8, '#E8A12A'); gg.addColorStop(1, '#FFE680');
    c.lineWidth = 18; c.strokeStyle = gg; roundRect(c, 12, 12, W - 24, H - 40, 28); c.stroke();
    c.lineWidth = 4; c.strokeStyle = OUT; roundRect(c, 3, 3, W - 6, H - 22, 34); c.stroke();
    c.lineWidth = 4; c.strokeStyle = OUT; roundRect(c, 23, 23, W - 46, H - 62, 20); c.stroke();
    for (const [x, y] of [[20, 20], [W - 20, 20], [20, H - 38], [W - 20, H - 38]]) {   // gemas en las esquinas
      c.beginPath(); c.moveTo(x, y - 14); c.lineTo(x + 11, y); c.lineTo(x, y + 14); c.lineTo(x - 11, y); c.closePath();
      c.fillStyle = '#29C5F6'; c.fill(); c.lineWidth = 3.5; c.strokeStyle = OUT; c.stroke();
    }
  } else {
    c.lineWidth = 10; c.strokeStyle = '#FFD23F'; roundRect(c, 12, 12, W - 24, H - 40, 28); c.stroke();
    c.lineWidth = 4; c.strokeStyle = OUT; roundRect(c, 20, 20, W - 40, H - 56, 22); c.stroke();
  }

  // Logo KROMI
  if (logoImg) contain(c, logoImg, 40, 28, 280, 170);
  else toonText(c, 'KROMI', 60, 130, 86, COLORS.mint, 'left', 14);

  // Kromi con su gelatina y disfraz (mismo render que el juego)
  c.save();
  c.fillStyle = 'rgba(0,0,0,0.35)';
  c.beginPath(); c.ellipse(320, 590, 150, 30, 0, 0, Math.PI * 2); c.fill();
  const p = makeKromiState({ x: 320, y: 478, r: 118, lookX: 0.25, lookY: 0.15, facing: 1, costume: save.cos.set });
  try { drawKromi(c, p, 1.2); } catch { /* sin atlas: queda la sombra */ }
  c.restore();
  // Medalla de Rango (y Corona de Temporada encima), entre el logo y la columna derecha
  const med = ims[R.img];
  if (med) contain(c, med, 452, 44, 130, 118);
  else { c.beginPath(); c.arc(517, 103, 50, 0, Math.PI * 2); c.fillStyle = R.c; c.fill(); c.lineWidth = 6; c.strokeStyle = OUT; c.stroke(); }
  if (crown && ims[SEASON_IMG.crown]) contain(c, ims[SEASON_IMG.crown], 487, 6, 60, 46);
  toonText(c, `RANGO ${R.roman}`, 517, 186, 22, R.c, 'center', 7);
  c.font = '800 14px system-ui, sans-serif'; c.textAlign = 'center'; c.fillStyle = '#E9E3FF'; c.fillText(R.name, 517, 206); c.textAlign = 'left';
  if (vip) {   // cinta VIP
    const vi = ims[SEASON_IMG.vip];
    if (vi) contain(c, vi, 34, 552, 100, 70);
    toonText(c, 'VIP', 52, 546, 24, '#FFD23F', 'left', 7);
  }
  const J = jellyById(save.cos.color), C = costumeById(save.cos.set);
  c.font = '800 20px system-ui, sans-serif'; c.textAlign = 'center'; c.fillStyle = '#E9E3FF';
  c.fillText(`${J.name}${C.id !== 'none' ? ' · ' + C.name : ''}`, 320, 640);

  // Columna derecha: modo, récord, paleta, cartas, epílogo
  const X = 610;
  const [mName, mSub] = MODE_TXT[snap.mode] || [String(snap.mode || '').toUpperCase(), ''];
  c.font = '900 20px system-ui, sans-serif'; c.textAlign = 'left'; c.fillStyle = '#FFD23F';
  c.fillText(mSub.toUpperCase(), X, 78);
  toonText(c, mName, X, 128, 44, '#FFFFFF', 'left', 10);
  toonText(c, snap.title || '', X, 182, 34, '#FFD23F', 'left', 9);
  // Récord u oleada
  roundRect(c, X, 204, 250, 86, 18); c.fillStyle = '#FFFFFF'; c.fill(); c.lineWidth = 5; c.strokeStyle = OUT; c.stroke();
  c.fillStyle = '#9B5DE5'; c.font = '900 16px system-ui, sans-serif'; c.fillText(snap.statLbl || 'RESULTADO', X + 16, 230);
  c.fillStyle = OUT; c.font = '900 44px system-ui, sans-serif'; c.fillText(String(snap.stat ?? ''), X + 16, 276);
  // Paleta 3 colores
  c.fillStyle = '#FFFFFF'; c.font = '900 16px system-ui, sans-serif'; c.fillText('PALETA', X + 282, 230);
  save.palette.forEach((k, i) => {
    const cx = X + 300 + i * 62, cy = 264;
    c.beginPath(); c.arc(cx, cy, 24, 0, Math.PI * 2); c.fillStyle = PIGMENTS[k]?.color || '#fff'; c.fill();
    c.lineWidth = 5; c.strokeStyle = OUT; c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.7)'; c.beginPath(); c.ellipse(cx - 8, cy - 9, 9, 5, -0.5, 0, Math.PI * 2); c.fill();
  });
  // Cartas y Evoluciones
  c.fillStyle = '#FFFFFF'; c.font = '900 16px system-ui, sans-serif'; c.fillText('CARTAS DE LA RUN', X, 324);
  const icons = [...snap.evos.map((id) => ({ id, evo: true })), ...snap.cards];
  if (!icons.length) { c.fillStyle = '#B9B2D6'; c.font = '700 18px system-ui, sans-serif'; c.fillText('Sin cartas: ¡a puro escupitajo!', X, 360); }
  icons.slice(0, 10).forEach((k, i) => {
    const col = i % 5, row = (i / 5) | 0, x = X + col * 106, y = 336 + row * 100;
    const info = k.evo ? EVOS.find((e) => e.id === k.id) : CARDS.find((cd) => cd.id === k.id);
    roundRect(c, x, y, 92, 88, 16);
    c.fillStyle = k.evo ? '#3A2A12' : '#F6F1FF'; c.fill();
    c.lineWidth = k.evo ? 6 : 4; c.strokeStyle = k.evo ? '#FFD23F' : OUT; c.stroke();
    const im = ims[CARD_IMG[k.id]];
    if (im) contain(c, im, x + 6, y + 4, 80, 78);
    else { c.font = '44px system-ui, sans-serif'; c.textAlign = 'center'; c.fillStyle = OUT; c.fillText(info?.icon || '★', x + 46, y + 60); c.textAlign = 'left'; }
    if (k.evo) { c.fillStyle = '#FFD23F'; c.font = '900 14px system-ui, sans-serif'; c.fillText('★', x + 6, y + 18); }
    else if (k.lv > 1) {
      c.beginPath(); c.arc(x + 82, y + 10, 14, 0, Math.PI * 2); c.fillStyle = '#FFD23F'; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
      c.fillStyle = OUT; c.font = '900 15px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(String(k.lv), x + 82, y + 15); c.textAlign = 'left';
    }
  });
  // Epílogo
  const yE = icons.length > 5 ? 548 : 456;
  if (snap.ending && ENDINGS[snap.ending]) {
    const R = ROUTES[snap.ending];
    roundRect(c, X, yE, 320, 54, 16); c.fillStyle = 'rgba(255,255,255,0.12)'; c.fill();
    c.lineWidth = 3; c.strokeStyle = R?.color || '#FFD23F'; c.stroke();
    c.fillStyle = R?.color || '#FFD23F'; c.font = '900 15px system-ui, sans-serif'; c.fillText(snap.endingNew ? 'EPÍLOGO DESBLOQUEADO' : 'EPÍLOGO', X + 16, yE + 22);
    c.fillStyle = '#FFFFFF'; c.font = '800 20px system-ui, sans-serif'; c.fillText(ENDINGS[snap.ending].title, X + 16, yE + 45);
  }
  // Sello ARKADEN (abajo a la derecha)
  const ark = ims[ARKADEN_LOGO_FILE];
  c.fillStyle = 'rgba(22,20,38,0.6)'; roundRect(c, W - 250, H - 150, 220, 112, 18); c.fill();
  c.fillStyle = '#FFD23F'; c.font = '800 13px system-ui, sans-serif'; c.textAlign = 'center';
  c.fillText(ark ? 'PRESENTADO POR' : 'ARKADEN GAMES', W - 140, H - 130);
  if (ark) contain(c, ark, W - 240, H - 122, 200, 78);
  c.textAlign = 'left';
  return cv;
}

// ---------- Modal de vista previa ----------
let root = null, current = null, busy = false;
function build() {
  root = document.createElement('div');
  root.id = 'sharecard';
  root.className = 'hidden';
  root.innerHTML = `
    <div class="panel candy">
      <div class="prev"><span class="wait">Pintando tu Run Card…</span></div>
      <div class="acts">
        <button class="btn-big candy go" type="button"><span>GUARDAR / COMPARTIR</span></button>
        <button class="btn-big candy close" type="button"><span>CERRAR</span></button>
      </div>
      <div class="msg"></div>
    </div>`;
  document.body.appendChild(root);
  root.addEventListener('pointerdown', (e) => e.stopPropagation());
  root.querySelector('.close').onclick = () => { sfxTap(); root.classList.add('hidden'); };
  root.querySelector('.go').onclick = () => { sfxTap(); share(); };
}

function toBlob(cv) { return new Promise((res) => cv.toBlob(res, 'image/png')); }

async function share() {
  if (!current || busy) return;
  busy = true;
  const msg = root.querySelector('.msg');
  try {
    const blob = await toBlob(current);
    const file = new File([blob], FILE, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'KROMI · Arkaden Games', text: '¡Mira mi run de KROMI!' }); msg.textContent = '¡Compartida!'; }
      catch (e) { if (e?.name !== 'AbortError') download(blob, msg); }
    } else download(blob, msg);
  } catch { msg.textContent = 'No se pudo crear la imagen.'; }
  busy = false;
}
function download(blob, msg) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = FILE;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  msg.textContent = `Guardada como ${FILE}`;
}

export async function openShareCard(snap) {
  if (!root) build();
  const prev = root.querySelector('.prev');
  prev.innerHTML = '<span class="wait">Pintando tu Run Card…</span>';
  root.querySelector('.msg').textContent = '';
  root.classList.remove('hidden');
  current = null;
  current = await renderRunCard(snap);
  current.className = 'card-img';
  prev.replaceChildren(current);
}
export const shareOpen = () => root && !root.classList.contains('hidden');
