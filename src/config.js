// Paleta oficial — dirección de arte caricatura 2D cel-shaded (ver GDD §2 y assets/style-ref.png).
// Etiqueta de versión visible en Ajustes (Beta pública)
export const VERSION_LABEL = 'v3.0 Beta';

export const COLORS = {
  outline: '#232136',
  shadow: 'rgba(28,22,48,0.28)',
  // Pradera
  grass: '#6EC85E',
  grassDark: '#57B34B',
  grassPatch: '#63BD55',
  grassLight: '#8BD878',
  hedge: '#4E9E43',
  // Adoquines
  stone: '#B6ADC8',
  stoneAlt: '#BDB4CF',
  stoneJoint: '#7E7494',
  stoneLight: '#D2CBE0',
  wallTop: '#CEC7DC',
  wallFront: '#968CAE',
  // Zonas corruptas (desaturadas, nunca negro)
  corrupt: '#9C97AE',
  corruptDark: '#8A84A0',
  corruptLine: '#6E6984',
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
  // Tinta enemiga
  ink: '#3B2D54',
  inkDark: '#2A1F3D',
  white: '#ffffff',
};

export const PIGMENTS = {
  red: { color: COLORS.red, name: 'Rojo Coral' },
  cyan: { color: COLORS.cyan, name: 'Azul Cielo' },
  gold: { color: COLORS.gold, name: 'Amarillo Sol' },
};
export const PIGMENT_KEYS = ['red', 'cyan', 'gold'];

export const RAINBOW = [COLORS.red, COLORS.orange, COLORS.gold, COLORS.mint, COLORS.cyan, COLORS.violet];

// Vista lógica mínima garantizada (9:16). El canvas rellena la pantalla real.
// Horizontal (16:9): al menos 960×540 unidades de mundo visibles (cámara amplia para anticipar).
// UI: la interfaz DOM usa su propia unidad (--u) para que botones y textos tengan tamaño cómodo al pulgar.
export const VIEW = { baseW: 1066, baseH: 600, uiW: 760, uiH: 400 };
export const WORLD = { w: 1600, h: 2400, wall: 48 };
export const ARENA = { w: 1440, h: 900, wall: 48 };   // arena horizontal

// Límites estrictos de pools (rendimiento en gama media).
export const LIMITS = { particles: 320, projectiles: 72, nodes: 14, numbers: 24, enemies: 24, ink: 24, coins: 60 };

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
  joyRadius: 56,        // radio del joystick de movimiento (en unidades de UI)
  aimRadius: 62,        // radio del stick de disparo (unidades de UI)
  aimDead: 0.28,        // bajo esto el stick de disparo es un toque (auto-apuntado)
  joyDead: 0.12,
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

// Enemigos (r = radio de colisión; sw = ancho del sprite relativo a r; base = pies bajo el centro × r)
export const ENEMY = {
  // lunge: embestida con aviso (v2.4). range: distancia para iniciarla · tell: aviso quieto · speed/time:
  // impulso (frame 3 del atlas) · rec: recuperación (frame 4) · cd: espera entre embestidas
  gotero: { r: 23, hp: 50, speed: 150, accel: 5, dmg: 8, mass: 1, sw: 2.75, base: 0.8, faceL: true, coins: 1,
    lunge: { range: 125, tell: 0.3, speed: 420, time: 0.2, rec: 0.25, cd: [1.4, 2.4] } },
  bruto: { r: 37, hp: 180, speed: 68, accel: 2.5, dmg: 18, mass: 2.6, sw: 2.85, base: 0.85, faceL: false, coins: 4,
    lunge: { range: 235, tell: 0.45, speed: 340, time: 0.42, rec: 0.35, cd: [2.4, 3.6], big: true } },
  manchador: { r: 26, hp: 70, speed: 110, accel: 3.5, dmg: 12, mass: 1.3, sw: 2.6, base: 0.85, faceL: true, coins: 2,
    near: 180, far: 260, cdMin: 2.0, cdMax: 3.1, tell: 0.4, shotSpeed: 235 },
  // Jefe final del Mundo 1 (IA en boss.js)
  tintero: { r: 60, hp: 1800, speed: 58, accel: 2, dmg: 18, mass: 14, sw: 3.5, base: 0.85, faceL: false, coins: 0 },
};

// El Tintero Mayor
export const BOSS = {
  speed2: 92,                        // fase 2: más rápido
  slamCd: 3.6, slamTell: 1.0, slamAir: 0.4, slamR: 125, slamDmg: 20, slamRecover: 0.7,
  ringN: 6, ringSpeed: 210, inkDmg: 12,
  summonCd: 9, maxAdds: 4,
  burstCd: 2.4, burstTell: 0.35, burstGap: 0.16, burstSpeed: 300,
  dashCd: 4.6, dashTell: 0.8, dashSpeed: 640, dashTime: 0.7, dashDmg: 22,
  roar: 1.3,
};

// Dash Cromático (libre desde el inicio; recarga de 1,5 s)
export const DASH = { time: 0.18, speed: 780, invuln: 0.25, cd: 1.5 };

// Oleadas de la Grieta de Tinta
export const WAVES = [
  { gotero: 5, manchador: 1 },
  { gotero: 5, manchador: 2, bruto: 1 },
  { gotero: 6, manchador: 3, bruto: 2 },
];

export const DEBUG = new URLSearchParams(location.search).has('debug');
