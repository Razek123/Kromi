// Pantalla de título: logo-cartoon.webp sobre pasto animado (CSS) con partículas arcoíris flotantes.
// Si falta el logo se dibuja uno de respaldo (Kromi ilustrado o vectorial + letras caricatura).
import { drawKromiVector, makeKromiState } from './render/kromi.js';
import { kromiAtlas, logoImg } from './assets.js';
import { COLORS, RAINBOW } from './config.js';
import { haptic } from './fx.js';
import { lockLandscape } from './orient.js';

function fallbackLogo() {
  const c = document.createElement('canvas');
  c.width = 640; c.height = 560;
  const x = c.getContext('2d');
  const k = kromiAtlas?.idle[0];
  if (k) { // Kromi ilustrado (idle 1 del atlas, anclado en su pivote)
    const s = 330 / kromiAtlas.refW;
    x.fillStyle = 'rgba(28,22,48,0.28)';
    x.beginPath(); x.ellipse(320, 352, 128, 26, 0, 0, Math.PI * 2); x.fill();
    x.drawImage(k.cv, 320 - k.ax * s, 362 - k.ay * s, k.w * s, k.h * s);
  } else {
    drawKromiVector(x, makeKromiState({ x: 320, y: 190, r: 112, lookX: 0.1, lookY: 0.3, current: 'cyan', shootFlash: 0.7, line: 3, plain: true }), 0.8);
  }

  // Letras caricatura: relieve inferior, contorno grueso, color plano y brillo superior
  const letters = [['K', COLORS.red], ['R', COLORS.orange], ['O', COLORS.gold], ['M', COLORS.mint], ['I', COLORS.cyan]];
  x.font = '900 132px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  x.textBaseline = 'alphabetic';
  x.lineJoin = 'round';
  const gap = 4, base = 500;
  const widths = letters.map(([l]) => x.measureText(l).width);
  let px = 320 - (widths.reduce((a, b) => a + b, 0) + gap * (letters.length - 1)) / 2;
  letters.forEach(([l, col], i) => {
    const tilt = (i % 2 ? 1 : -1) * 0.05;
    x.save();
    x.translate(px + widths[i] / 2, base);
    x.rotate(tilt);
    x.translate(-widths[i] / 2, 0);
    x.lineWidth = 20; x.strokeStyle = COLORS.outline;
    x.strokeText(l, 0, 10);
    x.fillStyle = COLORS.outline; x.fillText(l, 0, 10);
    x.strokeText(l, 0, 0);
    x.fillStyle = col; x.fillText(l, 0, 0);
    x.save();
    x.beginPath(); x.rect(-10, -120, widths[i] + 20, 52); x.clip();
    x.fillStyle = 'rgba(255,255,255,0.45)'; x.fillText(l, 0, 0);
    x.restore();
    x.restore();
    px += widths[i] + gap;
  });
  return c;
}

export function titleLoading(on) {
  const btn = document.getElementById('play-btn');
  btn.disabled = on;
  btn.textContent = on ? 'Cargando…' : 'JUGAR';
}

// Partículas arcoíris: elementos DOM animados solo con transform (compositor), tope fijo de 22.
function spawnTitleFx(root) {
  if (root.childElementCount) return;
  const frag = document.createDocumentFragment();
  for (let i = 0; i < 22; i++) {
    const n = document.createElement('i');
    const star = i % 4 === 3;
    if (star) n.className = 'star';
    n.style.cssText = `left:${(Math.random() * 96).toFixed(1)}%;--s:${(star ? 14 : 9) + Math.random() * 10}px;` +
      `--c:${RAINBOW[i % RAINBOW.length]};--d:${(7 + Math.random() * 6).toFixed(1)}s;--dl:${(-Math.random() * 12).toFixed(1)}s;` +
      `--sx:${(Math.random() * 60 - 30).toFixed(0)}px`;
    frag.appendChild(n);
  }
  root.appendChild(frag);
}

export function showTitle() {
  const overlay = document.getElementById('title');
  const slot = document.getElementById('logo-slot');
  const btn = document.getElementById('play-btn');

  spawnTitleFx(overlay.querySelector('.fx'));
  if (logoImg) { logoImg.alt = 'KROMI'; slot.replaceChildren(logoImg); }
  else slot.replaceChildren(fallbackLogo());

  return new Promise((resolve) => {
    btn.addEventListener('click', () => {
      // Gesto del usuario: pantalla completa + bloqueo horizontal (si el navegador lo permite)
      lockLandscape();
      haptic(12);
      overlay.classList.add('hidden');
      setTimeout(() => { overlay.style.display = 'none'; }, 400);
      resolve();
    }, { once: true });
  });
}
