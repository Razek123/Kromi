// Beta · Drops de Jefes: cada jefe principal suelta su material al caer (1 en ★, 2 en ★★, 3 en ★★★ o más).
// Al juntar la meta se reclama su Estela de Luz exclusiva en el Vestidor (solo se gana así).
// Datos puros (sin imports): los leen storage.js, bossDrops.js, el Vestidor y la pantalla de victoria.
//   key:   llave del contador en save.drops y en Firestore (player_progress.drops)
//   mode:  modo de dungeon.js con el que cae el jefe (masteryStar)
//   img:   sprite real (mismo mapa que assets.js › DROP_IMG)
//   trail: id de la Estela que se reclama (data/costumes.js › TRAILS)
export const BOSS_DROPS = [
  { boss: 'tintero', stage: '1-3', bossName: 'El Tintero Mayor', mode: 'boss', key: 'tinta', icon: 'dropInk',
    one: 'Gota de Tinta Pura', many: 'Gotas de Tinta Pura', goal: 8, trail: 'tinta_pura', c: '#4A3FA8',
    img: 'ui/drop_ink.webp', src: 'Suelta: El Tintero Mayor (1-3) · ★1 / ★★2 / ★★★3' },
  { boss: 'reina', stage: '2-3', bossName: 'La Reina de Cristal', mode: 'garden', key: 'prisma', icon: 'dropPrism',
    one: 'Fragmento de Prisma', many: 'Fragmentos de Prisma', goal: 10, trail: 'prisma_reina', c: '#8E7CE0',
    img: 'ui/drop_prism.webp', src: 'Suelta: La Reina de Cristal (2-3) · ★1 / ★★2 / ★★★3' },
  { boss: 'lord', stage: '3-3', bossName: 'Lord Monocromo', mode: 'fortress', key: 'obsidiana', icon: 'dropObsidian',
    one: 'Esquirla de Obsidiana', many: 'Esquirlas de Obsidiana', goal: 12, trail: 'obsidiana_lord', c: '#FFB82E',
    img: 'ui/drop_obsidian.webp', src: 'Suelta: Lord Monocromo (3-3) · ★1 / ★★2 / ★★★3' },
];
export const DROP_KEYS = BOSS_DROPS.map((d) => d.key);
export const DROP_TRAILS = BOSS_DROPS.map((d) => d.trail);
export const dropByTrail = (id) => BOSS_DROPS.find((d) => d.trail === id) || null;
export const dropByMode = (m) => BOSS_DROPS.find((d) => d.mode === m) || null;
export const dropsFor = (lvl) => Math.max(1, Math.min(3, lvl | 0));   // ★ 1 · ★★ 2 · ★★★ (y Pesadilla) 3

// Vistazo de la v1.0: Kromi Anomalía (recompensa de Lienzo Cero). SOLO VISUAL en la Beta. No es un Aspecto
// (no está en COSTUMES): no se puede reclamar, comprar, desbloquear ni equipar por ningún camino;
// customization.js lo rechaza de forma explícita y storage.js descarta el id si apareciera en un guardado.
// La barra queda fija en 0 / 5 Sellos del Lienzo (sello: 'drop_canvas_seal', se activa en la v1.0).
export const ANOMALIA = {
  id: 'skin_anomalia', name: 'Kromi Anomalía', seal: 'drop_canvas_seal', seals: 0, goal: 5, unit: 'Sellos del Lienzo',
  img: 'skins/anomalia/preview.webp', sealImg: 'ui/drop_canvas_seal.webp',
  label: 'Jefe Secreto · Disponible en el Lanzamiento Oficial v1.0',
  src: 'Suelta: Lienzo Cero (Lanzamiento Oficial v1.0)',
};
// Sprites reales de los drops (npm run slice-drops → ui/): img del material y sello del Lienzo
export const SEAL_IMG = ANOMALIA.sealImg;
