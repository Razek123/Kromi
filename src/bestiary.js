// Bestiario con Bajas y Logros (Pulido Isaac): save.enemyKills[id] cuenta cada baja (normal, élite y jefe) y
// cada criatura tiene un Hito de Logro con su recompensa. Al cumplirlo se paga una sola vez
// (save.beastGoals) y el aviso sale en el resumen de la sala (silencio en combate, hud.js).
import { save, markDirty } from './storage.js';
import { player } from './player.js';
import { showToast } from './hud.js';

// n: bajas necesarias · ess / gems: recompensa · txt: texto del Códice (si no es solo Esencia/Gemas)
export const BEAST_GOALS = {
  gotero: { n: 50, ess: 20 },
  manchador: { n: 40, ess: 20 },
  bruto: { n: 25, ess: 25 },
  prismato: { n: 40, ess: 25 },
  escudero_bisel: { n: 30, ess: 30 },
  tejedor_cromatico: { n: 30, ess: 30 },
  cazador_relampago: { n: 30, ess: 30 },
  tintero: { n: 3, gems: 5 },
  reina: { n: 3, gems: 8 },
  centinela: { n: 5, gems: 6, txt: 'Mini-Jefe' },
  lord_monocromo: { n: 1, txt: 'Aspecto Mítico Obsidiana Forja' },   // se entrega al vencerlo (dungeon.js)
  lienzo_cero: { n: 3, gems: 15 },
};
export const goalReward = (G) => G.txt && !G.ess && !G.gems ? G.txt : [G.ess ? `+${G.ess} Esencia` : '', G.gems ? `+${G.gems} Gemas` : ''].filter(Boolean).join(' · ');
export const killsOf = (id) => save.enemyKills?.[id] || 0;
export const goalDone = (id) => save.beastGoals?.includes(id);

// Llamado en cada baja (main.js): suma y paga el Hito si se acaba de cumplir
export function recordKill(type, name) {
  if (!save.enemyKills) save.enemyKills = {};
  const n = (save.enemyKills[type] = (save.enemyKills[type] || 0) + 1);
  const G = BEAST_GOALS[type];
  if (!G || n < G.n || goalDone(type)) return;
  save.beastGoals.push(type);
  if (G.ess) player.essence += G.ess;
  if (G.gems) save.gems += G.gems;
  markDirty();
  showToast('@trophy LOGRO DEL BESTIARIO', `${name || type}: ${n} derrotados · ${goalReward(G)}`, 3);
}
