// Mundo 3 — Fortaleza de Obsidiana (datos puros). La lógica vive en fortressFoes.js (enemigos),
// monocromo.js (jefe), hazards.js (peligros) y dungeon.js (modo 'fortress').
// Igual que el Jardín: incursión de 7 salas desde el Santuario con su propia piel de arena (world.js →
// setArenaSkin('obsidian')). Se desbloquea al vencer a La Reina de Cristal (o con el panel DEV).

// Enemigos (mismas claves que data/biomes.js; w3 = IA propia en fortressFoes.js)
export const FORT_ENEMIES = {
  // Escudero Bisel: escudo frontal que bloquea disparos; embiste tras un aviso dorado.
  // Vulnerable por la espalda o cuando una Reacción de Alquimia le rompe el escudo (vuelve a los 6 s).
  escudero_bisel: { r: 31, hp: 150, speed: 82, accel: 3, dmg: 16, mass: 2.2, sw: 2.9, base: 0.85, faceL: false, coins: 3, w3: true,
    charge: { range: 330, tell: 0.75, speed: 470, time: 0.5, rec: 0.6, cd: [2.6, 3.8] }, guard: 0.08, regrow: 6 },
  // Tejedor Cromático: flota a distancia, dispara orbes doradas (parry) y da aura de resistencia
  // (−50 % del color de su núcleo) a los enemigos cercanos.
  tejedor_cromatico: { r: 26, hp: 95, speed: 92, accel: 3, dmg: 12, mass: 1.3, sw: 2.8, base: 0.9, faceL: false, coins: 3, w3: true,
    near: 230, far: 330, cdMin: 2.2, cdMax: 3.0, tell: 0.5, orbSpeed: 230, aura: 190, resist: 0.5 },
  // Cazador Relámpago: marca una X ámbar 0,7 s, se teletransporta, abanico de 3 agujas y se retira girando.
  cazador_relampago: { r: 23, hp: 75, speed: 150, accel: 5, dmg: 10, mass: 1, sw: 2.85, base: 0.85, faceL: false, coins: 2, w3: true,
    markT: 0.7, cd: [2.4, 3.4], needleSpeed: 360, needles: 3, spread: 0.26, retreat: 0.55 },
  // Mini-jefe de la Sala 5: El Centinela de Cuarzo Negro (escudero gigante con onda sísmica de cuarzo)
  centinela: { r: 50, hp: 980, speed: 66, accel: 2.4, dmg: 22, mass: 6, sw: 3.0, base: 0.85, faceL: false, coins: 0, w3: true, boss: true,
    charge: { range: 480, tell: 0.9, speed: 520, time: 0.55, rec: 0.8, cd: [2.2, 3.2] }, guard: 0.05, regrow: 5,
    quake: { cd: 5.5, tell: 0.9, n: 12, speed: 250, dmg: 13 } },
  // Sifón del Vacío: destructible y quieto en las esquinas. Drena la pintura cercana y frena la carga del Rayo.
  sifon: { r: 30, hp: 140, speed: 0, accel: 0, dmg: 0, mass: 50, sw: 2.4, base: 0.6, faceL: false, coins: 2, w3: true, prop: true,
    drainR: 230, chargeMul: 0.4, drain: 0.025, alchBonus: 0.12 },
};

// Lord Monocromo (Sala 7)
export const LORD = {
  id: 'lord_monocromo',
  stats: { r: 62, hp: 4200, speed: 78, accel: 2.4, dmg: 18, mass: 14, sw: 3.25, base: 0.85, faceL: false, coins: 0, boss: true, w3: true },
  ai: {
    p2: 0.65, p3: 0.30, collapseAt: 0.15, siphonAt: 0.80,
    // Fase 1 — Martillo Bisel: salto que suelta 2 anillos de tinta · Lanzas del Vacío: 4 (la 4.ª parryable)
    hammer: { cd: 5.2, tell: 0.7, air: 0.55, rings: 2, ringN: 14, ringGap: 0.32, ringSpeed: 230, dmg: 14, slamR: 150, slamDmg: 24 },
    spears: { cd: 4.0, tell: 0.6, n: 4, gap: 0.22, speed: 430, dmg: 15 },
    // Fase 2 — Grietas en cruz giratoria · Robo de Paleta · doble embestida · refuerzos de Cazadores
    cross: { cd: 6.5, arms: 4, len: 620, spin: 0.55 },
    theft: { frac: 0.12, every: 14 },
    dash: { cd: 5.0, tell: 0.55, speed: 640, time: 0.42, gap: 0.35, dmg: 20 },
    adds: { cd: 13, n: 2, max: 3 },
    // Fase 3 — arena a oscuras, espiral de orbes doradas (parry) y Colapso de Color al 15 %
    spiral: { cd: 5.5, n: 26, rate: 0.07, speed: 210, dmg: 12, turn: 0.42 },
    collapse: { time: 5.5, interrupt: 260, stun: 4, dmg: 55, r: 9999 },
    speed2: 96, speed3: 108,
  },
  intro: { title: 'Lord Monocromo', sub: 'El Arquitecto de Obsidiana', sprite: 'lord_monocromo', crown: false, color: '#FFB82E' },
  hpBarName: 'LORD MONOCROMO',
  escort: { escudero_bisel: 1, cazador_relampago: 1 },
  reward: { first: 320, again: 110 },
};

// Peligros de la arena
export const HAZARDS = {
  crack: { tell: 1.2, erupt: 0.35, w: 52, dmg: 20, enemyDmg: 60, cd: [4.5, 7] },     // Grietas de Ámbar
  drainInk: { slow: 0.55, drain: 0.03, cd: [5, 8], r: [40, 54], life: 9 },           // Tinta Drenante
  siphons: { rooms: [1, 3, 5], perRoom: 2 },                                          // salas con Sifones en las esquinas
};

// Bioma de la incursión (oleadas en el orden de WAVES de data/rooms.js)
export const FORTALEZA = {
  id: 'fortaleza',
  name: 'Fortaleza de Obsidiana',
  world: 3,
  palette: { tile: '#161426', tileAlt: '#232136', edge: '#4A496A', amber: '#FFB82E', amberDark: '#C27A10' },
  waves: [
    { escudero_bisel: 1, cazador_relampago: 2, gotero: 2 },
    { escudero_bisel: 2, tejedor_cromatico: 1, cazador_relampago: 2 },
    { escudero_bisel: 2, tejedor_cromatico: 2, cazador_relampago: 2 },
    { escudero_bisel: 2, tejedor_cromatico: 1, cazador_relampago: 3, manchador: 1 },
    { escudero_bisel: 3, tejedor_cromatico: 2, cazador_relampago: 3, bruto: 1 },
  ],
  miniBoss: 'centinela',
  miniBossIntro: { id: 'centinela', title: 'Centinela de Cuarzo Negro', sub: 'Guardián del Trono Negro', color: '#B9A6FF', elite: true },
  roomBoss: LORD,
  music: { combat: 'forge', boss: 'forgeBoss' },
};

// Sala 3: Altar del Prisma Perdido (events.js)
export const FORT_REST = {
  prism_heal: { name: 'Prisma Perdido', desc: 'Cura 70 % de vida', icon: 'gem', ped: 'essence', color: '#7FE3FF', heal: 0.7 },
  obsidian_card: { name: 'Carta Maldita de Obsidiana', desc: 'Carta Prismática · −25 % vida máx.', icon: 'card', ped: 'risk', color: '#FFB82E', hpCost: 0.25 },
};

// Recompensas
export const FORT_REWARDS = {
  aspect: 'obsidiana_forja',   // v1.0: Aspecto Mítico Obsidiana Forja (antes la gelatina Forja Solar)
  title: 'Arquitecto del Color',
  ending: { title: 'El Renacer de Cromalia',
    txt: 'El martillo de Lord Monocromo se parte en mil astillas de ámbar. Por las grietas de la Fortaleza entra la luz: primero dorada, luego roja, cian… hasta que la obsidiana refleja todos los colores a la vez. Kromi no derrota a la oscuridad: le devuelve la paleta. Cromalia renace, y esta vez el color no tiene dueño.' },
};
