// v1.0 · Campaña Parte 2 — Mapa Vivo de Cromalia: 9 etapas (3 por mundo) sobre cromalia-overworld.webp.
// Datos puros: worldMap.js dibuja el mapa, dungeon.js + roomChoice.js recorren la etapa sala por sala.
//
// plan: salas de la etapa. '?' = la decide el jugador con la bifurcación de 2 puertas al terminar la sala
// anterior; la penúltima siempre abre 1 sola Puerta Monumental hacia la sala final.
// doors: peso de cada tipo de puerta en la etapa (enfoque de la etapa).

// ---------- Calibración del mapa (porcentaje del ancho/alto de la imagen 2560×1097) ----------
// Centros de las plataformas circulares medidos sobre la ilustración. Si se cambia la imagen, basta con
// ajustar estos números (x, y en %).
export const NODE_POS = {
  '1-1': [24.4, 82.9], '1-2': [15.6, 58.7], '1-3': [16.6, 34.2],
  '2-1': [58.0, 73.2], '2-2': [45.5, 46.1], '2-3': [54.7, 32.8],
  '3-1': [78.8, 82.5], '3-2': [91.0, 70.1], '3-3': [79.7, 47.7],
};
// Curvatura del camino que llega a cada nodo (desplazamiento del punto de control, en % del mapa)
export const PATH_BEND = {
  '1-2': [-4, 2], '1-3': [-5, 0], '2-1': [6, -18], '2-2': [-6, 4], '2-3': [-2, -6],
  '3-1': [4, -16], '3-2': [3, 6], '3-3': [5, -4],
};
// Pulido Isaac: tramos que siguen los caminos dibujados del mapa (puntos de paso, en % del mapa) para que la
// línea punteada nunca se cruce: 1-3 baja por la pradera y cruza el Puente Cristalino hacia 2-1, y 2-3 sale por
// el Portón de Obsidiana y desciende por el borde de la Fortaleza hasta 3-1. Tienen prioridad sobre PATH_BEND.
export const PATH_VIA = {
  '2-1': [[25.5, 40], [29.5, 58], [33.5, 72.5], [39.5, 73.5], [47, 76]],
  '3-1': [[57.5, 22], [62.5, 14.5], [67.5, 24], [71, 46], [73.5, 66]],
};
// Hitos del camino (etiquetas sobre el mapa)
export const LANDMARKS = [
  { name: 'Puente Cristalino', x: 37.5, y: 66, c: '#8E7CE0' },
  { name: 'Portón de Obsidiana', x: 63, y: 34, c: '#FFB82E' },
];
export const MAP_ASPECT = 2560 / 1097;

export const WORLDS = {
  1: { name: 'Pradera Prisma', mode: 'assault', mastery: 'pradera', color: '#57D9A3', labelX: 20 },
  2: { name: 'Jardín de Cristal', mode: 'garden', mastery: 'jardin', color: '#8E7CE0', labelX: 52 },
  3: { name: 'Fortaleza de Obsidiana', mode: 'fortress', mastery: 'fortaleza', color: '#FFB82E', labelX: 84 },
};

const D = (alchemy, forge, treasure, elite) => ({ alchemy, forge, treasure, elite });
export const STAGES = [
  { id: '1-1', world: 1, name: 'Sendero de la Pradera', info: '4 salas · Mini-Jefe al final', plan: ['combat', '?', '?', 'miniboss'], doors: D(3, 3, 2, 2) },
  { id: '1-2', world: 1, name: 'Corazón del Prisma', info: '5 salas · Enfoque en Alquimia y eventos', plan: ['combat', '?', '?', '?', 'intense'], doors: D(5, 2, 4, 1) },
  { id: '1-3', world: 1, name: 'Trono del Tintero', info: '3 salas + 👑 Jefe: El Tintero Mayor', plan: ['combat', '?', '?', 'boss'], doors: D(3, 3, 2, 2), boss: 'El Tintero Mayor' },
  { id: '2-1', world: 2, name: 'Puente de Cuarzo', info: '4 salas · Mini-Jefe', plan: ['combat', '?', '?', 'miniboss'], doors: D(3, 3, 2, 2) },
  { id: '2-2', world: 2, name: 'Galería de Espejos', info: '5 salas · Enemigos combinados', plan: ['combat', '?', '?', '?', 'intense'], doors: D(3, 2, 2, 4), mixed: true },
  { id: '2-3', world: 2, name: 'Santuario de la Reina', info: '3 salas + 👑 La Reina de Cristal', plan: ['combat', '?', '?', 'boss'], doors: D(3, 3, 2, 2), boss: 'La Reina de Cristal' },
  { id: '3-1', world: 3, name: 'Muralla de Forja', info: '4 salas · Mini-Jefe', plan: ['combat', '?', '?', 'miniboss'], doors: D(2, 4, 2, 2) },
  { id: '3-2', world: 3, name: 'Crisol de Sifones', info: '5 salas · Sifones y Grietas de Ámbar', plan: ['combat', '?', '?', '?', 'intense'], doors: D(3, 2, 2, 3), siphons: true },
  { id: '3-3', world: 3, name: 'Trono Monocromo', info: '3 salas + 👑 Jefe Final: Lord Monocromo', plan: ['combat', '?', '?', 'boss'], doors: D(3, 3, 2, 2), boss: 'Lord Monocromo' },
];
export const STAGE_IDS = STAGES.map((s) => s.id);
export const stageById = (id) => STAGES.find((s) => s.id === id) || null;
export const stageIndex = (id) => STAGE_IDS.indexOf(id);
export const stageMode = (s) => WORLDS[s.world].mode;

// ---------- Puertas de la bifurcación ----------
// room: tipo de la sala a la que lleva · sprite: ícono de assets (ADV_ICON)
export const DOORS = {
  alchemy: { name: 'Alquimia', desc: 'Carta de Alquimia garantizada', icon: '⚗', color: '#9B5DE5', txtColor: '#D9C2FF', sprite: 'doorAlchemy', room: 'alchemy' },
  forge: { name: 'Forja', desc: 'Vida máx., curación o recarga', icon: '⚒', color: '#FF9F43', sprite: 'doorForge', room: 'forge' },
  treasure: { name: 'Tesoro', desc: 'Cofres de Esencia y una fuente', icon: '💰', color: '#FFD23F', sprite: 'doorTreasure', room: 'treasure' },
  elite: { name: 'Élite', desc: 'Enemigos duros · gran premio', icon: '☠', color: '#FF4D6D', sprite: 'doorElite', room: 'elite' },
};
export const DOOR_IDS = Object.keys(DOORS);
// Puerta Monumental (antes de la sala final)
export const FINAL_DOOR = {
  miniboss: { name: 'Mini-Jefe', desc: 'Un guardián cierra el paso', icon: '☠', color: '#FF9F43' },
  boss: { name: 'Sala del Jefe', desc: '¡Prepárate!', icon: '👑', color: '#FFD23F' },
  intense: { name: 'Combate Intenso', desc: 'La última prueba de la etapa', icon: '🔥', color: '#FF6B3D' },
};
// Pradera: la puerta elegida tras la Sala 2 decide el Epílogo coleccionable (como las antiguas rutas)
export const DOOR_ENDING = { alchemy: 'alquimia', forge: 'luz', treasure: 'luz', elite: 'tinta' };

// Recompensas de las salas de puerta
export const DOOR_REWARD = {
  alchemyCards: ['vampire', 'volatile', 'ring360', 'stomach2'],   // reacciones, cristales, arcoíris y pigmento
  alchemyCharge: 0.5,                 // + medio Rayo Arcoíris ("poder de color")
  forgeHp: 15, forgeHeal: 0.5, forgeCd: 0.2,
  eliteCoins: 10, treasureChests: 3, chestCoins: 6,
};

// ---------- Mini-Jefes de etapa ----------
export const MINI_BOSS = {
  1: { type: 'bruto', intro: null },   // El Bruto Rey (BIOME.roomBoss.intro)
  2: { type: 'prismato', intro: { title: 'El Prismato Coloso', sub: 'Guardián del Puente de Cuarzo', color: '#8E7CE0', elite: true } },
  3: { type: 'centinela' },             // Centinela de Cuarzo Negro (FORTALEZA.miniBossIntro)
};
