// Paleta oficial — dirección de arte caricatura 2D cel-shaded (ver GDD §2 y assets/style-ref.png).
// Los datos de bioma, salas y jefes viven en src/data/ (listos para el Mundo 2).
import { BIOME, JARDIN } from './data/biomes.js';
import { TINTERO, REINA } from './data/bosses.js';
import { FORT_ENEMIES, LORD } from './data/fortress.js';
import { LIENZO_CERO } from './data/lienzoCero.js';
import { ESPECTRO } from './data/espectro.js';
export { WAVES } from './data/rooms.js';
export { APP_STAGE, IS_BETA_FINAL, IS_PRODUCTION } from './appStage.js';
// Etiqueta de versión visible en Ajustes (Beta pública)
export const VERSION_LABEL = 'v3.2 Beta';

export const COLORS = {
  outline: '#232136',
  shadow: 'rgba(28,22,48,0.28)',
  // Suelo del bioma activo (data/biomes.js)
  ...BIOME.palette,
  // Kromi
  mint: '#4AE3B5',
  mintDark: '#2FBF93',
  mintLight: '#A8F5DC',
  cheek: 'rgba(255,128,160,0.75)',
  // Pigmentos
  red: '#FF4D6D',
  cyan: '#29C5F6',
  gold: '#FFD23F',
  // Acentos arcoíris
  orange: '#FF9F43',
  violet: '#9B5DE5',
  emerald: '#2ECC8F',
  // Tinta enemiga
  ink: '#3B2D54',
  inkDark: '#2A1F3D',
  white: '#ffffff',
};

export const PIGMENTS = {
  red: { color: COLORS.red, name: 'Rojo Coral' },
  cyan: { color: COLORS.cyan, name: 'Azul Cielo' },
  gold: { color: COLORS.gold, name: 'Amarillo Sol' },
  // Mundo 2 (se equipan en MEJORAS › PALETA)
  violet: { color: COLORS.violet, name: 'Violeta' },
  emerald: { color: COLORS.emerald, name: 'Esmeralda' },
};
export const PIGMENT_KEYS = ['red', 'cyan', 'gold'];

export const RAINBOW = [COLORS.red, COLORS.orange, COLORS.gold, COLORS.mint, COLORS.cyan, COLORS.violet];

// Vista lógica mínima garantizada (9:16). El canvas rellena la pantalla real.
// Horizontal (16:9): al menos 960×540 unidades de mundo visibles (cámara amplia para anticipar).
// UI: la interfaz DOM usa su propia unidad (--u) para que botones y textos tengan tamaño cómodo al pulgar.
export const VIEW = { baseW: 1066, baseH: 600, uiW: 760, uiH: 400 };
export const WORLD = BIOME.map.size;
export const ARENA = BIOME.arena.size;   // arena horizontal

// Límites estrictos de pools (rendimiento en gama media).
// Hotfix Final Beta · anti-lag (Abismo 60+): partículas 160 y números 28 reciclan el más viejo al llenarse;
// monedas: más de coinMerge en el piso → las nuevas se funden en orbes de mayor valor; abyssActive = enemigos
// del Abismo a la vez en la arena (el resto espera en la cola de aparición).
export const LIMITS = { particles: 160, projectiles: 72, nodes: 14, numbers: 28, enemies: 24, ink: 24, coins: 60, coinMerge: 35, abyssActive: 18 };

export const OUTLINE_W = 3.5;

export const TUNING = {
  kromiR: 29,           // ~30% más grande que el Sprint 1 (22)
  speed: 240,
  accel: 11,
  magnetR: 125,
  nodeCharge: 34,       // 3 nodos llenan un color
  nodeRespawn: 1.3,
  aimRange: 340,
  squashK: 240,         // muelle de squash & stretch (más elástico)
  squashC: 9,
  squashMax: 0.45,
  rainbowDur: 3,
  rainbowDps: 160,
  beamLen: 560,
  beamWidth: 44,
  targetCount: 12,
  targetR: 26,
  targetHp: 80,
  targetRespawn: 6,
  goldBounceRange: 260,
  joyRadius: 64,        // radio del joystick de movimiento (en unidades de UI)
  aimRadius: 62,        // radio del stick de disparo (unidades de UI)
  aimDead: 0.28,
  aimDelay: 0.11,       // s: toque más corto = disparo auto-apuntado; al mantener, la guía se ve antes del 1.er tiro        // bajo esto el stick de disparo es un toque (auto-apuntado)
  joyDead: 0.1,          // Parche de Balance: base +14 % → zona muerta 10 % (≈ 6 px, igual que antes en px)
  // Sprint 2: vida, combate y calabozo
  maxHp: 100,
  invuln: 0.9,          // invulnerabilidad tras recibir daño (s)
  regenDelay: 4,        // fuera de combate (solo mundo): espera antes de curar
  regenRate: 7,         // HP/s
  portalR: 115,         // radio para mostrar "ENTRAR A GRIETA"
  crystalEvery: 5,      // cristales de los 3 colores en la arena (s)
  coinMagnetR: 150,
  worldRespawn: 9,      // reaparición de enemigos en el mundo (s)
};

// Enemigos del bioma activo + los del Jardín de Cristal + los jefes (estadísticas en data/biomes.js y data/bosses.js)
// v3.8 — Dificultad: enemigos comunes +18 % de vida, +10 % de velocidad y +10 % de cadencia de ataque
// (embestidas y disparos). Los jefes llevan su propio ajuste en data/bosses.js.
export const DIFF = { hp: 1.18, speed: 1.1, rate: 1.1 };
function harden(T) {
  const o = { ...T, hp: Math.round(T.hp * DIFF.hp), speed: Math.round(T.speed * DIFF.speed) };
  if (T.lunge) o.lunge = { ...T.lunge, cd: T.lunge.cd.map((c) => +(c / DIFF.rate).toFixed(2)) };
  if (T.cdMin) { o.cdMin = +(T.cdMin / DIFF.rate).toFixed(2); o.cdMax = +(T.cdMax / DIFF.rate).toFixed(2); }
  return o;
}
const COMMON = { ...BIOME.enemies, ...JARDIN.enemies };
for (const k in COMMON) COMMON[k] = harden(COMMON[k]);
// Mundo 3 (data/fortress.js): sus valores ya están ajustados a la dificultad v3.8
export const ENEMY = { ...COMMON, ...FORT_ENEMIES, tintero: TINTERO.stats, reina: REINA.stats, lord_monocromo: LORD.stats, lienzo_cero: LIENZO_CERO.stats, espectro_espejismo: ESPECTRO.stats, espectro_clon: ESPECTRO.clone };

// El Tintero Mayor (patrones de ataque)
export const BOSS = TINTERO.ai;

// Dash Cromático (libre desde el inicio; recarga de 1,5 s)
export const DASH = { time: 0.18, speed: 780, invuln: 0.25, cd: 1.5 };

export const DEBUG = new URLSearchParams(location.search).has('debug');

// Sitio público: Google Play, correo de soporte y dominio (ver src/siteConfig.js y .env.example)
export { SITE, ROUTES } from './siteConfig.js';
