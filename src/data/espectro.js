// Espectro Espejismo — mini-jefe v1.0 (Abismo: oleadas 3, 8, 13, 18… · Campaña: salas Élite desde el Mundo 2).
// Estadísticas y ritmos de sus 3 patrones (IA en src/enemies/espectroEspejismo.js).
export const ESPECTRO = {
  id: 'espectro_espejismo',
  stats: { r: 38, hp: 1150, speed: 150, accel: 3.2, dmg: 18, mass: 5, sw: 3, base: 0.95, faceL: false, coins: 0, boss: true, es: true },
  // Clon falso del Espejismo: semitransparente, muere de 1 golpe
  clone: { r: 34, hp: 1, speed: 160, accel: 3.2, dmg: 9, mass: 2, sw: 3, base: 0.95, faceL: false, coins: 0, es: true, clone: true },
  hpBarName: 'ESPECTRO ESPEJISMO',
  intro: { title: 'Espectro Espejismo', sub: 'El reflejo que corta', color: '#3EE0A8', elite: true },
  crackTell: 0.6,          // grieta de espejo antes de reaparecer (siempre visible)
  idle: [1.3, 2.0],        // respiro entre patrones (Nv1); Nv2/Nv3 lo acortan
  ambush: { vanish: 0.45, hidden: 0.35, len: 300, width: 26, dmg: 20, rec: 0.75 },
  mirage: { tell: 0.6, clones: 2, life: 7, dash: 560, dashT: 0.4, dmg: 16 },
  burst: { tell: 0.7, shots: 12, speed: 300, dmg: 12 },
  // Nivel por ciclo del Abismo (1 Base · 2 Furioso · 3 Abisal)
  tiers: [null, { hp: 1, cd: 1, extra: 0 }, { hp: 1.35, cd: 0.8, extra: 4 }, { hp: 1.8, cd: 0.68, extra: 8 }],
  reward: { ess: 60, echoes: 12 },
};
