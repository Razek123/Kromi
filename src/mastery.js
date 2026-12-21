// v3.8 — Maestría por mundo (repetible) e Hitos del Abismo.
//  Maestría: ★ al vencer al jefe del mundo (Pradera Prisma → El Tintero Mayor · Jardín de Cristal → la
//  Reina). Con ★ se abre ★★ Difícil y con ★★ se abre ★★★ Maestro (tablas en MASTERY_SCALE).
//  Cada estrella se gana venciendo al jefe del mundo con ese nivel elegido; se puede repetir siempre.
//  El nivel elegido se aplica a todas las incursiones del mundo (Grietas, Asalto y Jefe / Jardín).
//  v1.0: Fortaleza de Obsidiana → Lord Monocromo, y ★★★★ Pesadilla (opcional) en los 3 mundos.
//  Hitos del Abismo: oleadas 5, 10, 15, 20 y 25 dan, la primera vez, Esencia + Gemas Beta + Puntos de Rango.
import { save, markDirty } from './storage.js';

// Escalamiento real por nivel (índice = nivel 0–4; ★ Normal = 1 intacto). difficulty.js lo aplica a enemigos y jefes:
//   hpMul vida · dmgMul daño · cdMul enfriamientos entre ataques · tellMul aviso previo (piso 0,35 s) ·
//   projMul velocidad de proyectiles · dashSpeedMul/dashDistMul embestidas del Tintero y de Lord Monocromo ·
//   extraShots gotas extra en anillos/espirales/abanicos · extraAdds esbirros extra · pstMul Postura de jefes
export const MASTERY_SCALE = {
  hpMul: [1, 1, 1.25, 1.55, 1.95],
  dmgMul: [1, 1, 1.15, 1.35, 1.55],
  cdMul: [1, 1, 0.88, 0.80, 0.68],                    // Parche de Balance: ★★★ = −20 % exacto
  tellMul: [1, 1, 0.92, 0.85, 0.80],
  projMul: [1, 1, 1.10, 1.15, 1.25],                  // ★★★ = +15 %
  dashSpeedMul: [1, 1, 1.18, 1.32, 1.45],
  dashDistMul: [1, 1, 1.20, 1.35, 1.45],
  extraShots: [0, 0, 0, 2, 4],
  extraAdds: [0, 0, 1, 1, 2],
  pstMul: [1, 1, 1.0, 1.1, 1.25],
  healMul: [1, 1, 1, 0.7, 0.15],     // curación entre salas (fuentes, rutas, corazones) · Pesadilla: 15 %
  puddleMul: [1, 1, 1, 1.3, 1.4],    // radio de los charcos del Tintero
  bounceExtra: [0, 0, 0, 1, 1],      // Reina: +1 rebote del Rayo (y división en «Y»)
};
const lvScale = (l) => Object.fromEntries(Object.entries(MASTERY_SCALE).map(([k, v]) => [k, v[l]]));
export const MASTERY_LV = [
  null,
  { stars: '★', enemy: 1, reward: 1, txt: 'Normal', ...lvScale(1) },
  { stars: '★★', enemy: 1.25, reward: 1.25, txt: 'Difícil · +25 % vida · +15 % daño · ataques más rápidos · +25 % Esencia/XP', ...lvScale(2) },
  { stars: '★★★', enemy: 1.55, reward: 1.5, txt: 'Maestro · +55 % vida · +35 % daño · más gotas y esbirros · +50 % Esencia/XP', ...lvScale(3) },
  // v1.0 — Modo Pesadilla (opcional): se abre en cada mundo con su ★★★ y tras vencer a Lord Monocromo
  { stars: '★★★★', enemy: 1.95, reward: 2, txt: 'Pesadilla · +95 % vida · +55 % daño · ×2 Esencia/XP', nightmare: true, ...lvScale(4) },
];
// Tarjeta de etapa del Mapa: nombre corto (dentro de la pastilla) y resumen de 1 línea (debajo), con los
// valores reales de MASTERY_SCALE y de la recompensa
const pct = (k) => `+${Math.round((k - 1) * 100)}%`;
['', 'Normal', 'Difícil', 'Maestro', 'Pesadilla'].forEach((name, l) => {
  const M = MASTERY_LV[l];
  if (!M) return;
  M.name = name;
  M.mods = l === 1 ? 'Dificultad estándar'
    : `${pct(M.hpMul)} Vida · ${pct(M.dmgMul)} Daño · Vel. ${'+'.repeat(l - 1)} · ${pct(M.reward)} Esencia/XP`;
});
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
// v1.0 FASE 2: Pesadilla real → se abre en los 3 mundos al superar 3-3 en ★★★ (o desde el panel DEV)
export const nightmareOpen = () => save.nightmare?.open === true || (!!save.monocromo && stars('fortaleza') >= 3);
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
