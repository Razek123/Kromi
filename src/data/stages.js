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
  // Mundo 1 · Pradera Prisma: se entra por el claro junto al Arco Arcoíris y se baja hasta el Puente Cristalino
  '1-1': [17.6, 34.5], '1-2': [15.7, 57.5], '1-3': [24.4, 79.5],
  // Mundo 2 · Jardín de Cristal: plataforma inferior → central → superior frente al Portón de Obsidiana
  '2-1': [57.8, 71.5], '2-2': [46.0, 47.2], '2-3': [54.2, 34.0],
  // Mundo 3 · Fortaleza de Obsidiana: plataforma baja → media → estrado del Trono Monocromo (arriba a la derecha)
  '3-1': [79.1, 80.5], '3-2': [88.6, 72.0], '3-3': [88.8, 32.0],
};
// Curvatura de reserva (solo para tramos sin PATH_VIA; hoy todos siguen el camino dibujado)
export const PATH_BEND = {};
// Todos los tramos siguen el camino ilustrado (puntos de paso en % del mapa, Catmull-Rom): sin cruzar
// agua, bosque ni otros nodos. Calibrado sobre cromalia-overworld.webp con rejilla del 5 %.
export const PATH_VIA = {
  '1-2': [[18.6, 39.5], [20.4, 45.5], [20.6, 51], [18.6, 55]],                                  // sendero empedrado en S
  '1-3': [[12.2, 61.5], [8.2, 67], [6.6, 73], [8.6, 79], [12.6, 84.6], [17, 87.4], [21.2, 86]],   // bucle + puente de madera
  '2-1': [[28, 79.6], [31.4, 76.2], [34.2, 71.4], [37, 70.2], [40, 73], [43.6, 78.6], [48, 82.6], [52.6, 82.4], [56, 77]], // Puente Cristalino
  '2-2': [[56.4, 67.4], [55.6, 64.6], [53.4, 61.6], [50.6, 57.6], [47.8, 52.8]],                  // escaleras de cristal
  '2-3': [[49.4, 42.4], [52, 37]],                                                               // pasarela alta
  '3-1': [[57.6, 29.6], [59.5, 23.5], [63.4, 30], [65.4, 40], [66.2, 52], [66.8, 63], [69.4, 70.6], [73.6, 72.8], [76.4, 76.6]], // Portón de Obsidiana → cornisa
  '3-2': [[82.4, 80.2], [85.8, 78.4], [88.2, 75.6]],                                                 // calzada sobre la lava
  '3-3': [[88.8, 66.4], [86.8, 60.4], [83, 54.6], [80, 47.5], [81.4, 42.4], [84.4, 36], [87.4, 33]], // escalinata al Trono
};
// Hitos del camino (etiquetas sobre el mapa)
export const LANDMARKS = [
  { name: 'Puente Cristalino', x: 37.5, y: 66, c: '#8E7CE0' },
  { name: 'Portón de Obsidiana', x: 66.5, y: 25.5, c: '#FFB82E' },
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
  { id: '1-3', world: 1, name: 'Trono del Tintero', info: '3 salas + Jefe: El Tintero Mayor', plan: ['combat', '?', '?', 'boss'], doors: D(3, 3, 2, 2), boss: 'El Tintero Mayor' },
  { id: '2-1', world: 2, name: 'Puente de Cuarzo', info: '4 salas · Mini-Jefe', plan: ['combat', '?', '?', 'miniboss'], doors: D(3, 3, 2, 2) },
  { id: '2-2', world: 2, name: 'Galería de Espejos', info: '5 salas · Enemigos combinados', plan: ['combat', '?', '?', '?', 'intense'], doors: D(3, 2, 2, 4), mixed: true },
  { id: '2-3', world: 2, name: 'Santuario de la Reina', info: '3 salas + Jefa: La Reina de Cristal', plan: ['combat', '?', '?', 'boss'], doors: D(3, 3, 2, 2), boss: 'La Reina de Cristal' },
  { id: '3-1', world: 3, name: 'Muralla de Forja', info: '4 salas · Mini-Jefe', plan: ['combat', '?', '?', 'miniboss'], doors: D(2, 4, 2, 2) },
  { id: '3-2', world: 3, name: 'Crisol de Sifones', info: '5 salas · Sifones y Grietas de Ámbar', plan: ['combat', '?', '?', '?', 'intense'], doors: D(3, 2, 2, 3), siphons: true },
  { id: '3-3', world: 3, name: 'Trono Monocromo', info: '3 salas + Jefe Final: Lord Monocromo', plan: ['combat', '?', '?', 'boss'], doors: D(3, 3, 2, 2), boss: 'Lord Monocromo' },
];
export const STAGE_IDS = STAGES.map((s) => s.id);
export const stageById = (id) => STAGES.find((s) => s.id === id) || null;
export const stageIndex = (id) => STAGE_IDS.indexOf(id);
export const stageMode = (s) => WORLDS[s.world].mode;

// ---------- Puertas de la bifurcación ----------
// room: tipo de la sala a la que lleva · sprite: ícono de assets (ADV_ICON)
export const DOORS = {
  alchemy: { name: 'Alquimia', desc: 'Carta de Alquimia garantizada', icon: 'flask', color: '#9B5DE5', txtColor: '#D9C2FF', sprite: 'doorAlchemy', room: 'alchemy' },
  forge: { name: 'Forja', desc: 'Vida máx., curación o recarga', icon: 'hammer', color: '#FF9F43', sprite: 'doorForge', room: 'forge' },
  treasure: { name: 'Tesoro', desc: 'Cofres de Esencia y una fuente', icon: 'bag', color: '#FFD23F', sprite: 'doorTreasure', room: 'treasure' },
  elite: { name: 'Élite', desc: 'Enemigos duros · gran premio', icon: 'skull', color: '#FF4D6D', sprite: 'doorElite', room: 'elite' },
};
export const DOOR_IDS = Object.keys(DOORS);
// Puerta Monumental (antes de la sala final)
export const FINAL_DOOR = {
  miniboss: { name: 'Mini-Jefe', desc: 'Un guardián cierra el paso', icon: 'skull', color: '#FF9F43' },
  boss: { name: 'Sala del Jefe', desc: '¡Prepárate!', icon: 'crown', color: '#FFD23F' },
  intense: { name: 'Combate Intenso', desc: 'La última prueba de la etapa', icon: 'flame', color: '#FF6B3D' },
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
