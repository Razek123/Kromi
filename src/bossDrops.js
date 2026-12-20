// Botín de Jefes (lógica). Contador en save.drops { tinta, prisma, obsidiana, sellos, claimed: [boss] } y en
// Firestore dentro de player_progress.drops (progressSync.js).
//   Tintero / Reina / Lord: 1 · 2 · 3 de su material según ★ / ★★ / ★★★ → su Estela de Luz exclusiva + Título.
//   Lienzo Cero: Sellos del Lienzo (2 por Asalto de Jefes, 1 en el Abismo) → Kromi Anomalía (skin_anomalia).
import { save, writeSave } from './storage.js';
import { BOSS_DROPS, SEALS, DROP_TITLES, dropByMode, dropsFor } from './data/bossDrops.js';
import { grantTrail, grantAspect } from './customization.js';
import { showToast } from './hud.js';

export const dropCount = (D) => Math.max(0, save.drops?.[D.key] ?? 0);
export const dropClaimed = (D) => (save.drops?.claimed || []).includes(D.boss);
export const dropReady = (D) => !dropClaimed(D) && dropCount(D) >= D.goal;
export const dropLabel = (D, n = dropCount(D)) => `${Math.min(n, D.goal)} / ${D.goal} ${D.many}`;
export const anyDropReady = () => [...BOSS_DROPS, SEALS].some(dropReady);

// El jefe del modo cayó con el nivel de Maestría lvl: suma sus drops. Devuelve { D, n, total } o null.
export function awardBossDrop(mode, lvl) {
  const D = dropByMode(mode);
  if (!D) return null;
  const n = dropsFor(lvl);
  save.drops[D.key] = dropCount(D) + n;
  writeSave();
  return { D, n, total: save.drops[D.key] };
}

// Lienzo Cero: suma n Sellos del Lienzo y avisa con un solo toast limpio. Devuelve { D, n, total }.
export function awardSeals(n) {
  const D = SEALS;
  save.drops[D.key] = dropCount(D) + n;
  writeSave();
  const have = save.drops[D.key];
  showToast('@medal SELLOS DEL LIENZO', `+${n} ${n === 1 ? D.one : D.many} · ${dropClaimed(D) ? have : dropLabel(D)}${dropReady(D) ? ' · ¡RECLAMA A KROMI ANOMALÍA EN EL VESTIDOR!' : ''}`, 3.2);
  return { D, n, total: have };
}

// Reclamo único. 'ok' | 'claimed' | 'short'
export function claimBossReward(boss) {
  const D = boss === SEALS.boss ? SEALS : BOSS_DROPS.find((x) => x.boss === boss);
  if (!D) return 'short';
  if (dropClaimed(D)) return 'claimed';
  if (dropCount(D) < D.goal) return 'short';
  save.drops.claimed.push(D.boss);   // primero se marca: un segundo toque ya no entra
  if (D.trail) grantTrail(D.trail);
  if (D.aspect) grantAspect(D.aspect);
  const t = DROP_TITLES[D.boss];
  if (t && !save.titles.includes(t)) save.titles.push(t);
  writeSave();
  return 'ok';
}
