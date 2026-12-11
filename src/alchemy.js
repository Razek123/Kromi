// Alquimia (v3): desbloqueo y mejora permanente de las Reacciones Cromáticas.
//  - Vapor (Cian+Rojo) y Dash Cromático: libres desde el inicio.
//  - Tormenta (Cian+Oro): al sellar la Grieta 1 o superar por primera vez una Sala 4 (Élite).
//  - Solar (Rojo+Oro) y el Parry "Tragar Tinta": al vencer al Tintero Mayor.
//  - Con Esencia se sube el Daño o el Radio de cada reacción (5 niveles cada uno).
import { save, writeSave } from './storage.js';

export const ALCH_KINDS = ['steam', 'storm', 'solar'];
export const ALCH_MAX = 5;
export const ALCH_COSTS = [30, 60, 100, 160, 240];
const DMG_STEP = 0.15, R_STEP = 0.1;

export const ALCH_INFO = {
  steam: { name: 'Vapor', recipe: ['cyan', 'red'], txt: 'Explosión amplia de doble daño que empuja a todos lejos.', hint: 'Libre desde el inicio' },
  storm: { name: 'Tormenta', recipe: ['cyan', 'gold'], txt: 'Rayo que encadena daño hasta 3 enemigos y los frena.', hint: 'Se desbloquea al sellar la Grieta 1 o superar una Sala 4 (Élite)' },
  solar: { name: 'Solar', recipe: ['red', 'gold'], txt: 'Charco dorado hirviendo que quema 4 s a quien lo pise.', hint: 'Se desbloquea al vencer al Tintero Mayor' },
};
export const PARRY_HINT = 'Se desbloquea al vencer al Tintero Mayor';

export function reactionUnlocked(kind) {
  if (kind === 'storm') return save.purified.length > 0 || save.eliteClear;
  if (kind === 'solar') return save.boss;
  return true;
}
export const parryUnlocked = () => save.boss;

export const alchLevel = (kind, stat) => save.alchemy[kind][stat];
export const dmgMul = (kind) => 1 + DMG_STEP * save.alchemy[kind].dmg;
export const radMul = (kind) => 1 + R_STEP * save.alchemy[kind].r;
export const statText = (stat, l) => (stat === 'dmg' ? `Daño +${Math.round(l * DMG_STEP * 100)}%` : `Radio +${Math.round(l * R_STEP * 100)}%`);
export const alchCost = (kind, stat) => (save.alchemy[kind][stat] >= ALCH_MAX ? null : ALCH_COSTS[save.alchemy[kind][stat]]);

// Compra con la Esencia del jugador (fuente de verdad en juego). true si se aplicó.
export function buyAlchemy(kind, stat, p) {
  const cost = alchCost(kind, stat);
  if (cost === null || !reactionUnlocked(kind) || p.essence < cost) return false;
  p.essence -= cost;
  save.essence = p.essence;
  save.alchemy[kind][stat]++;
  writeSave();
  return true;
}

// Aviso "🔒" la primera vez (por sesión) que se forma una reacción bloqueada.
const warned = new Set();
export function firstLockedWarn(kind) {
  if (warned.has(kind)) return false;
  warned.add(kind);
  return true;
}
