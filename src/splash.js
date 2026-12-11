// Splash de estudio ARKADEN GAMES (al abrir la app): 1,8 s sobre obsidiana #161426 con resplandor ámbar.
// El logo entra con escala + fundido + brillo (CSS, solo transform/opacity/filter → compositor) y, si el
// audio ya estaba desbloqueado, suena un micro-jingle armónico. Un toque lo salta. Al terminar se funde
// sobre la pantalla de título de KROMI. Si el logo no carga, queda el nombre en texto.
import { spriteUrl } from './assets.js';
import { sfxStudio } from './audio.js';

const DUR = 1800, FADE = 420;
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
    let done = false;
    const go = () => { el.classList.add('in'); sfxStudio(); };
    // Entra cuando el logo está decodificado (sin parpadeo), con tope por si tarda
    const t0 = setTimeout(go, 260);
    img.decode?.().then(() => { clearTimeout(t0); requestAnimationFrame(go); }, () => {});
    const end = () => {
      if (done) return;
      done = true;
      clearTimeout(tm);
      el.classList.add('out');
      resolve();
      // Sigue capturando el toque durante el fundido: el pointerup/click no cae sobre JUGAR
      setTimeout(() => el.remove(), FADE + 40);
    };
    const tm = setTimeout(end, DUR);
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); end(); }, { once: true });
  });
}
