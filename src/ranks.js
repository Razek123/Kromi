// Medallas de Rango: Puntos de Rango por salas completadas, jefes derrotados y oleadas del Abismo.
//   I. Aprendiz de Tinta (0–499) · II. Alquimista Prisma (500–1499)
//   III. Maestro Cromático (1500–3499) · IV. Leyenda de Cromalia (3500+)
// Se muestran en el perfil del Santuario y en la Run Card compartible.
import { save, markDirty } from './storage.js';

export const RANK_PTS = { room: 10, boss: 120, wave: 6 };
export const RANKS = [
  { n: 1, roman: 'I', name: 'Aprendiz de Tinta', min: 0, img: 'season/rank_1_aprendiz.webp', c: '#6FA8DC' },
  { n: 2, roman: 'II', name: 'Alquimista Prisma', min: 500, img: 'season/rank_2_alquimista.webp', c: '#29C5F6' },
  { n: 3, roman: 'III', name: 'Maestro Cromático', min: 1500, img: 'season/rank_3_maestro.webp', c: '#FFD23F' },
  { n: 4, roman: 'IV', name: 'Leyenda de Cromalia', min: 3500, img: 'season/rank_4_leyenda.webp', c: '#FF6BD6' },
];

export const rankPoints = (r = save.rank) => r.rooms * RANK_PTS.room + r.bosses * RANK_PTS.boss + r.waves * RANK_PTS.wave;

// { ...rango, pts, next (rango siguiente o null), frac (progreso hacia el siguiente) }
export function rankInfo(pts = rankPoints()) {
  let k = 0;
  while (k < RANKS.length - 1 && pts >= RANKS[k + 1].min) k++;
  const R = RANKS[k], next = RANKS[k + 1] || null;
  return { ...R, pts, next, frac: next ? (pts - R.min) / (next.min - R.min) : 1 };
}

let onRankUp = null;
export function setRankUpHook(fn) { onRankUp = fn; }

// kind: 'room' | 'boss' | 'wave'
export function addRank(kind, n = 1) {
  const before = rankInfo().n;
  if (kind === 'room') save.rank.rooms += n;
  else if (kind === 'boss') save.rank.bosses += n;
  else if (kind === 'wave') save.rank.waves += n;
  markDirty();
  const R = rankInfo();
  if (R.n > before) onRankUp?.(R);
}
