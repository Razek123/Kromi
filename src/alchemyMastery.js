// Maestría de Alquimia por metas (Campaña v1.0 · Parte 3): cada Reacción cuenta sus detonaciones
// (save.alchMastery) y sube sola de nivel. No se compra: se gana jugando.
//  Nv. 1 (base)            efecto estándar
//  Nv. 2 (15 detonaciones) +20 % radio y daño · rompe Postura de Jefes y quiebra escudos/espejos
//  Nv. 3 (45 detonaciones) +35 % daño total · bonus propio (micro-aturdimiento, chispa extra o +4 % Ulti)
import { save, writeSave, ALCH_ALL } from './storage.js';

export const MASTERY_GOALS = [15, 45];
// Bonus de Nv. 3 de cada Reacción: stun = micro-aturdimiento · spark = chispa extra · ulti = +4 % del Rayo
export const MASTERY_BONUS = {
  steam: { kind: 'stun', txt: 'Micro-aturdimiento de 0,5 s a todo lo que empuja' },
  storm: { kind: 'spark', txt: 'Chispa extra: el rayo salta a 1 enemigo más' },
  solar: { kind: 'ulti', txt: 'Cada charco solar recarga +4 % del Rayo Arcoíris' },
  crystal: { kind: 'stun', txt: 'El congelamiento aturde 0,5 s a los vecinos' },
  nova: { kind: 'spark', txt: 'Chispa extra que salta al enemigo más cercano' },
  acid: { kind: 'stun', txt: 'La nube aturde 0,5 s al objetivo' },
  eclipse: { kind: 'ulti', txt: 'Recarga +4 % del Rayo Arcoíris al detonar' },
};
const L2_TXT = '+20 % radio y daño · rompe Postura de Jefes y quiebra escudos y espejos';
const L3_TXT = '+35 % de daño total';

export const masteryCount = (k) => save.alchMastery?.[k] || 0;
export const masteryLevel = (k) => { const n = masteryCount(k); return n >= MASTERY_GOALS[1] ? 3 : n >= MASTERY_GOALS[0] ? 2 : 1; };
// Multiplicadores (se suman a los de la Alquimia comprada, pasivas, Ruta y Aspectos)
export const masteryDmg = (k) => [1, 1, 1.2, 1.35][masteryLevel(k)];
export const masteryRad = (k) => (masteryLevel(k) >= 2 ? 1.2 : 1);
// Meta del siguiente nivel: { have, need, lvl } (need = null en Maestría)
export function masteryProgress(k) {
  const n = masteryCount(k), l = masteryLevel(k);
  return { have: n, need: l >= 3 ? null : MASTERY_GOALS[l - 1], lvl: l };
}
// Texto del efecto que desbloquea el siguiente nivel (o el de Maestría ya ganada)
export function nextMasteryTxt(k) {
  const l = masteryLevel(k);
  if (l === 1) return `Nv. 2: ${L2_TXT}`;
  if (l === 2) return `Nv. 3: ${L3_TXT} · ${MASTERY_BONUS[k].txt}`;
  return `★ Maestría: ${L3_TXT} · ${MASTERY_BONUS[k].txt}`;
}
export const masteryLevelTxt = (lvl) => (lvl === 2 ? L2_TXT : lvl === 3 ? L3_TXT : 'Efecto estándar');
// ¿Cuántas Reacciones van en Nv. ≥ lvl? (Preparación Recomendada del Mapa)
export const reactionsAtLeast = (lvl) => ALCH_ALL.filter((k) => masteryLevel(k) >= lvl).length;

// Suma una detonación. Devuelve el nuevo nivel si acaba de subir (2 o 3), si no 0.
let dirty = 0;
export function recordReaction(k) {
  if (!save.alchMastery || !(k in save.alchMastery)) return 0;
  const before = masteryLevel(k);
  save.alchMastery[k]++;
  const after = masteryLevel(k);
  if (after > before) { writeSave(); dirty = 0; return after; }
  if (++dirty >= 5) { writeSave(); dirty = 0; }   // guardado espaciado (no en cada Reacción)
  return 0;
}

// DEV: todas las Reacciones exactamente al inicio de ese nivel (1 → 0 · 2 → 15 · 3 → 45 detonaciones)
export function devMastery(lvl) {
  const n = lvl >= 3 ? MASTERY_GOALS[1] : lvl === 2 ? MASTERY_GOALS[0] : 0;
  for (const k of ALCH_ALL) save.alchMastery[k] = n;
  writeSave();
}
