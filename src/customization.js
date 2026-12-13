// Vestidor: 6 colores de gelatina y 6 Sets Completos de disfraz (+ "Sin disfraz", ver data/costumes.js).
// Compra con Esencia o Logro, equipar, vista previa (el Santuario muestra lo que tocas antes de
// comprarlo), avisos de Logro y la ventaja pasiva del set equipado.
import { save, writeSave, markDirty } from './storage.js';
import { COSTUMES, PERK } from './data/costumes.js';

// hue: tono destino del cuerpo (null = original). squeeze: cuánto se comprime la variación de tono
// del sprite alrededor del destino. sat/light: ajuste fino. cycle: Prisma Iridiscente rota el tono.
export const JELLY = [
  { id: 'mint', name: 'Menta Original', cost: 0, hue: null, swatch: '#57D9A3' },
  { id: 'coral', name: 'Fresa Coral', cost: 30, hue: 352, squeeze: 0.45, sat: 1.05, light: 1.0, swatch: '#FF6B81' },
  { id: 'glacial', name: 'Cian Glacial', cost: 30, hue: 196, squeeze: 0.5, sat: 1.05, light: 1.04, swatch: '#3CC8F4' },
  { id: 'solar', name: 'Oro Solar', cost: 50, hue: 44, squeeze: 0.35, sat: 1.15, light: 1.02, swatch: '#FFC93C' },
  { id: 'lavender', name: 'Lavanda Cósmica', cost: 70, hue: 272, squeeze: 0.45, sat: 0.95, light: 1.04, swatch: '#A98BFF' },
  { id: 'prism', name: 'Prisma Iridiscente', cost: 150, hue: 0, squeeze: 0.45, sat: 1.05, light: 1.02, cycle: true, swatch: 'conic-gradient(#FF6B81,#FFC93C,#57D9A3,#3CC8F4,#A98BFF,#FF6B81)' },
  // Temporada 0 (carril Gratis del Pase): no se compran, se reclaman en TEMPORADA
  { id: 'obsidiana_ambar', name: 'Obsidiana Ámbar', cost: 0, season: { lv: 5, lane: 'free' }, hue: 32, squeeze: 0.3, sat: 1.15, light: 0.72, swatch: 'linear-gradient(135deg,#2B2140 0 38%,#FFB13C 100%)' },
  // v1.0 — Recompensa exclusiva de la Fortaleza de Obsidiana (vencer a Lord Monocromo)
  { id: 'forja_solar', name: 'Forja Solar', cost: 0, reward: 'monocromo', hue: 36, squeeze: 0.28, sat: 1.3, light: 0.96, swatch: 'linear-gradient(135deg,#161426 0 30%,#FFB82E 62%,#FFE7A3 100%)' },
  { id: 'galaxia_neon', name: 'Galaxia Neón', cost: 0, season: { lv: 12, lane: 'free' }, hue: 292, squeeze: 0.55, sat: 1.25, light: 0.98, swatch: 'radial-gradient(circle at 32% 30%,#fff 0 6%,#FF6BF2 14%,#7B3CFF 58%,#1B1240)' },
];

export const jellyById = (id) => JELLY.find((j) => j.id === id) || JELLY[0];

// v1.0 — Paleta de recoloreado por máscara de cuerpo (render/jellyMask.js): tono base, tono de sombra y tono de
// brillo de la gelatina. La luminancia original de cada píxel se conserva (×light); el tono se elige entre
// sombra → base → brillo según esa luminancia. hue: tono base (el Prisma lo pasa girando).
export function jellyPalette(J, hue = J.hue) {
  const warm = hue < 70 || hue > 300;   // en los cálidos la sombra va hacia el rojo/morado, el brillo hacia el oro
  return {
    base: hue,
    shadow: hue + (warm ? -14 : 12),
    light: hue + (warm ? 14 : -10),
    sat: J.sat ?? 1,
    lMul: J.light ?? 1,
    squeeze: (J.squeeze ?? 0.45) * 0.5,   // variación de tono del sprite que se conserva (rebotes de luz)
  };
}
export const costumeById = (id) => COSTUMES.find((c) => c.id === id) || COSTUMES[0];

// Vista previa del Vestidor (null = lo equipado)
const preview = { color: null, set: null };
export function setPreview(kind, id) { preview[kind] = id; }
export function clearPreview() { preview.color = null; preview.set = null; }
export const shownColor = () => preview.color || save.cos.color;
export const shownCostume = () => preview.set || save.cos.set;

// ---------- Logros que regalan disfraces ----------
// Progreso actual de la meta de un set (0..n)
export function goalProgress(C) {
  const g = C.goal;
  if (!g) return 0;
  const v = g.key === 'reacts' ? save.reacts : g.key === 'boss' ? +save.boss : g.key === 'reina' ? +save.reina : save.abyssBest;
  return Math.min(g.n, v);
}
const achieved = (C) => !!C.goal && goalProgress(C) >= C.goal.n;

export const owned = (kind, id) => (kind === 'color' ? save.cos.colors.includes(id)
  : id === 'none' || save.cos.sets.includes(id) || achieved(costumeById(id)));
export const equipped = (kind, id) => (kind === 'color' ? save.cos.color : save.cos.set) === id;
// Los sets de Logro no se compran: se ganan (quien tenía el accesorio antiguo conserva su set).
// Lo de Temporada (gelatinas y disfraces con `season`) tampoco: se reclama en el Pase.
const itemOf = (kind, id) => (kind === 'color' ? jellyById(id) : costumeById(id));
export const locked = (kind, id) => !owned(kind, id) && (!!itemOf(kind, id).season || !!itemOf(kind, id).reward || (kind === 'set' && !!costumeById(id).goal));
export const seasonLock = (kind, id) => (locked(kind, id) ? itemOf(kind, id).season || null : null);
// Texto del requisito de algo bloqueado (Logro o Pase de Temporada)
export function lockHint(kind, id) {
  const it = itemOf(kind, id);
  if (it.reward === 'monocromo') return 'Vence a Lord Monocromo (Mundo 3)';
  if (it.season) return `Pase de Temporada · Nivel ${it.season.lv}${it.season.lane === 'prem' ? ' Premium' : ''}`;
  return it.goal?.hint || '';
}
export const price = (kind, id) => (kind === 'color' ? jellyById(id) : costumeById(id)).cost;

export function equip(kind, id) {
  if (!owned(kind, id)) return false;
  if (kind === 'color') save.cos.color = id; else save.cos.set = id;
  writeSave();
  return true;
}

// Compra (y equipa). Devuelve 'ok' | 'poor' | 'locked' | 'owned'.
export function buy(kind, id, player) {
  if (owned(kind, id)) return 'owned';
  if (locked(kind, id)) return 'locked';
  const cost = price(kind, id);
  if (player.essence < cost) return 'poor';
  player.essence -= cost; save.essence = player.essence;
  (kind === 'color' ? save.cos.colors : save.cos.sets).push(id);
  equip(kind, id);
  return 'ok';
}

// Revisa los Logros: la primera vez que se cumple uno avisa (onUnlock) y enciende el punto rojo del
// Vestidor (save.cos.fresh, se apaga al abrir el Vestidor). Barato: llamar tras cada Reacción/victoria.
let onUnlock = null;
export function setCostumeUnlockHook(fn) { onUnlock = fn; }
export function checkCostumeGoals() {
  let any = false;
  for (const C of COSTUMES) {
    if (!C.goal || save.cos.annc.includes(C.id) || !achieved(C)) continue;
    save.cos.annc.push(C.id);
    if (!save.cos.sets.includes(C.id)) save.cos.sets.push(C.id);
    if (!save.cos.fresh.includes(C.id)) save.cos.fresh.push(C.id);
    any = true;
    onUnlock?.(C);
  }
  if (any) writeSave();
  return any;
}
// Recompensa de gelatina (Forja Solar): queda en el Vestidor, sin equiparla a la fuerza
export function grantJelly(id) {
  if (save.cos.colors.includes(id)) return false;
  save.cos.colors.push(id); writeSave();
  return true;
}
export const freshCostumes = () => save.cos.fresh.length > 0;
export function seeCostumes() { if (save.cos.fresh.length) { save.cos.fresh = []; writeSave(); } }

// Contador de por vida de Reacciones detonadas (meta del Mago Prisma)
export function countReaction() {
  save.reacts++;
  markDirty();
  if (save.reacts >= 25 && !save.cos.annc.includes('wizard')) checkCostumeGoals();
}

// ---------- Ventaja pasiva del set equipado ----------
const on = (k) => costumeById(save.cos.set).perk === k;
// Rey de Cromalia: Esencia de cofres y barriles ×1,15 (entero; exact = redondeo, si no aleatorio
// con el valor esperado justo, para drops pequeños como el barril de 5)
export function chestEss(v, exact = false) {
  const x = v * cosPerk.essMul();
  return exact ? Math.round(x) : Math.floor(x) + (Math.random() < x - Math.floor(x) ? 1 : 0);
}
export const cosPerk = {
  paintMul: () => (on('paint') ? 1 + PERK.paint : 1),
  // Cyber Arcade +8 % · Astro Prisma +12 % (con chispas estelares en la estela del disparo)
  shotMul: () => (on('shot') ? 1 + PERK.shot : on('astro') ? 1 + PERK.astro : 1),
  starTrail: () => on('astro'),
  // Campeón Arkaden: +10 % daño de las Reacciones y +10 % de toda la Esencia recogida
  reactDmg: () => (on('arkaden') ? 1 + PERK.arkReact : 1),
  essAll: () => (on('arkaden') ? 1 + PERK.arkEss : 1),
  reactRad: () => (on('react') ? 1 + PERK.react : 1),
  essMul: () => (on('ess') ? 1 + PERK.ess : 1),
  hpBonus: () => (on('hp') ? PERK.hp : 0),
  dashRate: () => (on('dash') ? 1 + PERK.dash : 1),
};
