// Misiones diarias: 3 por día elegidas de forma determinística a partir de la fecha local (YYYY-MM-DD).
// El progreso se registra en vivo en cualquier modo; al reclamar dan Esencia + XP, y las 3 reclamadas
// abren el Cofre Diario (+60 de Esencia).
import { chestEss } from './customization.js';
import { save, markDirty, writeSave } from './storage.js';
import { localDay, addXp } from './progress.js';
import { addSeasonXp } from './seasonpass.js';

// kind → texto, objetivos posibles y premio base
export const POOL = {
  kill: { text: (n) => `Derrota ${n} enemigos`, ns: [12, 15, 20], ess: 30, xp: 40 },
  crystal: { text: (n) => `Absorbe ${n} cristales`, ns: [20, 25, 30], ess: 25, xp: 35 },
  beam: { text: (n) => `Usa el Rayo Arcoíris ${n} ${n > 1 ? 'veces' : 'vez'}`, ns: [2, 3], ess: 35, xp: 45 },
  arena: { text: (n) => `Completa ${n} Arena${n > 1 ? 's' : ''} o Grieta${n > 1 ? 's' : ''}`, ns: [1, 2], ess: 40, xp: 50 },
  clean: { text: (n) => `Limpia ${n} zonas de tinta`, ns: [15, 20], ess: 25, xp: 35 },
  brute: { text: (n) => `Derrota ${n} Brutos de Tinta`, ns: [3, 4, 5], ess: 35, xp: 45 },
  essence: { text: (n) => `Recolecta ${n} de Esencia`, ns: [60, 80, 100], ess: 30, xp: 40 },
  react: { text: (n) => `Provoca ${n} Reacciones Cromáticas`, ns: [6, 8, 10], ess: 40, xp: 50 },
  shield: { text: (n) => `Rompe ${n} Escudos de Color`, ns: [3, 4, 5], ess: 40, xp: 50 },
};
export const BONUS_ESS = 60;
export const bonusEss = () => chestEss(BONUS_ESS, true);   // Cofre Diario (+15 % con Rey de Cromalia)
// "Limpiar una zona de tinta" = 8 manchas de color sobre suelo corrupto
const CLEAN_SPLATS = 8;

// PRNG determinístico (mulberry32) sembrado con la fecha
function seeded(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => {
    h = (h + 0x6D2B79F5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateFor(day) {
  const rnd = seeded('kromi-' + day);
  const kinds = Object.keys(POOL);
  for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
  return kinds.slice(0, 3).map((kind) => {
    const ns = POOL[kind].ns;
    return { kind, n: ns[Math.floor(rnd() * ns.length)], prog: 0, claimed: false };
  });
}

// Si cambió el día (o el guardado no tiene misiones válidas) se generan las de hoy.
export function ensureToday() {
  const today = localDay();
  const M = save.missions;
  if (M.day === today && M.list.length === 3 && M.list.every((m) => POOL[m.kind])) return false;
  M.day = today;
  M.list = generateFor(today);
  M.bonus = false;
  writeSave();
  return true;
}

let notify = null;              // main.js: toast al completar una misión durante la partida
export function setMissionHook(fn) { notify = fn; }

let cleanAcc = 0;
export function track(kind, n = 1) {
  if (kind === 'paint') {       // manchas sobre suelo corrupto → zonas limpiadas
    cleanAcc += n;
    if (cleanAcc < CLEAN_SPLATS) return;
    n = Math.floor(cleanAcc / CLEAN_SPLATS); cleanAcc %= CLEAN_SPLATS; kind = 'clean';
  }
  ensureToday();
  for (const m of save.missions.list) {
    if (m.kind !== kind || m.claimed || m.prog >= m.n) continue;
    m.prog = Math.min(m.n, m.prog + n);
    markDirty();
    if (m.prog >= m.n) { writeSave(); notify?.(missionText(m)); }
  }
}

// v1.0 · Categoría visual de cada misión (ícono ilustrado de ui-icons/ en el modal de Misiones):
// combate (bajas, brutos, escudos) · oleadas (arenas/grietas) · alquimia (cristales, Esencia, Rayo, Reacciones) · estelas (moverse limpiando)
const CAT = { kill: 'combat', brute: 'combat', shield: 'combat', arena: 'waves', crystal: 'alchemy', essence: 'alchemy', beam: 'alchemy', react: 'alchemy', clean: 'trails' };
export const missionCat = (m) => CAT[m.kind] || null;
export const missionText = (m) => POOL[m.kind].text(m.n);
export const missionReward = (m) => ({ ess: POOL[m.kind].ess, xp: POOL[m.kind].xp });
export const missionDone = (m) => m.prog >= m.n;

// Reclama la misión i: devuelve el premio o null. La Esencia vive en el jugador.
export function claimMission(i, player) {
  const m = save.missions.list[i];
  if (!m || m.claimed || !missionDone(m)) return null;
  const r = missionReward(m);
  m.claimed = true;
  player.essence += r.ess; save.essence = player.essence;
  addXp(r.xp);
  addSeasonXp('mission');   // + XP de Temporada
  writeSave();
  return r;
}

export const bonusReady = () => !save.missions.bonus && save.missions.list.length === 3 && save.missions.list.every((m) => m.claimed);

export function claimBonus(player) {
  if (!bonusReady()) return 0;
  save.missions.bonus = true;
  const got = bonusEss();
  player.essence += got; save.essence = player.essence;
  addSeasonXp('dailyChest');
  writeSave();
  return got;
}

// Cosas por reclamar (punto rojo de la pestaña MISIONES)
export function claimableCount() {
  ensureToday();
  return save.missions.list.filter((m) => !m.claimed && missionDone(m)).length + (bonusReady() ? 1 : 0);
}
