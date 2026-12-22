// LiveOps · datos PUROS que comparten el juego y el Panel Maestro (src/admin): sin DOM ni Firebase.
// Los topes de los regalos también viven en firestore.rules (match /player_gifts): cambiar en los dos sitios.
export const GIFT_MAX = { gems: 5000, essence: 100000, echoes: 10000 };
export const GIFT_MSG_MIN = 3, GIFT_MSG_MAX = 200;

const p2 = (n) => String(n).padStart(2, '0');
// Día local «YYYY-MM-DD»
export const dayKey = (ms = Date.now()) => { const d = new Date(ms); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };

// Estimación del tiempo jugado antes de existir el contador real: segundos medios por sala, oleada y jefe
const EST = { rooms: 75, waves: 45, bosses: 150 };
export function estimatePlaySec(rank) {
  let s = 0;
  for (const k in EST) s += (Number.isFinite(rank?.[k]) ? Math.max(0, rank[k]) : 0) * EST[k];
  return Math.round(s);
}
