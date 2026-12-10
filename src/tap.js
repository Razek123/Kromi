// Toque rápido para los botones de menú (DOM) en pantallas táctiles.
// El 'click' nativo llega tarde (el navegador espera a confirmar que el gesto fue un toque)
// y se pierde si el dedo se desliza un poco. Aquí el botón se activa al levantar el dedo,
// si bajó y subió sobre el mismo botón con poco movimiento, y se descarta el 'click'
// nativo que llega después para que no se active dos veces.
// No toca los controles de juego (sticks, Rayo, Dash): esos se marcan con data-hold.

const SLOP = 26;        // px de movimiento tolerado entre bajar y levantar el dedo
const MAX_HOLD = 1000;  // ms: una pulsación más larga no es un toque
const GHOST = 800;      // ms (desde que se levantó el dedo): ventana para descartar el click nativo

let down = null;        // { id, btn, x, y, t }
let ghostUntil = 0;

export function initFastTap() {
  addEventListener('pointerdown', (e) => {
    ghostUntil = 0;     // un toque nuevo: el click nativo del anterior ya llegó o no llegará
    down = null;
    if (e.pointerType === 'mouse' || !e.isPrimary) return;
    const btn = e.target.closest?.('button');
    if (!btn || btn.disabled || btn.closest('[data-hold]')) return;
    down = { id: e.pointerId, btn, x: e.clientX, y: e.clientY, t: e.timeStamp };
  }, true);

  addEventListener('pointerup', (e) => {
    const d = down; down = null;
    if (!d || d.id !== e.pointerId) return;
    if (e.timeStamp - d.t > MAX_HOLD) return;   // marcas del propio evento: no las altera un cuadro lento
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > SLOP) return;
    if (!d.btn.isConnected || d.btn.disabled) return;
    ghostUntil = e.timeStamp + GHOST;
    d.btn.click();
  }, true);

  addEventListener('pointercancel', () => { down = null; }, true);

  // El click nativo que sigue a un toque ya atendido se descarta (sea cual sea su destino:
  // si el botón abrió un panel, ese click caería sobre el fondo del panel y lo cerraría).
  addEventListener('click', (e) => {
    if (!e.isTrusted || e.timeStamp > ghostUntil) return;   // cuenta cuándo nació el click, no cuándo se atiende
    ghostUntil = 0;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
}
