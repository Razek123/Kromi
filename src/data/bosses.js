// Jefes (datos puros, sin lógica). La IA vive en boss.js (Tintero) y enemies.js (Bruto Rey).
// Para el Mundo 2 basta con añadir aquí su jefe y referenciarlo desde su bioma (data/biomes.js).

// El Tintero Mayor — jefe final de la Pradera Prisma
export const TINTERO = {
  id: 'tintero',
  // Estadísticas base (se fusionan en ENEMY.tintero)
  stats: { r: 60, hp: 1800, speed: 58, accel: 2, dmg: 18, mass: 14, sw: 3.5, base: 0.85, faceL: false, coins: 0 },
  // Patrones de ataque (boss.js)
  ai: {
    speed2: 92,                        // fase 2 (<50 % PV): más rápido
    slamCd: 3.6, slamTell: 1.0, slamAir: 0.4, slamR: 125, slamDmg: 20, slamRecover: 0.7,
    ringN: 6, ringSpeed: 210, inkDmg: 12,
    summonCd: 9, maxAdds: 4,
    burstCd: 2.4, burstTell: 0.35, burstGap: 0.16, burstSpeed: 300,
    dashCd: 4.6, dashTell: 0.8, dashSpeed: 640, dashTime: 0.7, dashDmg: 22,
    roar: 1.3,
  },
  // Presentación cinemática (hud.js → showBossIntro)
  intro: { title: '¡EL TINTERO MAYOR!', sub: 'Jefe de la Gran Mancha', sprite: 'tintero', crown: false, color: '#9B5DE5' },
  hpBarName: 'EL TINTERO MAYOR',
};

// Bruto Rey — jefe de la Sala 5 en Grietas y Asalto, y de cada ciclo del Abismo
export const BRUTO_REY = {
  id: 'brutoRey',
  base: 'bruto',                     // enemigo base al que se le aplica el modificador
  scale: { r: 1.55, hp: 6, speed: 1.15, dmgBonus: 6 },
  wave: { cd: 4.2, tell: 0.85, n: 12, speed: 230, dmg: 14, firstCd: 2.5 },   // onda de tinta
  escort: { gotero: 3, manchador: 1 },
  intro: { title: '¡EL BRUTO REY!', sub: 'Esquiva su onda de tinta', sprite: 'bruto', crown: true, color: '#FF4D6D' },
};

export const BOSSES = { tintero: TINTERO, brutoRey: BRUTO_REY };

// Bloqueo de controles durante la entrada del jefe (s)
export const BOSS_INTRO_LOCK = 1.4;
