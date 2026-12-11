// Plantillas de salas y eventos (datos puros). La lógica de la run vive en rooms.js, events.js y dungeon.js.

// Ruta de una incursión: Combate → Combate → Descanso → Élite → Jefe
export const ROUTE = ['combat', 'combat', 'rest', 'elite', 'boss'];
export const ROOM_INFO = {
  combat: { icon: '⚔', name: 'Combate' },
  rest: { icon: '✨', name: 'Descanso' },
  elite: { icon: '☠', name: 'Élite' },
  boss: { icon: '👑', name: 'Jefe' },
};

// Oleadas base (Combate 1, Combate 2, Élite). La Sala del Jefe usa la escolta de su jefe (data/bosses.js).
export const WAVES = [
  { gotero: 5, manchador: 1 },
  { gotero: 5, manchador: 2, bruto: 1 },
  { gotero: 6, manchador: 3, bruto: 2 },
];
export const ROOM_WAVE = { combat: [0, 1], elite: 2 };   // índice de WAVES por sala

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
  haloWave: 10,              // llegar aquí regala el Halo Prisma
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
  fountain: { name: 'Fuente Arcoíris', desc: 'Cura 60 % de vida', icon: '⛲', color: '#29C5F6', heal: 0.6 },
  anvil: { name: 'Yunque Prisma', desc: '+1 nivel a una carta', icon: '⚒️', color: '#9B5DE5' },
  recharge: { name: 'Recarga Total', desc: 'Rayo Arcoíris listo', icon: '🌈', color: '#FFD23F' },
  cursed: { name: 'Cofre Maldito', desc: 'Carta Prismática + 2 Brutos', icon: '💀', color: '#FF4D6D', brutes: 2 },
};
export const REST = { pickR: 62, gap: 250, after: 1.3 };   // radio para elegir, separación de altares, espera
