// Orientación horizontal obligatoria en celulares/tablets: si el dispositivo táctil está en vertical,
// un overlay caricatura pide girarlo (y al tocar se intenta pantalla completa + bloqueo horizontal).
// En PC (puntero fino) nunca se muestra: la ventana se adapta con bandas.
import { view, onResize } from './canvas.js';
import { isIOS } from './platform.js';

const coarse = matchMedia('(pointer: coarse)');
let el = null, blocked = false, hook = null;

// Intenta pantalla completa + bloqueo horizontal (requiere un gesto del usuario; falla en silencio)
export function lockLandscape() {
  const d = document.documentElement;
  const fs = document.fullscreenElement ? Promise.resolve() : (d.requestFullscreen?.({ navigationUI: 'hide' }) || Promise.resolve());
  return Promise.resolve(fs).then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
}

function check() {
  const want = coarse.matches && view.portrait;
  if (want === blocked) return;
  blocked = want;
  el.classList.toggle('show', want);
  hook?.(want);
}

export function initOrientation(onChange) {
  hook = onChange;
  el = document.getElementById('rotate');
  // iPhone/iPad no permiten bloquear la orientación desde la web: se explica cómo girar
  if (isIOS) { const sub = el.querySelector('.sub'); if (sub) sub.textContent = 'Si no gira, desactiva el bloqueo de rotación en el Centro de control'; }
  el.addEventListener('pointerdown', (e) => { e.stopPropagation(); lockLandscape(); });
  onResize(check);
  coarse.addEventListener?.('change', check);
  check();
}
export const orientationBlocked = () => blocked;
