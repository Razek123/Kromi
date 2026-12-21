// v1.0 · Ecos del Abismo: moneda EXCLUSIVA del Abismo Infinito (economía separada de la Esencia amarilla del
// Taller de Campaña). Caen solo en el Abismo, se guardan en save.abyssEchoes (+ Firestore vía progressSync) y se
// gastan en el Altar del Abismo:
//  · Mejoras permanentes (solo valen dentro del Abismo): monedas iniciales, suerte de cartas Raras/Épicas,
//    descuento del Mercader y Maestría de Reacción inicial.
//  · Bendiciones Pre-Run: se compran para UNA incursión y se consumen al entrar.
import { save, writeSave } from './storage.js';

export const ECHO_UP = {
  coins: { name: 'Bolsa del Abismo', max: 5, costs: [40, 90, 160, 260, 400], fx: (l) => `Empiezas con +${l * 30} Esencia de incursión` },
  luck: { name: 'Suerte Prismática', max: 5, costs: [60, 130, 220, 340, 500], fx: (l) => `+${l * 4} pts de probabilidad de cartas Raras/Épicas` },
  merchant: { name: 'Trato del Mercader', max: 5, costs: [50, 110, 190, 300, 450], fx: (l) => `Mercader del Abismo −${l * 6} %` },
  mastery: { name: 'Reacción Despierta', max: 3, costs: [120, 260, 480], fx: (l) => `Empiezas con ${l} carta${l === 1 ? '' : 's'} de Reacción` },
};
export const ECHO_UP_IDS = Object.keys(ECHO_UP);
export const echoLevel = (id) => save.abyssUp?.[id] || 0;
export const echoCost = (id) => (echoLevel(id) >= ECHO_UP[id].max ? null : ECHO_UP[id].costs[echoLevel(id)]);
export function buyEchoUp(id) {
  const c = echoCost(id);
  if (c === null || save.abyssEchoes < c) return false;
  save.abyssEchoes -= c;
  save.abyssUp[id]++;
  writeSave();
  return true;
}

// Bendiciones Pre-Run (una incursión). Máximo 3 a la vez.
export const ECHO_BLESS = {
  vigor: { name: 'Vigor Abisal', cost: 35, icon: 'heart', txt: '+25 % de vida máxima en esta incursión' },
  card: { name: 'Carta Inicial', cost: 45, icon: 'card', txt: 'Empiezas eligiendo una carta Rara o mejor' },
  prism: { name: 'Prisma Cargado', cost: 30, icon: 'rainbow', txt: 'Empiezas con el Rayo Arcoíris lleno' },
  reroll: { name: 'Dado Extra', cost: 25, icon: 'dice', txt: '+2 cambios de carta en esta incursión' },
};
export const MAX_BLESS = 3;
export function toggleBless(id) {
  const cur = save.abyssBless, i = cur.indexOf(id);
  if (i >= 0) { cur.splice(i, 1); save.abyssEchoes += ECHO_BLESS[id].cost; writeSave(); return true; }   // devolución íntegra antes de entrar
  if (cur.length >= MAX_BLESS || save.abyssEchoes < ECHO_BLESS[id].cost) return false;
  save.abyssEchoes -= ECHO_BLESS[id].cost;
  cur.push(id);
  writeSave();
  return true;
}
// Al entrar al Abismo: devuelve las bendiciones y las consume
export function takeBlessings() {
  const out = save.abyssBless.slice();
  save.abyssBless = [];
  writeSave();
  return out;
}

export function addEchoes(n) {
  n = Math.max(0, Math.round(n));
  if (!n) return 0;
  save.abyssEchoes += n;
  return n;
}
