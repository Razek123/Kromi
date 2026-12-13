// Progreso de Pintor (XP → nivel) y Racha Diaria. La fecha es siempre la LOCAL del dispositivo.
import { save, markDirty, writeSave } from './storage.js';

// XP que pide el nivel N para pasar al N+1
export const xpNeed = (lv) => 100 + 50 * lv;

// Recompensas de XP por evento
export const XP = { gotero: 2, manchador: 4, bruto: 8, prismato: 5, escudero_bisel: 8, tejedor_cromatico: 6, cazador_relampago: 5, sifon: 3, centinela: 90, lord_monocromo: 320, tintero: 200, reina: 240, garden: 70, rift: 60, assault: 40, abyssWave: 10 };

export function levelInfo(xp = save.xp) {
  let lv = 1, rest = xp;
  while (rest >= xpNeed(lv)) { rest -= xpNeed(lv); lv++; }
  return { lv, cur: rest, need: xpNeed(lv), frac: rest / xpNeed(lv) };
}

let onLevelUp = null;
export function setLevelUpHook(fn) { onLevelUp = fn; }

export function addXp(n) {
  if (!(n > 0)) return;
  const before = levelInfo().lv;
  save.xp += Math.round(n);
  markDirty();
  const after = levelInfo().lv;
  if (after > before) { writeSave(); onLevelUp?.(after); }
}

// ---------- Fechas locales ----------
const pad = (n) => String(n).padStart(2, '0');
export function localDay(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function prevDay(day) {
  const [y, m, d] = day.split('-').map(Number);
  return localDay(new Date(y, m - 1, d - 1));   // constructor local: respeta cambios de horario
}
// Milisegundos hasta la próxima medianoche local (para "Nuevas misiones en…")
export function msToMidnight(now = new Date()) {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now;
}

// Racha: +1 si jugaste ayer, vuelve a 1 si te saltaste un día. Devuelve true si cambió hoy.
export function touchStreak() {
  const today = localDay();
  const st = save.streak;
  if (st.day === today) return false;
  st.count = st.day && st.day === prevDay(today) ? st.count + 1 : 1;
  st.day = today;
  writeSave();
  return true;
}
