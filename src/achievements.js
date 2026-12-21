// v1.0 · 16 Logros (save.achievements = { unlocked, claimed, stats } · se sincroniza en progressSync).
// La mayoría se leen del guardado (etapas, jefes, Abismo…); los de conteo usan stats (achStat).
// Recompensa total: 150 Gemas Prisma + 250 Esencia. Al desbloquear: aviso superior de 3 s (achievementsUI.js).
import { save, writeSave, markDirty } from './storage.js';

const st = (k) => save.achievements?.stats?.[k] || 0;
const b = (v) => (v ? 1 : 0);
const reactions = () => Math.max(st('reactions'), Object.values(save.alchMastery || {}).reduce((a, n) => a + (n | 0), 0));
const bestStars = () => Math.max(0, ...Object.values(save.mastery || {}).map((n) => n | 0));
const RUSH_SUB8 = 8 * 60 * 100;   // 8:00 en centésimas

export const ACHIEVEMENTS = [
  { id: 'first_stroke', name: 'Primer Trazo', desc: 'Completa la etapa 1-1', cat: 'campaign', goal: 1, prog: () => b(save.stages?.includes('1-1')), ess: 50 },
  { id: 'boss_ink', name: 'Tinta Sellada', desc: 'Vence a El Tintero Mayor', cat: 'boss', goal: 1, prog: () => b(save.boss), gems: 5 },
  { id: 'boss_crystal', name: 'Reflejo Roto', desc: 'Vence a La Reina de Cristal', cat: 'boss', goal: 1, prog: () => b(save.reina), gems: 10 },
  { id: 'boss_monochrome', name: 'Color Restaurado', desc: 'Vence a Lord Monocromo', cat: 'boss', goal: 1, prog: () => b(save.monocromo), gems: 15 },
  { id: 'alchemy_25', icon: 'alchemy', name: 'Alquimista Novato', desc: 'Detona 25 Reacciones de Alquimia', cat: 'skill', goal: 25, prog: reactions, gems: 5 },
  { id: 'alchemy_200', icon: 'alchemy', name: 'Maestro del Espectro', desc: 'Detona 200 Reacciones de Alquimia', cat: 'skill', goal: 200, prog: reactions, gems: 10 },
  { id: 'parry_15', icon: 'parry', name: 'Reflejo Perfecto', desc: 'Bloquea 15 golpes con el Escudo Prismático', cat: 'skill', goal: 15, prog: () => st('shieldParry'), gems: 10 },
  { id: 'no_hit_stage', icon: 'parry', name: 'Intocable', desc: 'Supera una etapa o un jefe sin recibir daño', cat: 'skill', goal: 1, prog: () => b(st('noHit')), gems: 15 },
  { id: 'abyss_10', name: 'Descenso al Abismo', desc: 'Llega a la oleada 10 del Abismo', cat: 'abyss', goal: 10, prog: () => save.abyssBest | 0, gems: 10 },
  { id: 'abyss_20', name: 'Borde del Vacío', desc: 'Llega a la oleada 20 del Abismo', cat: 'abyss', goal: 20, prog: () => save.abyssBest | 0, gems: 15 },
  { id: 'espectro_total', icon: 'alchemy', name: 'Pentacromático', desc: 'Activa la carta Espectro Total', cat: 'abyss', goal: 1, prog: () => b(st('spectrum')), gems: 10 },
  { id: 'first_drop_claim', name: 'Coleccionista de Jefes', desc: 'Reclama una recompensa de Botín de Jefe', cat: 'boss', goal: 1, prog: () => b((save.drops?.claimed || []).length), gems: 5 },
  { id: 'three_star_clear', name: 'Perfección Tres Estrellas', desc: 'Consigue ★★★ en un mundo', cat: 'campaign', goal: 3, prog: bestStars, gems: 10 },
  { id: 'lienzo_first_kill', icon: 'mythic', name: 'Rompe-Lienzos', desc: 'Vence a Lienzo Cero por primera vez', cat: 'boss', goal: 1, prog: () => b(save.lienzo), gems: 15 },
  { id: 'boss_rush_sub8', icon: 'mythic', name: 'Contra el Reloj', desc: 'Supera el Asalto de Jefes en menos de 8:00', cat: 'boss', goal: 1, prog: () => b(save.rush?.best > 0 && save.rush.best < RUSH_SUB8), gems: 10 },
  { id: 'equip_anomalia', icon: 'mythic', name: 'Falla en el Lienzo', desc: 'Desbloquea y equipa a Kromi Anomalía', cat: 'campaign', goal: 1, prog: () => b(save.cos?.set === 'skin_anomalia' || st('anomalia')), gems: 5, ess: 200 },
];
export const ACH_TOTAL = ACHIEVEMENTS.length;
export const ACH_CATS = { all: 'Todos', campaign: 'Campaña', boss: 'Jefes', skill: 'Combate', abyss: 'Abismo' };
// Emblema real (ui/ach_*.webp): por logro o por categoría (campaña · jefe · abismo; Combate → parry)
const CAT_ICON = { campaign: 'campaign', boss: 'boss', skill: 'parry', abyss: 'abyss' };
export const achIcon = (A) => A.icon || CAT_ICON[A.cat] || 'campaign';
export const achById = (id) => ACHIEVEMENTS.find((a) => a.id === id);
export const achUnlocked = (id) => !!save.achievements.unlocked[id];
export const achClaimed = (id) => !!save.achievements.claimed[id];
export const achProgress = (A) => Math.min(A.goal, A.prog());
export const achCount = () => ACHIEVEMENTS.filter((A) => achUnlocked(A.id)).length;
export const achClaimable = () => ACHIEVEMENTS.filter((A) => achUnlocked(A.id) && !achClaimed(A.id)).length;
export const rewardText = (A) => [A.gems ? `+${A.gems} Gemas` : '', A.ess ? `+${A.ess} Esencia` : ''].filter(Boolean).join(' · ');

let notify = null;
export function setAchievementNotify(fn) { notify = fn; }

// Revisa todos: desbloquea los cumplidos y avisa (uno por uno, en cola en la UI)
export function checkAchievements() {
  const A = save.achievements;
  let any = false;
  for (const a of ACHIEVEMENTS) {
    if (A.unlocked[a.id] || a.prog() < a.goal) continue;
    A.unlocked[a.id] = true; any = true;
    notify?.(a);
  }
  if (any) markDirty();
  return any;
}
// Contadores (Reacciones, Parries del Escudo…) y marcas de un solo paso (noHit, spectrum, anomalia)
export function achStat(k, n = 1) {
  const S = save.achievements.stats;
  S[k] = (S[k] || 0) + n;
  markDirty();
  checkAchievements();
}
export function achFlag(k) { if (st(k)) return; achStat(k, 1); }

// Reclamar: Gemas a save.gems y Esencia a la cartera del jugador (fuente de verdad en juego)
export function claimAchievement(id, player) {
  const a = achById(id);
  if (!a || !achUnlocked(id) || achClaimed(id)) return false;
  save.achievements.claimed[id] = true;
  if (a.gems) save.gems += a.gems;
  if (a.ess) { player.essence += a.ess; save.essence = player.essence; }
  writeSave();
  return true;
}
export function claimAllAchievements(player) {
  let n = 0;
  for (const a of ACHIEVEMENTS) if (claimAchievement(a.id, player)) n++;
  return n;
}
// Resumen compacto para Firestore (progressSync): ids desbloqueados/reclamados + contadores
export const achSnapshot = () => ({
  desbloqueados: Object.keys(save.achievements.unlocked),
  reclamados: Object.keys(save.achievements.claimed),
  stats: { ...save.achievements.stats },
});
