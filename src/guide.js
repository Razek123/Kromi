// Mini-guía de la primera partida: 3 burbujas flotantes sobre Kromi, sin pausar el juego.
// 1) Arrastra para moverte → 2) Absorbe cristales de color → 3) Purifica las 2 Grietas.
import { view } from './canvas.js';
import { camera } from './camera.js';
import { save, writeSave } from './storage.js';

const STEPS = ['Pulgar izquierdo: muévete', 'Absorbe cristales de color', 'Purifica las 2 Grietas'];
const g = { on: false, step: 0, t: 0, moved: 0, lx: 0, ly: 0, absorbs0: 0, el: null, txt: null, shown: false, tf: '' };

export function initGuide(hudRoot, pl) {
  g.on = !save.tutorial && save.purified.length === 0;
  if (!g.on) return;
  const el = document.createElement('div');
  el.id = 'guide';
  el.innerHTML = '<div class="b"><span class="n">1</span><span class="m"></span></div>';
  hudRoot.appendChild(el);
  g.el = el; g.n = el.querySelector('.n'); g.txt = el.querySelector('.m');
  g.lx = pl.x; g.ly = pl.y; g.absorbs0 = pl.absorbs;
  setStep(0);
}

function setStep(i) {
  g.step = i; g.t = 0;
  if (i >= STEPS.length) { finish(); return; }
  g.n.textContent = i + 1;
  g.txt.textContent = STEPS[i];
  // Re-dispara la animación de entrada en cada paso
  g.el.classList.remove('show'); g.shown = false;
}

function finish() {
  g.on = false;
  save.tutorial = true; writeSave();
  if (g.el) { g.el.classList.remove('show'); setTimeout(() => g.el?.remove(), 500); }
}

// visible: jugando en el mapa, sin menús ni transiciones.
export function updateGuide(dt, pl, visible, inDungeon) {
  if (!g.on) return;
  g.t += dt;
  // Progreso de cada paso
  if (g.step === 0) {
    g.moved += Math.hypot(pl.x - g.lx, pl.y - g.ly);
    if (g.moved >= 150 && g.t > 1.2) setStep(1);
  } else if (g.step === 1) {
    if (pl.absorbs > g.absorbs0 && g.t > 0.8) setStep(2);
  } else if (g.step === 2) {
    if (g.t > 6 || inDungeon) setStep(3);
  }
  g.lx = pl.x; g.ly = pl.y;
  if (!g.on) return;
  const show = visible && !pl.dead && g.t > 0.25;
  if (show !== g.shown) { g.shown = show; g.el.classList.toggle('show', show); }
  if (!show) return;
  // Sigue a Kromi (en píxeles CSS), por encima de su cabeza
  const s = view.scale;
  const x = (pl.x - camera.x + view.w / 2) * s, y = (pl.y - camera.y + view.h / 2 - 66) * s;
  const tf = `translate(${x.toFixed(0)}px,${y.toFixed(0)}px)`;
  if (tf !== g.tf) { g.tf = tf; g.el.style.transform = tf; }
}

export const guideActive = () => g.on;
export const guideStep = () => g.step;
