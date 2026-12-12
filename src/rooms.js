// Estructura Roguelite por salas (v3.8, 7 salas): Combate → Combate + Portales → Fuente/Evento →
// Combate + Portales → Mini-Jefe/Élite → Combate Intenso → Jefe.
// Grietas y Asalto Rápido recorren la ruta una vez; el Abismo Infinito la repite en ciclos más duros.
// Las plantillas (ruta, oleadas, escolta, Abismo) son datos en data/rooms.js y data/bosses.js.
import { ROUTE, ROOM_INFO, WAVES, ROOM_WAVE, ABYSS, INTENSE } from './data/rooms.js';
import { BIOME, JARDIN } from './data/biomes.js';

export { ROUTE, ROOM_INFO, INTENSE };
export const roomType = (i) => ROUTE[i % ROUTE.length];
export const roomCycle = (i) => Math.floor(i / ROUTE.length);
export const isLastRoom = (i) => i >= ROUTE.length - 1;

// Grietas/Asalto: enemigos de cada sala (la Sala Élite usa la oleada fuerte con modificador élite;
// la del Jefe es la escolta del jefe de sala, que aparece aparte)
// garden: Jardín de Cristal (Mundo 2), con sus propias oleadas y la escolta de la Reina
export function roomEnemies(i, garden = false) {
  const W = garden ? JARDIN.waves : WAVES;
  switch (roomType(i)) {
    case 'combat': case 'intense': case 'elite': return W[ROOM_WAVE[i % ROUTE.length]] || W[1];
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
