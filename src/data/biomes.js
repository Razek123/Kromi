// Biomas (datos puros): paleta del suelo, texturas, decorado, props, plantilla de arena, enemigos y música.
// El motor (world.js, assets.js, dungeon.js, enemies.js, music.js) lee el bioma activo desde aquí.
// Mundo 2: añadir su objeto a BIOMES y activarlo con setBiome('id') antes de generar el mapa.
import { TINTERO, BRUTO_REY, REINA } from './bosses.js';

export const PRADERA = {
  id: 'pradera',
  name: 'Pradera Prisma',
  world: 1,
  // Paleta del suelo (se funde en COLORS de config.js)
  palette: {
    grass: '#6EC85E', grassDark: '#57B34B', grassPatch: '#63BD55', grassLight: '#8BD878', hedge: '#4E9E43',
    stone: '#B6ADC8', stoneAlt: '#BDB4CF', stoneJoint: '#7E7494', stoneLight: '#D2CBE0',
    wallTop: '#CEC7DC', wallFront: '#968CAE',
    corrupt: '#9C97AE', corruptDark: '#8A84A0', corruptLine: '#6E6984',   // zonas tomadas por la Tinta
  },
  flowers: ['#ffffff', '#FF8FA3', '#FFD23F', '#B39DFF'],
  // Texturas y props ilustrados (public/assets/sprites)
  tiles: { ground: 'tile-grass.webp', path: 'tile-stone.webp', wall: 'prop-wall.webp' },
  props: { cover: 'bush', breakable: 'barrel' },
  // Mapa del mundo (coordenadas en unidades lógicas)
  // Las coordenadas de caminos, zonas y anclas se escriben sobre el lienzo de diseño (design) y el
  // motor las escala al tamaño real (size): el mundo creció ×1,5 por lado (≈2,25× de área) en v3.2.
  map: {
    design: { w: 1600, h: 2400 },
    size: { w: 2400, h: 3600, wall: 48 },
    seed: 20261209,
    // Caminos (puntos de control Catmull-Rom); W, H, cx, cy = ancho, alto y centro
    paths: (W, H, cx, cy) => [
      [[cx - 60, 0], [cx + 120, 400], [cx - 150, 800], [cx, cy], [cx + 160, 1600], [cx - 120, 2000], [cx + 40, H]],
      [[0, cy + 40], [400, cy - 60], [cx, cy], [1200, cy + 80], [W, cy - 20]],
      [[0, 560], [350, 480], [700, 620], [1100, 520], [W, 600]],
      [[300, H], [420, 1950], [700, 1820], [cx - 40, 1770]],
    ],
    zones: [[330, 300], [1290, 330], [270, 1450], [1340, 1060], [1250, 2060], [430, 2140]],   // corrupción
    decor: { patches: 580, tufts: 3300, flowers: 1550 },
    anchors: { bramble: [1440, 2080], core: [1480, 600], totem: [150, 1900], lore: [[140, 880], [1470, 1660], [760, 2270]] },
  },
  // Plantilla de la arena de combate (Grietas, Asalto, Abismo, Jefe)
  arena: {
    size: { w: 1530, h: 740, wall: 48 },   // Arena abierta: el claro caminable del panorama 21:9 (OPEN_ARENA) entre los muros de colisión
    seed: 777001,
    decor: { patches: 60, tufts: 360, flowers: 120 },
    inkCorners: [[180, 200], [-180, 200], [180, -210], [-180, -210]],   // negativos = desde el borde derecho/inferior
    walls: [[320, 250, 160], [-320, 250, 160], [320, -250, 160], [-320, -250, 160]],   // x, y, largo
    bushes: [[130, 770, 0.9], [-130, 190, 0.9]],                                      // x, y, escala
  },
  // Enemigos del bioma (r = radio de colisión; sw = ancho del sprite relativo a r; base = pies bajo el centro × r)
  // lunge: embestida con aviso · range: distancia para iniciarla · tell: aviso quieto · speed/time: impulso ·
  // rec: recuperación · cd: espera entre embestidas
  enemies: {
    gotero: { r: 23, hp: 50, speed: 150, accel: 5, dmg: 8, mass: 1, sw: 2.75, base: 0.8, faceL: true, coins: 1,
      lunge: { range: 125, tell: 0.3, speed: 420, time: 0.2, rec: 0.25, cd: [1.4, 2.4] } },
    bruto: { r: 37, hp: 180, speed: 68, accel: 2.5, dmg: 18, mass: 2.6, sw: 2.85, base: 0.85, faceL: false, coins: 4,
      lunge: { range: 235, tell: 0.45, speed: 340, time: 0.42, rec: 0.35, cd: [2.4, 3.6], big: true } },
    manchador: { r: 26, hp: 70, speed: 110, accel: 3.5, dmg: 12, mass: 1.3, sw: 2.6, base: 0.85, faceL: true, coins: 2,
      near: 180, far: 260, cdMin: 2.0, cdMax: 3.1, tell: 0.4, shotSpeed: 235 },
  },
  boss: TINTERO,           // jefe final del mundo
  roomBoss: BRUTO_REY,     // jefe de la Sala 7 (última)
  music: { calm: 'calm', combat: 'combat', boss: 'boss' },   // pistas de music.js
};

// Mundo 2 — Jardín de Cristal. Es una incursión de 7 salas lanzada desde el Santuario: reutiliza la
// arena de combate con su propia "piel" (suelo de cristal y cristales como cobertura, world.js →
// setArenaSkin) y su propia fauna. Se desbloquea al vencer al Tintero (o con "Probar Mundo 2").
export const JARDIN = {
  id: 'jardin',
  name: 'Jardín de Cristal',
  world: 2,
  tiles: { ground: 'tile-crystal.webp' },
  props: { cover: 'crystalProp' },
  // Prismato: guarda distancia como el Manchador, pero dispara una ráfaga de 2 esquirlas de cristal
  enemies: {
    prismato: { r: 25, hp: 85, speed: 100, accel: 3.5, dmg: 11, mass: 1.4, sw: 2.75, base: 0.85, faceL: false, coins: 3,
      near: 190, far: 290, cdMin: 2.1, cdMax: 3.0, tell: 0.45, shotSpeed: 290, burst: 2, gap: 0.17 },
  },
  // Oleadas (mismo orden que WAVES en data/rooms.js); la Sala 7 es la Reina con su escolta
  waves: [
    { prismato: 3, gotero: 3 },
    { prismato: 4, gotero: 2, manchador: 1 },
    { prismato: 5, manchador: 2, bruto: 1 },
    { prismato: 4, gotero: 3, manchador: 1 },
    { prismato: 5, gotero: 4, manchador: 2, bruto: 1 },
  ],
  // Colores que se ganan al superar cada sala (índice de sala → color)
  colorRewards: { 1: 'violet', 3: 'emerald' },
  roomBoss: REINA,
  music: { calm: 'calm', combat: 'combat', boss: 'boss' },
};

export const BIOMES = { pradera: PRADERA, jardin: JARDIN };
export let BIOME = PRADERA;
export function setBiome(id) { if (BIOMES[id]) BIOME = BIOMES[id]; return BIOME; }

// Escala del lienzo de diseño al mapa real (caminos, zonas y anclas del mundo)
export const mapScale = () => BIOME.map.size.w / BIOME.map.design.w;
export const mapPt = ([x, y]) => [x * mapScale(), y * (BIOME.map.size.h / BIOME.map.design.h)];

// Resuelve coordenadas negativas como distancia desde el borde (plantillas de arena)
export const fromEdge = (v, size) => (v < 0 ? size + v : v);

// Arenas abiertas panorámicas 21:9 (world1/2/3-floor.webp, scripts/slice-open-arenas.mjs): los 3 escenarios
// comparten encuadre. FLOOR_FRAME = fracción de la imagen FUERA del claro caminable en cada lado (19–81 % en X,
// 24–89 % en Y: la franja segura que una pantalla 16:9 en cover siempre ve); world.js coloca el panorama
// (BG = 2313 × 991 unidades, 21:9 sin deformar) para que ese claro caiga EXACTO sobre la zona de colisión
// (area.wall … area.w − area.wall), y camera.js lo encuadra en «cover» estricto a pantalla completa.
// arena.size sale de esa proporción (claro de 0,62 × 0,65 de una imagen 2,333:1 → 1434 × 644 + muros).
export const FLOOR_FRAME = { l: 0.19, r: 0.19, t: 0.24, b: 0.11 };
// Balcones del norte (fracción de la imagen): ahí se anclan los 2 portales; FINAL = Puerta Monumental al centro
export const OPEN_ARENA = { aspect: 2560 / 1097, balconies: [[0.32, 0.19], [0.68, 0.19]], final: [0.5, 0.185] };
export const ARENA_FLOOR = { pradera: 'world1-floor.webp', crystal: 'world2-floor.webp', obsidian: 'world3-floor.webp' };
