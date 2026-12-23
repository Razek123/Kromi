// Ajustes compartidos entre el Santuario (lobby.js) y el menú de Pausa (hud.js).
// Control de movimiento: 'floating' (Semi-flotante, por defecto) · 'fixed' (Joystick fijo) · 'dpad' (Cruceta).
// Se guarda en save.settings.moveControl (localStorage) y sube con el resumen de progreso (progressSync.js).
import { save, writeSave } from './storage.js';
import { setMoveControl, MOVE_MODES } from './input.js';

export const MOVE_LABEL = { floating: 'SEMI-FLOTANTE', fixed: 'FIJO', dpad: 'CRUCETA' };
export const moveMode = () => save.settings?.moveControl || 'floating';

export function setMoveMode(mode) {
  if (!MOVE_MODES.includes(mode)) return moveMode();
  save.settings = { ...(save.settings || {}), moveControl: mode };
  save.pad = mode === 'dpad' ? 'dpad' : 'joy';   // campo legado
  setMoveControl(mode);
  writeSave();
  return mode;
}
export const applyMoveMode = () => setMoveControl(moveMode());

// Control segmentado (3 botones) — el mismo en Ajustes y en Pausa
export const moveSegHtml = () => `<div class="mv-seg" role="radiogroup" aria-label="Control de movimiento">${MOVE_MODES.map((m) =>
  `<button class="mv-opt" type="button" role="radio" data-mv="${m}"><i class="mv-ic mv-${m}"></i><b>${MOVE_LABEL[m].replace('-', '-<wbr>')}</b></button>`).join('')}</div>`;
export function paintMoveSeg(root) {
  const cur = moveMode();
  for (const b of root.querySelectorAll('.mv-opt')) { const on = b.dataset.mv === cur; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); }
}
export function bindMoveSeg(root, onPick) {
  for (const b of root.querySelectorAll('.mv-opt')) b.onclick = () => { setMoveMode(b.dataset.mv); paintMoveSeg(root); onPick?.(b.dataset.mv); };
  paintMoveSeg(root);
}
