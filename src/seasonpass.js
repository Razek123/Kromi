// Lógica del Pase de Temporada (sin DOM): XP de Temporada, niveles, recompensas por carril, Pase Premium
// con Gemas y la "foto" de XP al empezar cada partida (para la barra animada del cierre).
import { save, writeSave, markDirty } from './storage.js';
import { CURRENT_SEASON as S, SEASON_XP, SEASON_BOOST } from './data/seasons.js';
import { chestEss } from './customization.js';

// Temporada nueva (o primera vez): el progreso del pase arranca de cero; lo ganado se conserva.
export function ensureSeason() {
  if (save.season.id === S.id) return;
  save.season = { id: S.id, xp: 0, premium: false, free: [], prem: [], boost: false };
  writeSave();
}

const maxXp = () => S.maxLevel * S.xpPerLevel;
// { lv (0..max: niveles alcanzados), cur, need, frac, max }
export function seasonLevel(xp = save.season.xp) {
  const x = Math.min(xp, maxXp());
  const lv = Math.floor(x / S.xpPerLevel);
  const max = lv >= S.maxLevel;
  return { lv, cur: max ? S.xpPerLevel : x - lv * S.xpPerLevel, need: S.xpPerLevel, frac: max ? 1 : (x % S.xpPerLevel) / S.xpPerLevel, max };
}

let onLevel = null;
export function setSeasonLevelHook(fn) { onLevel = fn; }

// kind: clave de SEASON_XP (o un número directo). Devuelve la XP sumada.
export function addSeasonXp(kind, times = 1) {
  ensureSeason();
  const base = (typeof kind === 'number' ? kind : SEASON_XP[kind] || 0) * times;
  if (!(base > 0) || save.season.xp >= maxXp()) return 0;
  const n = Math.round(base * (save.season.boost ? 1 + SEASON_BOOST : 1));
  const before = seasonLevel().lv;
  save.season.xp = Math.min(maxXp(), save.season.xp + n);
  markDirty();
  const after = seasonLevel().lv;
  if (after > before) { writeSave(); onLevel?.(after); }
  return n;
}

// Foto de XP al empezar una partida (dungeon) y lectura al cerrarla
let runFrom = -1;
export function markSeasonRun() { ensureSeason(); runFrom = save.season.xp; }
export function seasonRunGain() { return runFrom < 0 ? null : { from: runFrom, to: save.season.xp }; }

export const rewardsAt = (lane, lv) => (lane === 'free' ? S.free : S.prem)[lv - 1] || [];
export const isClaimed = (lane, lv) => save.season[lane].includes(lv);
export const canClaim = (lane, lv) => lv <= seasonLevel().lv && !isClaimed(lane, lv) && (lane === 'free' || save.season.premium);
export function claimableCount() {
  ensureSeason();
  let n = 0;
  for (let lv = 1; lv <= S.maxLevel; lv++) { if (canClaim('free', lv)) n++; if (canClaim('prem', lv)) n++; }
  return n;
}

// Aplica una recompensa. Devuelve su texto corto para el aviso.
function grant(r, player) {
  switch (r.t) {
    case 'ess': player.essence += r.n; save.essence = player.essence; return `+${r.n} Esencia`;
    case 'chest': { const n = chestEss(r.n, true); player.essence += n; save.essence = player.essence; return `Cofre: +${n} Esencia`; }
    case 'gems': save.gems += r.n; return `+${r.n} Gemas Prisma`;
    case 'jelly': if (!save.cos.colors.includes(r.id)) save.cos.colors.push(r.id); return 'Nueva gelatina';
    case 'set':
      if (!save.cos.sets.includes(r.id)) save.cos.sets.push(r.id);
      if (!save.cos.fresh.includes(r.id)) save.cos.fresh.push(r.id);   // punto rojo del Vestidor
      return 'Nuevo disfraz';
    case 'vip': save.vanity.vip = true; return 'Insignia VIP + Marco Dorado';
    case 'boost': save.season.boost = true; return '+10 % XP de Temporada';
    case 'crown': save.vanity.crown = true; return 'Corona de Temporada';
    case 'trail': save.vanity.trail = true; return 'Estela Arcoíris Dorada';
    default: return '';
  }
}

// Reclama un nivel de un carril. Devuelve la lista de textos o null si no se puede.
export function claimLevel(lane, lv, player) {
  if (!canClaim(lane, lv)) return null;
  save.season[lane].push(lv);
  const out = rewardsAt(lane, lv).map((r) => grant(r, player)).filter(Boolean);
  writeSave();
  return out;
}
// Reclama todo lo disponible (botón "Reclamar todo")
export function claimAll(player) {
  const out = [];
  for (let lv = 1; lv <= S.maxLevel; lv++) for (const lane of ['free', 'prem']) {
    const r = claimLevel(lane, lv, player);
    if (r) out.push(...r);
  }
  return out;
}

// Pase Premium con Gemas. Devuelve 'ok' | 'owned' | 'poor'.
export function activatePremium() {
  ensureSeason();
  if (save.season.premium) return 'owned';
  if (save.gems < S.premiumCostGems) return 'poor';
  save.gems -= S.premiumCostGems;
  save.season.premium = true;
  writeSave();
  return 'ok';
}
