// Splash de estudio ARKADEN GAMES (en cada inicio de la app): 2,2 s visibles sobre obsidiana #161426 con resplandor ámbar.
// El logo entra con escala + fundido + brillo (CSS, solo transform/opacity/filter → compositor) y, si el
// audio ya estaba desbloqueado, suena un micro-jingle armónico. Un toque lo salta. Al terminar se funde
// sobre la pantalla de título de KROMI. Si el logo no carga, queda el nombre en texto.
import { spriteUrl } from './assets.js';
import { sfxStudio } from './audio.js';

const DUR = 2200, FADE = 420, MIN_SEEN = 900;
export const ARKADEN_LOGO = spriteUrl('logo-arkaden-games.webp');

// Devuelve una promesa que se resuelve cuando el splash empieza a desvanecerse (el título ya puede verse).
export function runSplash() {
  const el = document.getElementById('splash');
  if (!el) return Promise.resolve();
  const slot = el.querySelector('.sp-logo');
  const img = new Image();
  img.alt = 'ARKADEN GAMES';
  img.decoding = 'async';
  img.draggable = false;
  img.onerror = () => { slot.innerHTML = '<b class="sp-fb">ARKADEN<small>GAMES</small></b>'; };
  img.src = ARKADEN_LOGO;
  slot.replaceChildren(img);
  return new Promise((resolve) => {
    let done = false, shownAt = 0, tm = 0;
    // El reloj de 2,2 s corre desde que el logo SE VE (no desde que arranca la app): aunque el logo tarde en
    // decodificar, el splash de ARKADEN siempre se ve completo en cada inicio. Tope de 5 s por si nunca carga.
    const go = () => {
      if (shownAt) return;
      shownAt = performance.now();
      el.classList.add('in'); sfxStudio();
      tm = setTimeout(end, DUR);
    };
    const end = () => {
      if (done) return;
      done = true;
      clearTimeout(tm); clearTimeout(cap);
      el.classList.add('out');
      resolve();
      // Sigue capturando el toque durante el fundido: el pointerup/click no cae sobre JUGAR
      setTimeout(() => el.remove(), FADE + 40);
    };
    const t0 = setTimeout(go, 900);   // sin decode() (o lento): entra igual
    img.decode?.().then(() => { clearTimeout(t0); requestAnimationFrame(go); }, () => {});
    const cap = setTimeout(end, 5000);
    // Un toque lo salta, pero solo cuando el logo ya se vio un momento
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); if (shownAt && performance.now() - shownAt > MIN_SEEN) end(); });
  });
}

// En el celular la PWA casi nunca se cierra del todo: si vuelve tras ≥5 min en segundo plano, cuenta como un
// inicio nuevo y el splash de ARKADEN se muestra otra vez encima (el juego ya se pausa solo al ocultarse).
const RESUME_GAP = 5 * 60 * 1000;
let hiddenAt = 0;
addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  if (!hiddenAt || Date.now() - hiddenAt < RESUME_GAP || document.getElementById('splash')) return;
  hiddenAt = 0;
  const el = document.createElement('div');
  el.id = 'splash'; el.setAttribute('aria-label', 'ARKADEN GAMES');
  el.innerHTML = '<div class="sp-glow"></div><div class="sp-logo"></div>';
  document.body.appendChild(el);
  runSplash();
});
