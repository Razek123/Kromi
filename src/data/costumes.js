// Disfraces de Kromi: 6 Sets Completos + 2 de Temporada (+ "Sin disfraz"). Cada set tiene retrato para el Vestidor,
// una pequeña ventaja pasiva y se compra con Esencia o se gana con un Logro.

// Cada disfraz es un sprite integral animado (fila de kromi-costumes-atlas, ver assets.costumeAtlas).
export const COSTUMES = [
  { id: 'none', name: 'Sin disfraz', cost: 0, pill: 'Sin ventaja', perkTxt: 'Kromi al natural: sin ventaja extra' },
  {
    id: 'painter', name: 'Pintor Maestro', cost: 60, perk: 'paint', perkTxt: '+10 % radio de los charcos de pintura', pill: '+10% charcos de pintura',
  },
  {
    id: 'cyber', name: 'Cyber Arcade', cost: 110, perk: 'shot', perkTxt: '+8 % velocidad de los proyectiles', pill: '+8% vel. de disparo',
  },
  {
    id: 'wizard', name: 'Mago Prisma', cost: 0, perk: 'react', perkTxt: '+10 % radio de las Reacciones', pill: '+10% radio de Reacción',
    goal: { key: 'reacts', n: 25, label: 'Reacciones', hint: 'Detona 25 Reacciones de Alquimia' },
  },
  {
    id: 'king', name: 'Rey de Cromalia', cost: 0, perk: 'ess', perkTxt: '+15 % Esencia de cofres y barriles', pill: '+15% Esencia de cofres',
    goal: { key: 'boss', n: 1, label: 'Tintero Mayor', hint: 'Vence a El Tintero Mayor' },
  },
  {
    id: 'crystal', name: 'Caballero Cristal', cost: 0, perk: 'hp', perkTxt: '+15 vida máxima al iniciar la incursión', pill: '+15 vida máxima',
    goal: { key: 'reina', n: 1, label: 'Reina de Cristal', hint: 'Vence a La Reina de Cristal' },
  },
  {
    id: 'seraph', name: 'Serafín Prisma', cost: 0, perk: 'dash', perkTxt: '+10 % velocidad de recarga del Dash', pill: '+10% recarga de Dash',
    goal: { key: 'abyss', n: 10, label: 'Oleada', hint: 'Llega a la Oleada 10 del Abismo' },
  },
  // Temporada 0 (carril Premium del Pase): atlas propio, season-costumes-atlas (npm run slice-season)
  {
    id: 'astro', name: 'Astro Prisma', cost: 0, perk: 'astro', perkTxt: '+12 % velocidad de los proyectiles y chispas estelares', pill: '+12% vel. de proyectiles',
    season: { lv: 8, lane: 'prem' },
  },
  {
    id: 'arkaden', name: 'Campeón Arkaden', cost: 0, perk: 'arkaden', perkTxt: '+10 % daño de las Reacciones y +10 % de Esencia', pill: '+10% Reacción · +10% Esencia',
    season: { lv: 15, lane: 'prem' },
  },
];

// Valores de las ventajas (los lee customization.cosPerk)
export const PERK = { paint: 0.10, shot: 0.08, react: 0.10, ess: 0.15, hp: 15, dash: 0.10, astro: 0.12, arkReact: 0.10, arkEss: 0.10 };

// Guardados antiguos: cada accesorio suelto comprado/ganado pasa a su set completo
export const LEGACY_HAT = { beret: 'painter', shades: 'cyber', wizard: 'wizard', crown: 'king', halo: 'seraph' };

export const portraitFile = (id) => `costumes/portrait_${id}.webp`;
