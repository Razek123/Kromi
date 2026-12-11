// Evoluciones de Carta (Cartas Dúo Doradas): en una incursión o en el Abismo, al reunir 2 cartas concretas
// (o una carta + una Reacción de Alquimia desbloqueada) aparece la Evolución con prioridad en el selector
// de 3 cartas, con marco dorado animado. Cada Evolución se toma una sola vez por run; al elegirla queda
// registrada en el Códice (0/4 → 4/4). Los efectos viven en player.js / projectiles.js (leen run.evo_*).
import { run } from './blessings.js';
import { reactionUnlocked } from './alchemy.js';
import { save, writeSave, EVO_IDS as SAVE_EVO_IDS } from './storage.js';

export const EVOS = [
  { id: 'evo_electric_rain', name: 'Lluvia Eléctrica', icon: '⛈️', c: '#29C5F6',
    req: 'Escupitajo Triple Nv 2+ · Tormenta desbloqueada',
    ok: () => run.triple >= 2 && reactionUnlocked('storm'),
    desc: () => 'Disparas 5 gotas arcoíris en abanico: cada impacto encadena un rayo a un enemigo cercano' },
  { id: 'evo_solar_comet', name: 'Cometa Solar', icon: '☄️', c: '#FF9F43',
    req: 'Dash Explosivo Nv 2+ · Solar desbloqueada',
    ok: () => run.dashBoom >= 2 && reactionUnlocked('solar'),
    desc: () => 'El Dash lanza un cometa de fuego hacia delante que deja fuego solar. Dash −20 % de recarga' },
  { id: 'evo_prism_vortex', name: 'Vórtice Prisma', icon: '🌀', c: '#9B5DE5',
    req: 'Arcoíris 360° · Recarga Veloz',
    ok: () => run.ring360 >= 1 && run.rapid >= 1,
    desc: () => 'El Rayo se vuelve una espiral prismática de gran alcance: +35 % daño y +25 % recarga del Arcoíris' },
  { id: 'evo_immortal_heart', name: 'Corazón Inmortal', icon: '💖', c: '#FF6B81',
    req: 'Vampiro de Reacciones · Estómago Doble',
    ok: () => run.vampire >= 1 && run.stomach2 >= 1,
    desc: () => 'Cada Reacción o Parry te da +8 de Escudo de Cristal (máx. 40): absorbe golpes sin romper el Combo' },
];
export const EVO_IDS = SAVE_EVO_IDS;
export const evoById = (id) => EVOS.find((e) => e.id === id);
export const isEvo = (id) => typeof id === 'string' && id.startsWith('evo_');
export const evoFile = (id) => `extras/${id}.webp`;

// Evolución disponible ahora (requisitos cumplidos y aún no tomada en esta run), o null
export function readyEvo() {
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
