// Evoluciones de Carta (Cartas Dúo Doradas): en una incursión o en el Abismo, al reunir 2 cartas concretas
// (o una carta + una Reacción de Alquimia desbloqueada) aparece la Evolución con prioridad en el selector
// de 3 cartas, con marco dorado animado. Cada Evolución se toma una sola vez por run; al elegirla queda
// registrada en el Códice (0/4 → 4/4). Los efectos viven en player.js / projectiles.js (leen run.evo_*).
import { run, MAX_RUN_EVOS } from './blessings.js';
import { reactionUnlocked } from './alchemy.js';
import { save, writeSave, EVO_IDS as SAVE_EVO_IDS } from './storage.js';

export const EVOS = [
  { id: 'evo_electric_rain', name: 'Lluvia Eléctrica', icon: 'storm', c: '#29C5F6',
    req: 'Escupitajo Triple Nv 2+ · Tormenta desbloqueada',
    ok: () => run.triple >= 2 && reactionUnlocked('storm'),
    desc: () => 'Disparas un abanico de 5 gotas de tu color activo (62 % de daño cada una): cada impacto encadena un rayo a un enemigo cercano' },
  { id: 'evo_solar_comet', name: 'Cometa Solar', icon: 'comet', c: '#FF9F43',
    req: 'Dash Explosivo Nv 2+ · Solar desbloqueada',
    ok: () => run.dashBoom >= 2 && reactionUnlocked('solar'),
    desc: () => 'El Dash lanza un cometa de fuego hacia delante que deja fuego solar. Dash −20 % de recarga' },
  { id: 'evo_prism_vortex', name: 'Vórtice Prisma', icon: 'spiral', c: '#9B5DE5',
    req: 'Arcoíris 360° · Recarga Veloz',
    ok: () => run.ring360 >= 1 && run.rapid >= 1,
    desc: () => 'El Rayo se vuelve una espiral prismática de gran alcance: +35 % daño y +25 % recarga del Arcoíris' },
  { id: 'evo_immortal_heart', name: 'Corazón Inmortal', icon: 'heart', c: '#FF6B81',
    req: 'Vampiro de Reacciones · Estómago Doble',
    ok: () => run.vampire >= 1 && run.stomach2 >= 1,
    desc: () => 'Cada Reacción o Parry te da +8 de Escudo de Cristal (máx. 40): absorbe golpes sin romper el Combo' },
];
export const EVO_IDS = SAVE_EVO_IDS;
export const evoById = (id) => EVOS.find((e) => e.id === id);
export const isEvo = (id) => typeof id === 'string' && id.startsWith('evo_');
export const evoFile = (id) => `extras/${id}.webp`;

// Tope de Evoluciones Doradas activas por partida (Hotfix Beta: 2): al llegar a 2/2 ningún selector ni altar
// ofrece más Evoluciones (las cartas normales y sus subidas de nivel siguen saliendo igual).
export { MAX_RUN_EVOS };   // definido en blessings.js (lo valida canGrant)
export const runEvoCount = () => EVOS.reduce((n, e) => n + (run[e.id] ? 1 : 0), 0);
export const evoCapReached = () => runEvoCount() >= MAX_RUN_EVOS;

// Evolución disponible ahora (requisitos cumplidos, aún no tomada en esta run y bajo el tope 2/2), o null
export function readyEvo() {
  if (evoCapReached()) return null;
  for (const e of EVOS) if (!run[e.id] && e.ok()) return e;
  return null;
}

// Inserta la Evolución disponible al frente del selector (manteniendo 3 cartas)
export function withEvolution(cards) {
  const e = readyEvo();
  if (!e || cards.some((c) => c.id === e.id)) return cards;
  return [e, ...cards.filter((c) => c.id !== e.id)].slice(0, Math.max(3, cards.length));
}

// Códice: Evoluciones descubiertas (persistente). Devuelve true si es nueva.
export function discoverEvo(id) {
  if (!isEvo(id) || save.evos.includes(id)) return false;
  save.evos.push(id);
  writeSave();
  return true;
}
