// v3.8 — Maestría por mundo (repetible) e Hitos del Abismo.
//  Maestría: ★ al vencer al jefe del mundo (Pradera Prisma → El Tintero Mayor · Jardín de Cristal → la
//  Reina). Con ★ se abre ★★ (+20 % vida de enemigos, +25 % Esencia/XP) y con ★★ se abre ★★★ (+35 %, +50 %).
//  Cada estrella se gana venciendo al jefe del mundo con ese nivel elegido; se puede repetir siempre.
//  El nivel elegido se aplica a todas las incursiones del mundo (Grietas, Asalto y Jefe / Jardín).
//  v1.0: Fortaleza de Obsidiana → Lord Monocromo, y ★★★★ Pesadilla (opcional) en los 3 mundos.
//  Hitos del Abismo: oleadas 5, 10, 15, 20 y 25 dan, la primera vez, Esencia + Gemas Beta + Puntos de Rango.
import { save, markDirty } from './storage.js';

export const MASTERY_LV = [
  null,
  { stars: '★', enemy: 1, reward: 1, txt: 'Normal' },
  { stars: '★★', enemy: 1.2, reward: 1.25, txt: '+20 % enemigos · +25 % Esencia/XP' },
  { stars: '★★★', enemy: 1.35, reward: 1.5, txt: '+35 % enemigos · +50 % Esencia/XP' },
  // v1.0 — Modo Pesadilla (opcional): se abre en cada mundo con su ★★★ y tras vencer a Lord Monocromo
  { stars: '★★★★', enemy: 1.7, reward: 2, txt: 'Pesadilla · +70 % enemigos · ×2 Esencia/XP', nightmare: true },
];
export const MASTERY_WORLDS = {
  pradera: { name: 'Pradera Prisma', boss: 'El Tintero Mayor', win: 'boss' },
  jardin: { name: 'Jardín de Cristal', boss: 'la Reina de Cristal', win: 'garden' },
  fortaleza: { name: 'Fortaleza de Obsidiana', boss: 'Lord Monocromo', win: 'fortress' },
};
export const worldOfMode = (m) => (m === 'fortress' ? 'fortaleza' : m === 'garden' ? 'jardin' : m === 'assault' || m === 'boss' || m === 'rift' ? 'pradera' : null);
export const stars = (w) => save.mastery[w] || 0;
// Nivel jugable más alto: el siguiente a las estrellas ganadas (sin ★ aún: solo el nivel 1)
export const maxLevel = (w) => (nightmareOpen(w) ? 4 : Math.min(3, stars(w) + 1));
// ★★★★ Pesadilla: con ★★★ en ese mundo y Lord Monocromo vencido
export const nightmareOpen = (w) => save.monocromo && stars(w) >= 3;
export const selLevel = (w) => Math.max(1, Math.min(maxLevel(w), save.masterySel[w] || 1));
export function setLevel(w, l) {
  if (!MASTERY_WORLDS[w] || l < 1 || l > maxLevel(w)) return false;
  save.masterySel[w] = l; markDirty();
  return true;
}
// Modificadores de la incursión que empieza (dungeon.js lo guarda en dungeon.mastery)
export function masteryFor(mode) {
  const w = worldOfMode(mode);
  if (!w) return null;
  const lvl = selLevel(w), M = MASTERY_LV[lvl];
  return { world: w, lvl, enemy: M.enemy, reward: M.reward };
}
// Victoria contra el jefe del mundo: suma la estrella del nivel jugado. Devuelve el nº de ★ nueva o 0.
export function masteryWin(mode, lvl) {
  const w = worldOfMode(mode);
  if (!w || MASTERY_WORLDS[w].win !== mode) return 0;
  if (lvl <= stars(w)) return 0;
  save.mastery[w] = lvl; markDirty();
  return lvl;
}

// ---------- Hitos del Abismo ----------
// rankWaves: Puntos de Rango expresados en oleadas (6 pts c/u, ranks.js)
export const ABYSS_MILESTONES = [
  { wave: 5, ess: 80, gems: 10, rankWaves: 5 },
  { wave: 10, ess: 150, gems: 20, rankWaves: 10 },
  { wave: 15, ess: 220, gems: 30, rankWaves: 15 },
  { wave: 20, ess: 300, gems: 40, rankWaves: 20 },
  { wave: 25, ess: 400, gems: 60, rankWaves: 30 },
];
export const milestoneAt = (n) => ABYSS_MILESTONES.find((m) => m.wave === n) || null;
export const nextMilestone = () => ABYSS_MILESTONES.find((m) => !save.abyssMs.includes(m.wave)) || null;
// Primera vez que se alcanza un hito: lo marca y devuelve la recompensa (o null)
export function claimMilestone(n) {
  const m = milestoneAt(n);
  if (!m || save.abyssMs.includes(n)) return null;
  save.abyssMs.push(n); markDirty();
  return m;
}
