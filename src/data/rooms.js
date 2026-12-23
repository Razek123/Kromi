import { FORT_REST } from './fortress.js';

// Plantillas de salas y eventos (datos puros). La lógica de la run vive en rooms.js, events.js y dungeon.js.

// v3.8 — Incursión de 7 salas:
// Combate → Combate + Portales → Fuente/Evento → Combate + Portales → Mini-Jefe/Élite → Combate Intenso → 👑 Jefe
// (los portales aparecen al terminar las salas de data/routes.js → ROUTE_AFTER)
export const ROUTE = ['combat', 'combat', 'rest', 'combat', 'elite', 'intense', 'boss'];
export const ROOM_INFO = {
  combat: { icon: 'swords', name: 'Combate' },
  intense: { icon: 'flame', name: 'Combate Intenso' },
  rest: { icon: 'sparkle', name: 'Descanso' },
  elite: { icon: 'skull', name: 'Élite' },
  boss: { icon: 'crown', name: 'Jefe' },
  // v1.0 Campaña Parte 2: salas de las Puertas de Ruta y Mini-Jefe de etapa
  alchemy: { icon: 'flask', name: 'Alquimia' },
  forge: { icon: 'hammer', name: 'Forja' },
  treasure: { icon: 'bag', name: 'Tesoro' },
  miniboss: { icon: 'skull', name: 'Mini-Jefe' },
};

// Oleadas base. Siempre mixtas: presión cercana (Goteros/Brutos) + tiradores (Manchadores) a la vez.
// La Sala del Jefe usa la escolta de su jefe (data/bosses.js).
export const WAVES = [
  { gotero: 4, manchador: 2 },                 // 0 · Sala 1 Combate
  { gotero: 4, manchador: 2, bruto: 1 },       // 1 · Sala 2 Combate
  { gotero: 5, manchador: 3, bruto: 2 },       // 2 · Sala 5 Mini-Jefe/Élite
  { gotero: 5, manchador: 3, bruto: 1 },       // 3 · Sala 4 Combate
  { gotero: 7, manchador: 4, bruto: 2 },       // 4 · Sala 6 Combate Intenso
];
export const ROOM_WAVE = { 0: 0, 1: 1, 3: 3, 4: 2, 5: 4 };   // sala (índice en ROUTE) → índice de WAVES
// Combate Intenso: algo más de vida y más élites sueltos
export const INTENSE = { hp: 1.15, elite: 0.2 };

// Sala Élite: modificadores de los enemigos
export const ELITE = { r: 1.22, hp: 1.7, shield: 0.6 };

// Escudos de Color por sala (fuera de la Élite)
export const SHIELDS = { room2: 0.25, later: 0.35, abyssBase: 0.15, abyssStep: 0.035, abyssMax: 0.5 };

// Abismo Infinito: crecimiento por sala
export const ABYSS = {
  // enemigos en la sala n: min(max, floor((n + add) / div))
  gotero: { add: 3, div: 1, max: 10 },
  manchador: { add: 0, div: 2, max: 6 },
  bruto: { add: -1, div: 3, max: 5 },
  hpStep: 0.1,               // +10 % de vida por sala
};

// Barriles por sala (mín, máx)
export const BARRELS_PER_ROOM = [3, 6];

// ---------- Sala 3: evento de Descanso ----------
// Se elige al azar uno de estos pares; Kromi camina hasta el altar que prefiera.
export const REST_PAIRS = [
  ['fountain', 'anvil'],
  ['recharge', 'cursed'],
];
export const REST_EVENTS = {
  fountain: { name: 'Fuente Arcoíris', desc: 'Cura 60 % de vida', icon: 'fountain', color: '#29C5F6', heal: 0.6 },
  anvil: { name: 'Yunque Prisma', desc: '+1 nivel a una carta', icon: 'hammer', ped: 'power', color: '#9B5DE5' },
  recharge: { name: 'Recarga Total', desc: 'Rayo Arcoíris listo', icon: 'rainbow', ped: 'rainbow', color: '#FFD23F' },
  cursed: { name: 'Cofre Maldito', desc: 'Carta Épica + 2 Brutos', icon: 'skull', ped: 'risk', color: '#FF4D6D', brutes: 2 },
  // Hotfix Final Beta · Abismo: 3.er altar para salir sin elegir (la Esencia escala con la oleada)
  skip: { name: 'Saltar', desc: '+Esencia', icon: 'bag', ped: 'essence', color: '#B9A6FF' },
  ...FORT_REST,
  // v1.0 Campaña Parte 2 · Sala de Forja (roomChoice.js): 2 de estos 3 altares tras despejarla
  forge_hp: { name: 'Corazón Forjado', desc: '+15 vida máxima', icon: 'heart', ped: 'power', color: '#FF4D6D', forge: true },
  forge_heal: { name: 'Brasa Curativa', desc: 'Cura 50 % de vida', icon: 'cross', ped: 'essence', color: '#4AE3B5', forge: true },
  forge_cd: { name: 'Engranaje Veloz', desc: 'Dash −20 % de recarga', icon: 'gear', ped: 'speed', color: '#FFD23F', forge: true },
  // Parte 3 · Forjas del Escudo Prismático (solo si ya lo tienes)
  forge_sh_dur: { name: 'Cúpula Templada', desc: 'Escudo +0,5 s de duración', icon: 'shield', ped: 'shield', color: '#7FDBFF', forge: true },
  forge_sh_cd: { name: 'Prisma Afilado', desc: 'Escudo −2 s de recarga', icon: 'timer', ped: 'shield', color: '#5BB8E8', forge: true },
  // v1.0 · Asalto de Jefes (bossRush.js): 2 pedestales entre rondas
  rush_heal: { name: 'Pedestal de Vida', desc: 'Cura 40 % de vida', icon: 'cross', ped: 'essence', color: '#4AE3B5', heal: 0.4 },
  rush_risk: { name: 'Pedestal del Riesgo', desc: 'Mejora Prismática · −20 % vida máx.', icon: 'skull', ped: 'risk', color: '#FF4D6D', hpCost: 0.2 },
  forge_sh_break: { name: 'Onda de Ruptura', desc: 'El estallido del Escudo rompe ×2 Postura', icon: 'burst', ped: 'power', color: '#FFB82E', forge: true },   // Mundo 3: Altar del Prisma Perdido (Prisma Perdido vs Carta Maldita de Obsidiana)
};
export const REST = { pickR: 62, gap: 250, after: 1.3 };   // radio para elegir, separación de altares, espera
