// Beta · Drops de Jefes (lógica). Contador en save.drops { tinta, prisma, obsidiana, claimed: [boss] }.
// Se sube a Firestore dentro de player_progress.drops (progressSync.js).
import { save, writeSave } from './storage.js';
import { BOSS_DROPS, dropByMode, dropsFor } from './data/bossDrops.js';
import { grantTrail } from './customization.js';

export const dropCount = (D) => Math.max(0, save.drops?.[D.key] ?? 0);
export const dropClaimed = (D) => (save.drops?.claimed || []).includes(D.boss);
export const dropReady = (D) => !dropClaimed(D) && dropCount(D) >= D.goal;
export const dropLabel = (D, n = dropCount(D)) => `${Math.min(n, D.goal)} / ${D.goal} ${D.many}`;

// El jefe del modo cayó con el nivel de Maestría lvl: suma sus drops. Devuelve { D, n, total } o null.
export function awardBossDrop(mode, lvl) {
  const D = dropByMode(mode);
  if (!D) return null;
  const n = dropsFor(lvl);
  save.drops[D.key] = dropCount(D) + n;
  writeSave();
  return { D, n, total: save.drops[D.key] };
}

// Reclamo único de la Estela del jefe. 'ok' | 'claimed' | 'short'
export function claimBossReward(boss) {
  const D = BOSS_DROPS.find((x) => x.boss === boss);
  if (!D) return 'short';
  if (dropClaimed(D)) return 'claimed';
  if (dropCount(D) < D.goal) return 'short';
  save.drops.claimed.push(D.boss);   // primero se marca: un segundo toque ya no entra
  grantTrail(D.trail);
  writeSave();
  return 'ok';
}
