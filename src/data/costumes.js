// Disfraces de Kromi: 6 Sets Completos (+ "Sin disfraz"). Cada set tiene retrato para el Vestidor,
// una pequeña ventaja pasiva y se compra con Esencia o se gana con un Logro.
//
// Piezas (public/assets/sprites/costumes/, npm run slice-costumes) en 3 capas de profundidad:
//   back  → detrás de Kromi (capas, alas, hombreras), con retraso de muelle al moverse
//   front → delante del cuerpo (bufanda, capa de mago, audífonos)
//   head  → sobre la cabeza (boina, visor, sombrero, corona, tiara, halo)
// Anclaje de cada pieza, relativo al frame activo del atlas de Kromi (sigue su squash & stretch):
//   at     altura del ancla, en fracción del alto del cuerpo desde la coronilla (0 = punta, 1 = base)
//   px,py  punto de la imagen que va en el ancla (fracciones del ancho/alto de la pieza)
//   w      ancho de la pieza en fracciones del ancho del cuerpo
//   dx     corrimiento horizontal hacia donde mira, en fracciones del ancho del cuerpo
//   crop   (opcional) [y0, y1]: solo se dibuja esa franja horizontal de la imagen
//   rot    inclinación (rad, + = hacia donde mira) · shadow: ancho de la sombra de contacto (× ancho de
//          la fila del cuerpo en `at`) y su posición (sat) · bob: flota (× alto) · flap: aleteo
export const COSTUMES = [
  { id: 'none', name: 'Sin disfraz', cost: 0, pill: 'Sin ventaja', perkTxt: 'Kromi al natural: sin ventaja extra' },
  {
    id: 'painter', name: 'Pintor Maestro', cost: 60, perk: 'paint', perkTxt: '+10 % radio de los charcos de pintura', pill: '+10% charcos de pintura',
    head: [{ img: 'hat_beret', at: 0.24, px: 0.5, py: 0.8, w: 0.74, dx: 0.06, rot: 0.16, shadow: 0.84, sat: 0.28 }],
    front: [{ img: 'body_scarf', at: 0.76, px: 0.42, py: 0.3, w: 0.96, dx: 0.02, rot: 0.04, shadow: 0.96, sat: 0.72 }],
  },
  {
    id: 'cyber', name: 'Cyber Arcade', cost: 110, perk: 'shot', perkTxt: '+8 % velocidad de los proyectiles', pill: '+8% vel. de disparo',
    front: [{ img: 'body_headphones', at: 0.52, px: 0.5, py: 0.66, w: 1.06, dx: 0.04, rot: 0 }],
    head: [{ img: 'hat_visor', at: 0.45, px: 0.5, py: 0.5, w: 0.84, dx: 0.09, rot: 0 }],
  },
  {
    id: 'wizard', name: 'Mago Prisma', cost: 0, perk: 'react', perkTxt: '+10 % radio de las Reacciones', pill: '+10% radio de Reacción',
    goal: { key: 'reacts', n: 25, label: 'Reacciones', hint: 'Detona 25 Reacciones de Alquimia' },
    // Manto detrás (con muelle) y, delante, solo la franja del cuello con el broche de estrella
    back: [{ img: 'body_wizard_cape', at: 0.46, px: 0.5, py: 0.1, w: 1.18, dx: 0, rot: 0 }],
    front: [{ img: 'body_wizard_cape', crop: [0.25, 0.43], at: 0.83, px: 0.5, py: 0.3, w: 0.98, dx: 0.02, rot: 0, shadow: 0.95, sat: 0.71 }],
    head: [{ img: 'hat_wizard', at: 0.22, px: 0.46, py: 0.82, w: 0.98, dx: 0.04, rot: 0.08, shadow: 0.84, sat: 0.24 }],
  },
  {
    id: 'king', name: 'Rey de Cromalia', cost: 0, perk: 'ess', perkTxt: '+15 % Esencia de cofres y barriles', pill: '+15% Esencia de cofres',
    goal: { key: 'boss', n: 1, label: 'Tintero Mayor', hint: 'Vence a El Tintero Mayor' },
    back: [{ img: 'body_king_cape', at: 0.4, px: 0.5, py: 0.14, w: 1.14, dx: 0, rot: 0 }],
    head: [{ img: 'hat_crown', at: 0.16, px: 0.5, py: 0.84, w: 0.62, dx: 0.05, rot: 0.08, shadow: 0.66, sat: 0.18 }],
  },
  {
    id: 'crystal', name: 'Caballero Cristal', cost: 0, perk: 'hp', perkTxt: '+15 vida máxima al iniciar la incursión', pill: '+15 vida máxima',
    goal: { key: 'reina', n: 1, label: 'Reina de Cristal', hint: 'Vence a La Reina de Cristal' },
    back: [{ img: 'body_crystal_shoulders', at: 0.38, px: 0.5, py: 0.4, w: 1.5, dx: 0, rot: 0 }],
    head: [{ img: 'hat_crystal', at: 0.25, px: 0.5, py: 0.82, w: 0.8, dx: 0.05, rot: 0.05, shadow: 0.82, sat: 0.28 }],
  },
  {
    id: 'seraph', name: 'Serafín Prisma', cost: 0, perk: 'dash', perkTxt: '+10 % velocidad de recarga del Dash', pill: '+10% recarga de Dash',
    goal: { key: 'abyss', n: 10, label: 'Oleada', hint: 'Llega a la Oleada 10 del Abismo' },
    back: [{ img: 'body_wings', at: 0.42, px: 0.5, py: 0.52, w: 1.6, dx: -0.02, rot: 0, flap: true }],
    head: [{ img: 'hat_halo', at: -0.08, px: 0.5, py: 0.5, w: 0.64, dx: 0.04, rot: -0.06, bob: 0.03 }],
  },
];

// Valores de las ventajas (los lee customization.cosPerk)
export const PERK = { paint: 0.10, shot: 0.08, react: 0.10, ess: 0.15, hp: 15, dash: 0.10 };

// Guardados antiguos: cada accesorio suelto comprado/ganado pasa a su set completo
export const LEGACY_HAT = { beret: 'painter', shades: 'cyber', wizard: 'wizard', crown: 'king', halo: 'seraph' };

// Todas las piezas, para el MANIFEST de assets.js
export const COSTUME_PARTS = ['hat_beret', 'hat_visor', 'hat_wizard', 'hat_crown', 'hat_crystal', 'hat_halo',
  'body_scarf', 'body_headphones', 'body_wizard_cape', 'body_king_cape', 'body_crystal_shoulders', 'body_wings'];
export const portraitFile = (id) => `costumes/portrait_${id}.webp`;
