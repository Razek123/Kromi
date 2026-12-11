// Estructura Roguelite por salas: Combate → Combate → Descanso → Élite → Jefe (Bruto Rey).
// Grietas y Asalto Rápido recorren la ruta una vez; el Abismo Infinito la repite en ciclos más duros.
// Las plantillas (ruta, oleadas, escolta, Abismo) son datos en data/rooms.js y data/bosses.js.
import { ROUTE, ROOM_INFO, WAVES, ROOM_WAVE, ABYSS } from './data/rooms.js';
import { BIOME, JARDIN } from './data/biomes.js';

export { ROUTE, ROOM_INFO };
export const roomType = (i) => ROUTE[i % ROUTE.length];
export const roomCycle = (i) => Math.floor(i / ROUTE.length);
export const isLastRoom = (i) => i >= ROUTE.length - 1;

// Grietas/Asalto: enemigos de cada sala (la Sala Élite usa la oleada fuerte con modificador élite;
// la del Jefe es la escolta del jefe de sala, que aparece aparte)
// garden: Jardín de Cristal (Mundo 2), con sus propias oleadas y la escolta de la Reina
export function roomEnemies(i, garden = false) {
  const W = garden ? JARDIN.waves : WAVES;
  switch (roomType(i)) {
    case 'combat': return W[ROOM_WAVE.combat[i === 0 ? 0 : 1]];
    case 'elite': return W[ROOM_WAVE.elite];
    case 'boss': return (garden ? JARDIN : BIOME).roomBoss.escort;
    default: return {};
  }
}

// Abismo Infinito: la sala n (desde 1) suma enemigos y vida
export function abyssEnemies(n) {
  const out = {};
  for (const type of ['gotero', 'manchador', 'bruto']) {
    const g = ABYSS[type];
    out[type] = Math.max(0, Math.min(g.max, Math.floor((n + g.add) / g.div)));
  }
  return out;
}
export const abyssHp = (n) => 1 + ABYSS.hpStep * (n - 1);
