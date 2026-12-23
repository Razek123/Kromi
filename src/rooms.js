// Estructura Roguelite por salas (v3.8, 7 salas): Combate → Combate + Portales → Fuente/Evento →
// Combate + Portales → Mini-Jefe/Élite → Combate Intenso → Jefe.
// Grietas y Asalto Rápido recorren la ruta una vez; el Abismo Infinito la repite en ciclos más duros.
// Las plantillas (ruta, oleadas, escolta, Abismo) son datos en data/rooms.js y data/bosses.js.
import { ROUTE, ROOM_INFO, WAVES, ROOM_WAVE, ABYSS, INTENSE } from './data/rooms.js';
import { BIOME, JARDIN } from './data/biomes.js';

export { ROUTE, ROOM_INFO, INTENSE };
// v1.0 Campaña Parte 2: una etapa del Mapa de Cromalia trae su propio plan de salas (data/stages.js);
// las salas '?' se rellenan con la puerta que elige el jugador (roomChoice.js). null = ruta clásica.
let plan = null;
export function setRoomPlan(p) { plan = p ? p.slice() : null; }
export const roomPlan = () => plan;
export function setPlannedRoom(i, type) { if (plan && i < plan.length) plan[i] = type; }
export const routeLen = () => (plan ? plan.length : ROUTE.length);
// Abismo PRO (abyssPro.js): mini-jefes, jefes, anomalías y la Estación tras cada jefe los decide abyssPro.waveInfo;
// aquí la ruta solo aporta el tipo de combate (sin Descanso ni Sala del Jefe propios).
let abyssRoute = false;
export function setAbyssRoute(on) { abyssRoute = on; }
function abyssType(i) {
  const t = ROUTE[i % ROUTE.length];
  return t === 'rest' ? 'combat' : t === 'boss' ? 'intense' : t;
}
export const roomType = (i) => (plan ? (plan[Math.min(i, plan.length - 1)] === '?' ? 'combat' : plan[Math.min(i, plan.length - 1)]) : abyssRoute ? abyssType(i) : ROUTE[i % ROUTE.length]);
export const roomCycle = (i) => (plan ? 0 : Math.floor(i / ROUTE.length));
export const isLastRoom = (i) => i >= routeLen() - 1;
// Índice de oleada (WAVES / FORTALEZA.waves) de la sala i
const PLAN_WAVE = [0, 1, 3, 3, 3];
export function waveIndex(i) {
  if (!plan) return ROOM_WAVE[i % ROUTE.length];
  const t = roomType(i);
  return t === 'elite' ? 2 : t === 'intense' ? 4 : t === 'miniboss' ? 0 : PLAN_WAVE[Math.min(i, PLAN_WAVE.length - 1)];
}

// Grietas/Asalto: enemigos de cada sala (la Sala Élite usa la oleada fuerte con modificador élite;
// la del Jefe es la escolta del jefe de sala, que aparece aparte)
// garden: Jardín de Cristal (Mundo 2), con sus propias oleadas y la escolta de la Reina
export function roomEnemies(i, garden = false) {
  const W = garden ? JARDIN.waves : WAVES;
  switch (roomType(i)) {
    case 'combat': case 'intense': case 'elite': case 'alchemy': case 'forge': case 'miniboss': return W[waveIndex(i)] || W[1];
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
