// XP de Incursión (solo Abismo Infinito): las bajas llenan una barra; al subir de nivel se abre
// una elección de 3 cartas al terminar la oleada (sustituye a la carta gratis por oleada).
export const KILL_XP = { normal: 10, elite: 28, boss: 75 };
const FIRST = [45, 75, 115];
export const xpNeed = (lv) => {   // XP para pasar del nivel lv (desde 1) al siguiente
  if (lv <= FIRST.length) return FIRST[lv - 1];
  let v = FIRST[FIRST.length - 1];
  for (let i = FIRST.length; i < lv; i++) v = Math.round(v * 1.38 + 20);
  return v;
};
export const runXp = { on: false, lv: 1, xp: 0, pending: 0 };
export function resetRunXp(on) { runXp.on = on; runXp.lv = 1; runXp.xp = 0; runXp.pending = 0; }
export const killXp = (e) => (e.T?.boss || e.king ? KILL_XP.boss : e.elite ? KILL_XP.elite : KILL_XP.normal);
export function addRunXp(n) {
  if (!runXp.on) return 0;
  runXp.xp += n;
  let ups = 0;
  while (runXp.xp >= xpNeed(runXp.lv)) { runXp.xp -= xpNeed(runXp.lv); runXp.lv++; runXp.pending++; ups++; }
  return ups;
}
// Una elección por pausa segura (fin de oleada); si sube varios niveles, quedan en cola
export function takeLevelUp() { if (runXp.pending <= 0) return false; runXp.pending--; return true; }
export const runXpFrac = () => runXp.xp / xpNeed(runXp.lv);
