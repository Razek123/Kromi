// v1.0 · Abismo Infinito PRO: ciclos de 20 oleadas, rotación de jefes, niveles por ciclo, anomalías, refuerzos,
// Pactos de Riesgo, multiplicador de Descenso y Ecos del Abismo. Solo reglas y estado: dungeon.js lo aplica.
//
// Ciclo de 20 (se repite: 21–40, 41–60…):
//   · 3, 8, 13, 18 → Mini-Jefe Espectro Espejismo
//   · 5 Tintero · 10 Reina · 15 Lord Monocromo · 20 Lienzo Cero (1 Sello del Lienzo) → Estación de descanso
//   · 4, 7, 11, 14, 17 → Anomalía (una oleada): Dorada · Lluvia de Pigmento · Duelo Sin Curación
// Nivel de jefes por ciclo: Nv1 Base (1–20) · Nv2 Furioso (21–40: +35 % vida, ritmo ★★★, Reina +1 rebote)
//   · Nv3 Abisal (41+: patrones de Pesadilla ★★★★ + afijo cromático). Refuerzos extra desde 21, 41 y 61.
import { abyssPactK } from './difficulty.js';

export const CYCLE = 20;
export const MINI_SLOTS = [3, 8, 13, 18];
export const BOSS_SLOTS = { 5: 'tintero', 10: 'reina', 15: 'lord_monocromo', 20: 'lienzo_cero' };
export const ANOMALY_SLOTS = [4, 7, 11, 14, 17];
export const TIERS = [null,
  { n: 1, name: 'Nv1 · Base', hp: 1, diff: 1, affix: false },
  { n: 2, name: 'Nv2 · Furioso', hp: 1.35, diff: 3, affix: false },
  { n: 3, name: 'Nv3 · Abisal', hp: 1.7, diff: 4, affix: true },
];
export const ANOMALIES = {
  gold: { name: 'OLEADA DORADA', sub: 'Slimes de tesoro veloces: sueltan Esencia y Ecos', icon: 'bag', c: '#FFD23F' },
  pigment: { name: 'LLUVIA DE PIGMENTO', sub: 'El Rayo se carga solo · horda intensa', icon: 'rainbow', c: '#FF6FB5' },
  nodmg: { name: 'DUELO SIN CURACIÓN', sub: 'Sin curarte. Sin daño recibido: doble carta', icon: 'swords', c: '#FF4D6D' },
};
const ANOM_IDS = Object.keys(ANOMALIES);
// Pactos de Riesgo (elige 1–3 antes de entrar): ×puntaje del Ranking semanal y +30 % de Ecos
export const PACTS = {
  speed: { name: 'Furia Veloz', txt: 'Enemigos +20 % velocidad', score: 0.25, icon: 'bolt' },
  bosshp: { name: 'Jefes Colosales', txt: 'Jefes +25 % vida', score: 0.2, icon: 'skull' },
  heal: { name: 'Sangre Seca', txt: 'Curación −30 %', score: 0.25, icon: 'heart' },
};
export const PACT_IDS = Object.keys(PACTS);
export const PACT_ECHO = 0.3;
export const DESCEND_STEP = 0.15;   // cada Descenso desde una Estación: +15 % de puntaje y Ecos

// Estado de la incursión (lo reinicia startAbyssRun y lo congela/restaura abyssSave.js)
export const abyss = { pacts: [], seed: 0, mult: 1, descents: 0, echoes: 0, anomaly: null, sub: 0, stations: 0 };

export function startAbyssRun(pacts = [], seed = (Math.random() * 1e6) | 0) {
  Object.assign(abyss, { pacts: pacts.filter((p) => PACTS[p]).slice(0, 3), seed, mult: 1, descents: 0, echoes: 0, anomaly: null, sub: 0, stations: 0 });
  applyPacts();
}
export function applyPacts() {
  abyssPactK.spd = abyss.pacts.includes('speed') ? 1.2 : 1;
  abyssPactK.heal = abyss.pacts.includes('heal') ? 0.7 : 1;
}
export function endAbyssRun() { abyss.pacts = []; abyss.anomaly = null; abyssPactK.spd = 1; abyssPactK.heal = 1; }
export const hasPact = (id) => abyss.pacts.includes(id);

// Oleada n (desde 1) → { slot, cycle, tier, kind: 'mini'|'boss'|'anomaly'|'combat', boss, anomaly }
export function waveInfo(n) {
  const slot = ((n - 1) % CYCLE) + 1, cycle = Math.floor((n - 1) / CYCLE), tier = Math.min(3, cycle + 1);
  const out = { n, slot, cycle, tier, kind: 'combat', boss: null, anomaly: null };
  if (MINI_SLOTS.includes(slot)) out.kind = 'mini';
  else if (BOSS_SLOTS[slot]) { out.kind = 'boss'; out.boss = BOSS_SLOTS[slot]; }
  else if (ANOMALY_SLOTS.includes(slot)) { out.kind = 'anomaly'; out.anomaly = ANOM_IDS[(slot + cycle * 2 + abyss.seed) % ANOM_IDS.length]; }
  return out;
}
export const tierOf = (n) => TIERS[waveInfo(n).tier];
// Refuerzos extra de las oleadas normales: 21+ · 41+ · 61+
export const subWaves = (n) => (n > 60 ? 3 : n > 40 ? 2 : n > 20 ? 1 : 0);
// Estación justo después de cada jefe (5, 10, 15, 20…)
export const stationAfter = (n) => waveInfo(n).kind === 'boss';

// Multiplicadores de recompensa
export const scoreMul = () => +((1 + abyss.pacts.reduce((a, p) => a + PACTS[p].score, 0)) * abyss.mult).toFixed(2);
export const echoMul = (nightmare = false) => (1 + (abyss.pacts.length ? PACT_ECHO : 0)) * abyss.mult * (nightmare ? 2 : 1);
// Ecos por oleada superada / mini-jefe / jefe
export const echoesForWave = (n, kind) => (kind === 'boss' ? 25 + 10 * (TIERS[waveInfo(n).tier].n - 1) : kind === 'mini' ? 12 : 1 + Math.floor(n / 5));
// Descender desde una Estación: más puntaje y más Ecos
export function descend() { abyss.descents++; abyss.mult = +(1 + DESCEND_STEP * abyss.descents).toFixed(2); return abyss.mult; }

// Mercader del Abismo (precios en Esencia de la incursión; Trato del Mercader descuenta)
export const MERCHANT = {
  heal: { name: 'Curación', txt: 'Recupera 50 % de vida', base: 60, icon: 'heart' },
  slot: { name: '+1 Ranura', txt: 'Una ranura de carta más (máx. 8)', base: 150, icon: 'card' },
  level: { name: 'Subir Carta', txt: 'Sube de nivel una carta equipada', base: 90, icon: 'up' },
  epic: { name: 'Carta Épica', txt: 'Elige entre 3 cartas Épicas o mejores', base: 140, icon: 'gem' },
};
export const merchantPrice = (id, n, lvl = 0) => Math.round(MERCHANT[id].base * (1 + Math.floor((n - 1) / 20) * 0.35) * (1 - 0.06 * lvl) / 5) * 5;
