// Rutas de portal (v3.2; v3.8: tras la Sala 2 y la Sala 4 de la incursión de 7 salas) aparecen 2 portales
// (de estos 3, al azar). La ruta elegida marca el estilo de recompensas hasta la siguiente elección;
// la que elijas tras la Sala 2 decide el Epílogo que se gana al completar la run (Códice → Epílogos).
export const ROUTES = {
  luz: {
    name: 'Ruta Luz', icon: 'sun', color: '#FFD23F', sprite: 'portalLuz', img: 'portal_luz.webp',
    desc: 'Cura 30 % · más corazones',
    heal: 0.3, heart: 2,
  },
  alquimia: {
    name: 'Ruta Alquimia', icon: 'flask', color: '#9B5DE5', sprite: 'portalAlquimia', img: 'portal_alquimia.webp',
    desc: 'Cartas Épicas · +25 % Reacciones', txtColor: '#D9C2FF',
    react: 1.25,
  },
  tinta: {
    name: 'Ruta Tinta', icon: 'quill', color: '#3B2D54', sprite: 'portalTinta', img: 'portal_tinta.webp',
    desc: 'Élites y tinta · ×1,5 Esencia · Prismáticas', txtColor: '#C9B8FF',
    ess: 1.5, prismPts: 0.15, elite: 0.5, ink: 1.8,
  },
};
export const ROUTE_IDS = Object.keys(ROUTES);
export const ROUTE_AFTER = [1, 3];       // salas (índice) tras las que aparecen los portales
export const ENDING_ROOM = 3;            // el portal elegido tras esta sala decide el epílogo
export const PORTAL = { pickR: 70, gap: 420 };

export const ENDINGS = {
  luz: {
    title: 'Epílogo de la Luz',
    txt: 'Kromi eligió el camino de la Luz. Por donde pasó, la Pradera Prisma volvió a respirar: brotaron fuentes de gelatina entre las flores, y los Goteros, ya limpios, lo siguen como gotitas de rocío. La tinta no se destruye: se cura.',
  },
  alquimia: {
    title: 'Epílogo del Alquimista',
    txt: 'Kromi aprendió que ningún color brilla solo. Mezclando Cian, Rojo y Oro abrió el viejo Taller Prisma bajo la pradera, donde los colores se guardan en frascos que nunca se secan. Algún día, cualquiera podrá pintar el mundo.',
  },
  tinta: {
    title: 'Epílogo de la Tinta',
    txt: 'Kromi se adentró en la tinta sin miedo. En el fondo de la Gran Mancha encontró los colores que la tinta se había tragado, todavía vivos. Ahora conoce el secreto: dentro de cada mancha hay un arcoíris esperando salir.',
  },
};
