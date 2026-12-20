// Lienzo Cero — Jefe Secreto de Kromi v1.0 (Edición Definitiva). Datos puros: los usan config.js (ENEMY),
// bosses/lienzoCero.js (IA), bossRush.js (4.ª ronda del Asalto de Jefes) y dungeon.js (Abismo cada 20 oleadas).
// IDs estables: jefe 'lienzo_cero' · aspecto secreto 'skin_anomalia' · sello 'drop_canvas_seal'.
// Dificultad objetivo 9,5/10: telegrafía todo, pero castiga quedarse quieto o depender de un solo color.
export const LIENZO_ID = 'lienzo_cero';
export const SEAL_ID = 'drop_canvas_seal';

export const LIENZO_CERO = {
  id: LIENZO_ID,
  hpBarName: 'LIENZO CERO',
  intro: { title: 'LIENZO CERO', sub: 'El Caballero del Lienzo en Blanco · Jefe Secreto', color: '#E8D9A8' },
  reward: { first: 400, again: 140 },   // Esencia: primera victoria / revancha
  stats: { r: 56, hp: 5040, speed: 74, accel: 2.4, dmg: 16, mass: 14, sw: 3.3, base: 0.85, faceL: false, coins: 0, boss: true },
  // Fases por fracción de vida: P1 100–75 · P2 75–45 · P3 45–20 · P4 20–0
  phases: [
    { at: 1.0, name: 'EL SOBERANO', sub: 'Absorbe tu color más usado' },
    { at: 0.75, name: 'CARTÓGRAFO DEL VACÍO', sub: 'Grietas, clones y doble barrido' },
    { at: 0.45, name: 'NÚCLEO DESATADO', sub: '¡Pinta el suelo para sobrevivir al Borrado!' },
    { at: 0.20, name: 'LIENZO EN BLANCO', sub: 'Rompe sus 2 capas y queda expuesto' },
  ],
  shift: { invul: 1.2, push: 600 },
  // Coraza de Pigmento: capas que reducen el daño; cada capa aguanta `layerHp` × vida máx. de desgaste
  guard: { layers: 3, layersP4: 2, layerHp: 0.05, layerHpP4: 0.03, dmgMul: 0.4, comboWin: 3.5, sameMax: 4, regen: 0.15, beamCd: 3 },
  stun: { time: 4.5, mul: 1.5, cap: 0.18, push: 520 },   // tope del 18 % de su vida por ventana de aturdimiento
  // Jaula de Escudos (Fases 1 y 3): se cierra sobre Kromi; Parry al cerrarse = 1 capa rota
  cage: { cd: 10.5, tell: 0.6, R0: 300, time: 2.1, hitR: 40, dmg: 24 },
  absorb: { every: 7, everyP4: 5, regen: 0.04 },
  sweep: { tell: 0.75, R: 270, dmg: 20, cd: 3.45, fastTell: 0.45 },
  fan: { tell: 0.55, n: 5, spread: 0.9, speed: 250, curve: 1.1, dmg: 12, cd: 3.9 },
  cracks: { tell: 0.8, life: 6, n: 2, w: 26, dmg: 14, cd: 5.6 },
  clone: { delay: 0.6, life: 4, crossTell: 0.6, len: 300, w: 56, dmg: 18, cd: 7.1 },
  dsweep: { gap: 0.5, ringN: 14, ringSpeed: 240, dmg: 12, cd: 4.9 },
  erase: { tell: 1.0, life: 6, frac: 0.6, cols: 8, rows: 5, dmg: 10, paintR: 74, paintLife: 5, cd: 9.75 },
  vortex: { tell: 0.85, life: 4, pull: 150, arms: 4, len: 560, w: 24, spin: 0.85, spinP4: 1.45, p4Mul: 1.15, dmg: 14, cd: 7.1 },
  rain: { mark: 0.7, n: 8, gap: 0.2, R: 66, dmg: 14, cd: 4.9 },
  ring: { tell: 1.0, band: 150, dmg: 10 },   // P4: el anillo exterior de la arena se apaga (dañino) durante el Combo Final
  combo: { cd: 8.25 },
  // Parche de Balance «La Gran Pelea»: cooldowns y pausas −25 % · vida +40 % · vida adaptativa
  pace: 0.75,                                            // × tiempos de recuperación entre patrones
  adapt: { upg: 0.3, perCard: 0.04, cardsMax: 0.2, max: 0.45 },   // Taller (hasta +30 %) + cartas (+4 % c/u, hasta +20 %) · tope +45 %
};
