// PALETA (3/3): de todos los colores desbloqueados, solo 3 van equipados en cada partida.
// Los cristales del mapa, los 3 botones en arco sobre el disparo y los Escudos de Color enemigos
// usan exactamente esos 3 (PIGMENT_KEYS se ajusta en el sitio para que todos los módulos lo vean).
// Violeta (Nodo 2-1 · Puente de Cuarzo) y Esmeralda (Nodo 2-2 · Galería de Espejos) se ganan en el Mundo 2.
import { PIGMENT_KEYS, COLORS } from './config.js';
import { save, writeSave, PALETTE_ALL } from './storage.js';
import { ALCH_KINDS, ALCH_INFO, reactionUnlocked } from './alchemy.js';

export const PALETTE_SIZE = 3;
export const PAL_INFO = {
  red: { name: 'Rojo Coral', color: COLORS.red, txt: 'Disparo explosivo en área' },
  cyan: { name: 'Azul Cielo', color: COLORS.cyan, txt: 'Ráfaga veloz que frena' },
  gold: { name: 'Amarillo Sol', color: COLORS.gold, txt: 'Rebota entre enemigos' },
  violet: { name: 'Violeta', color: COLORS.violet, txt: 'Perforante', hint: 'Nodo 2-1 · Puente de Cuarzo' },
  emerald: { name: 'Esmeralda', color: COLORS.emerald, txt: 'Charco ácido que derrite escudos', hint: 'Nodo 2-2 · Galería de Espejos' },
};

// Colores que el jugador ya puede equipar (Violeta y Esmeralda se ganan en el Jardín de Cristal)
export const colorUnlocked = (k) => (k === 'violet' ? save.violet : k === 'emerald' ? save.emerald : PAL_INFO[k] != null);
export const unlockedColors = () => PALETTE_ALL.filter(colorUnlocked);
export const equippedColor = (k) => save.palette.includes(k);

let onChange = null;
export function setPaletteHook(fn) { onChange = fn; }

// Aplica la paleta guardada a PIGMENT_KEYS (mismo arreglo, contenido nuevo)
export function applyPalette() {
  let pal = save.palette.filter(colorUnlocked);
  for (const k of unlockedColors()) if (pal.length < PALETTE_SIZE && !pal.includes(k)) pal.push(k);
  pal = pal.slice(0, PALETTE_SIZE);
  if (pal.join() !== save.palette.join()) { save.palette = [...pal]; writeSave(); }
  const same = pal.length === PIGMENT_KEYS.length && pal.every((k, i) => PIGMENT_KEYS[i] === k);
  if (same) return false;
  PIGMENT_KEYS.splice(0, PIGMENT_KEYS.length, ...pal);
  onChange?.();
  return true;
}

// Toca un color: si está equipado se quita (queda hueco), si no, ocupa el primer hueco.
// Devuelve 'on' | 'off' | 'full' | 'locked'.
export function toggleColor(k) {
  if (!colorUnlocked(k)) return 'locked';
  const i = save.palette.indexOf(k);
  if (i >= 0) {
    if (unlockedColors().length <= PALETTE_SIZE) return 'full';   // con solo 3 colores no hay alternativa
    save.palette.splice(i, 1);
    writeSave();
    return 'off';
  }
  if (save.palette.length >= PALETTE_SIZE) return 'full';
  save.palette.push(k);
  writeSave();
  applyPalette();
  return 'on';
}
export const paletteReady = () => save.palette.length === PALETTE_SIZE;

// Reacciones de Alquimia que forman los 3 colores equipados
export function activeReactions(pal = save.palette) {
  return ALCH_KINDS.filter((k) => ALCH_INFO[k].recipe.every((c) => pal.includes(c)))
    .map((k) => ({ kind: k, on: reactionUnlocked(k) }));
}
