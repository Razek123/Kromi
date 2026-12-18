// Lienzo Cero — Jefe Secreto de Kromi v1.0 (datos puros). La IA vive en bosses/lienzoCero.js.
// Aparece en la 4.ª ronda del Asalto de Jefes (bossRush.js) y cada 20 oleadas del Abismo Infinito.
//  Fase 1 «El Soberano» (100 → 45 %): Absorción de Pigmento, Barrido Prismático y Jaula de Escudos.
//  Transición (45 %): 1,6 s invulnerable, empujón sin daño, título «NÚCLEO DESATADO».
//  Fase 2 (< 45 %): +20 % velocidad y cadencia, Borrado de Lienzo y (< 30 %) el Torbellino del Vacío.
// Dificultad objetivo 9,5/10: telegrafía todo, pero castiga quedarse quieto o depender de un solo color.
export const LIENZO = {
  id: 'lienzo_cero',
  stats: { r: 64, hp: 6200, speed: 84, accel: 2.4, dmg: 20, mass: 16, sw: 3.4, base: 0.85, faceL: false, coins: 0, boss: true },
  ai: {
    p2: 0.45, ultAt: 0.30, dual: 0.20,          // fase 2 · Torbellino del Vacío · absorbe 2 colores
    hover: 300,                                 // distancia preferida a Kromi (flota)
    absorb: { every: 10, every2: 8, bounceDmg: 7 },
    sweep: { cd: 6.4, fanN: 7, fanArc: 1.1, fanSpeed: 300, fanDmg: 13, fanT: 0.5, tell: 0.7, arc: 110, time: 1.15, len: 980, w: 46, dmg: 26 },
    cage: { cd: 11, tell: 0.6, R0: 320, time: 2.2, dmg: 28, hitR: 34, breakPst: 0.35, breakR: 175 },
    transition: { time: 1.6, push: 620 },
    erase: { cd: 12, tell: 0.95, n: 3, R: [140, 175], life: 7, dps: 12, clean: 95 },
    vortex: { cd: 15, pull: 1.4, pullF: 520, laserTell: 0.38, laserT: 0.3, laserW: 40, laserDmg: 24,
      ring: 1.5, ringN: 12, ringWaves: 3, ringSpeed: 240, ringDmg: 12, burstN: 16, burstSpeed: 300, burstDmg: 14,
      pulseSpeed: 820, pulseW: 46, pulseDmg: 32, pulsePst: 0.25 },
    p2Mul: 1.2,                                 // fase 2: velocidad y cadencia +20 %
  },
  intro: { title: 'Lienzo Cero', sub: 'El Soberano del Vacío', sprite: 'lienzo_cero', crown: false, color: '#E9E4FF' },
  hpBarName: 'LIENZO CERO · EL SOBERANO',
  hpBarName2: 'LIENZO CERO · NÚCLEO DESATADO',
  reward: { first: 400, again: 140 },   // Esencia: primera victoria / revancha
};
