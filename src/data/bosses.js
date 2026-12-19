// Jefes (datos puros, sin lógica). La IA vive en boss.js (Tintero) y enemies.js (Bruto Rey).
// Para el Mundo 2 basta con añadir aquí su jefe y referenciarlo desde su bioma (data/biomes.js).

// El Tintero Mayor — jefe final de la Pradera Prisma
export const TINTERO = {
  id: 'tintero',
  // Estadísticas base (se fusionan en ENEMY.tintero)
  stats: { r: 60, hp: 2250, speed: 58, accel: 2, dmg: 18, mass: 14, sw: 3.5, base: 0.85, faceL: false, coins: 0, boss: true },
  // Patrones de ataque (boss.js)
  ai: {
    speed2: 92,                        // fase 2 (<50 % PV): más rápido
    slamCd: 3.6, slamTell: 1.0, slamAir: 0.4, slamR: 125, slamDmg: 20, slamRecover: 0.7,
    ringN: 6, ringSpeed: 210, inkDmg: 12,
    summonCd: 9, maxAdds: 4,
    burstCd: 2.4, burstTell: 0.35, burstGap: 0.16, burstSpeed: 300,
    dashCd: 4.6, dashTell: 0.8, dashSpeed: 640, dashTime: 0.7, dashDmg: 22,
    roar: 1.3,
    // v3.8 — Fase 2 (<55 %): doble salto (cada aterrizaje suelta anillo de tinta) y ráfaga en espiral
    p2At: 0.55,
    jump2Cd: 5.4, jump2Tell: 0.75, jump2TellB: 0.45, jump2Ring: 10,
    spiralCd: 6.2, spiralTell: 0.7, spiralN: 22, spiralGap: 0.055, spiralStep: 0.52, spiralSpeed: 230, spiralArms: 2,
    // v1.0 Campaña Parte 3 — duelo renovado
    ring2Delay: 0.2,                                     // Doble Salto Entintado: 2.º anillo concéntrico
    rainCd: 7.5, rainTell: 0.9, rainN: 6, rainR: 48, rainDmg: 14, rainSpread: 200,   // Lluvia de Goterones
    vacuumAt: 0.6, vacuumTime: 3, vacuumCd: 16, vacuumSpeed: 280, vacuumR: 760, vacuumRegen: 9, vacuumCut: 45, vacuumCutDmg: 90,   // Aspiradora (Examen M1)
    orbSpeed: 240, orbDmg: 14,                           // Orbe Dorado parriable al cerrar la espiral
  },
  // Presentación cinemática (bossIntro.js)
  intro: { title: 'El Tintero Mayor', sub: 'Señor de las Manchas', sprite: 'tintero', crown: false, color: '#9B5DE5' },
  hpBarName: 'EL TINTERO MAYOR',
};

// Bruto Rey — jefe de la Sala 7 en Grietas y Asalto, y de cada ciclo del Abismo
export const BRUTO_REY = {
  id: 'brutoRey',
  base: 'bruto',                     // enemigo base al que se le aplica el modificador
  scale: { r: 1.55, hp: 6, speed: 1.15, dmgBonus: 6 },
  wave: { cd: 4.2, tell: 0.85, n: 12, speed: 230, dmg: 14, firstCd: 2.5 },   // onda de tinta
  escort: { gotero: 3, manchador: 1 },
  intro: { title: 'El Bruto Rey', sub: 'Puño de la Gran Mancha', sprite: 'bruto', crown: true, color: '#FF4D6D' },
};

// La Reina de Cristal — jefa de la Sala 7 del Jardín de Cristal (Mundo 2). IA en queen.js.
//  Fase 1 (100–50 %): flota tras Kromi, abanico de 3 esquirlas y Rayo Prisma con carril de aviso.
//  Fase 2 (<50 %):    más rápida, Nova (anillo de esquirlas + estallido cercano) e invoca Prismatos.
export const REINA = {
  id: 'reina',
  stats: { r: 56, hp: 2625, speed: 70, accel: 2.2, dmg: 16, mass: 12, sw: 3.3, base: 0.85, faceL: false, coins: 0, boss: true },
  ai: {
    speed2: 96,
    fanCd: 2.6, fanTell: 0.45, fanN: 3, fanSpread: 0.28, shardSpeed: 300, shardDmg: 11,
    beamCd: 4.2, beamTell: 1.0, beamTime: 0.6, beamLen: 900, beamW: 46, beamDmg: 22,
    novaCd: 5.2, novaTell: 0.95, novaN: 14, novaSpeed: 240, novaR: 165, novaDmg: 20,
    summonCd: 10, maxAdds: 3, roar: 1.3,
    // v3.8 — Fase 2: el Rayo Prisma es más largo (carril de aviso más largo) y más rápido (aviso y
    // enfriamiento más cortos). Al 50 %: Escudo de Cristal (absorbe vida; las Reacciones le hacen ×2).
    beam2: { len: 1.3, tell: 0.72, cd: 0.62 },
    shield: { frac: 0.14, reactMul: 2 },
    // v1.0 Campaña Parte 3 — duelo renovado
    bounceCd: 6.8, bounceTell: 0.85, bounceTime: 0.55, bounceLen: 760,                    // Rayo Rebotante (2 cristales)
    mirrorCd: 17, mirrorTime: 10, mirrorFanCd: 1.9, mirrorR: 46, mirrorTake: 0.6, expose: 4, exposeMul: 1.3, exposePst: 30,   // Trío de Espejos (Examen M2)
    sweepCd: 7.5, sweepTell: 0.75, sweepWaves: 3, sweepGap: 0.24, sweepN: 15, sweepArc: 2.3, sweepSpeed: 260,   // Barrido de Estalactitas
    wallCd: 12, wallTell: 0.8, wallSpeed: 175, wallDmg: 10, wallW: 30,                  // Muro de Cristal
  },
  intro: { title: 'La Reina de Cristal', sub: 'Soberana del Reflejo', sprite: 'reina', crown: false, color: '#7FDBFF' },
  hpBarName: 'REINA DE CRISTAL',
  escort: { prismato: 2 },
  reward: { first: 220, again: 80 },   // Esencia: primera victoria / revancha
};

export const BOSSES = { tintero: TINTERO, brutoRey: BRUTO_REY, reina: REINA };

// Bloqueo de controles durante la entrada del jefe (s)
export const BOSS_INTRO_LOCK = 1.4;
