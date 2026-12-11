// Botones de menú (DOM) instantáneos en pantallas táctiles.
// El 'click' nativo llega tarde (el navegador espera a confirmar que el gesto fue un toque), así que:
//  · Botón normal (HUD, menú, pausa, ajustes, modales): se activa en el mismo pointerdown.
//  · Botón dentro de una lista con scroll (Vestidor, Códice, tienda, misiones, cartas largas): se activa
//    al levantar el dedo si casi no se movió, para que arrastrar la lista no pulse nada.
// En ambos casos se descarta el 'click' nativo que llega después, para que no se active dos veces
// (si el botón abrió un panel, ese click caería sobre el fondo del panel y lo cerraría).
// No toca los controles de juego (sticks, Rayo, Dash, orbes): esos se marcan con data-hold.

const SLOP = 26;        // px de movimiento tolerado entre bajar y levantar el dedo (listas con scroll)
const MAX_HOLD = 1000;  // ms: una pulsación más larga no es un toque
const GHOST = 800;      // ms (desde que se levantó el dedo): ventana para descartar el click nativo

let down = null;        // { id, btn, x, y, t } (solo botones en listas con scroll)
let ghostUntil = 0;
let instantPtr = -1;    // dedo que ya activó un botón instantáneo: su click nativo se descarta

// ¿El botón vive dentro de un contenedor que se desplaza? (overflow auto/scroll con contenido de sobra)
function inScroller(btn) {
  for (let n = btn.parentElement; n && n !== document.body; n = n.parentElement) {
    const oy = getComputedStyle(n).overflowY, ox = getComputedStyle(n).overflowX;
    if ((oy === 'auto' || oy === 'scroll') && n.scrollHeight > n.clientHeight + 2) return true;
    if ((ox === 'auto' || ox === 'scroll') && n.scrollWidth > n.clientWidth + 2) return true;
  }
  return false;
}

export function initFastTap() {
  addEventListener('pointerdown', (e) => {
    ghostUntil = 0;     // un toque nuevo: el click nativo del anterior ya llegó o no llegará
    down = null;
    if (e.pointerType === 'mouse' || !e.isPrimary) return;
    const btn = e.target.closest?.('button');
    if (!btn || btn.disabled || btn.closest('[data-hold]')) return;
    if (inScroller(btn)) {
      down = { id: e.pointerId, btn, x: e.clientX, y: e.clientY, t: e.timeStamp };
      return;
    }
    // Instantáneo: no llega al canvas ni crea joystick; el click nativo posterior se descarta
    e.stopPropagation();
    instantPtr = e.pointerId;
    ghostUntil = Infinity;
    btn.click();
  }, true);

  addEventListener('pointerup', (e) => {
    if (e.pointerId === instantPtr) { instantPtr = -1; ghostUntil = e.timeStamp + GHOST; return; }
    const d = down; down = null;
    if (!d || d.id !== e.pointerId) return;
    if (e.timeStamp - d.t > MAX_HOLD) return;   // marcas del propio evento: no las altera un cuadro lento
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > SLOP) return;
    if (!d.btn.isConnected || d.btn.disabled) return;
    ghostUntil = e.timeStamp + GHOST;
    d.btn.click();
  }, true);

  addEventListener('pointercancel', (e) => {
    down = null;
    if (e.pointerId === instantPtr) { instantPtr = -1; ghostUntil = e.timeStamp + GHOST; }
  }, true);

  addEventListener('click', (e) => {
    if (!e.isTrusted || e.timeStamp > ghostUntil) return;   // cuenta cuándo nació el click, no cuándo se atiende
    ghostUntil = 0;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
}
