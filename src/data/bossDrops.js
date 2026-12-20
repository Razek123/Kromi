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

// Kromi v1.0 — Sellos del Lienzo: Lienzo Cero suelta 2 por Asalto de Jefes ganado y 1 en la oleada 20 (40, 60…)
// del Abismo. Con 5 se RECLAMA Kromi Anomalía (aspecto secreto, skin_anomalia): no se vende en ninguna tienda.
export const SEALS = {
  boss: 'lienzo', key: 'sellos', bossName: 'Lienzo Cero', one: 'Sello del Lienzo', many: 'Sellos del Lienzo', goal: 5,
  aspect: 'skin_anomalia', title: 'retador', c: '#C9A13B', icon: 'medal', img: 'ui/drop_canvas_seal.webp',
  src: 'Suelta: Lienzo Cero · 2 por Asalto de Jefes · 1 en el Abismo (oleada 20)',
};
// Tarjeta de Kromi Anomalía en el Vestidor (sección JEFE SECRETO)
export const ANOMALIA = {
  id: 'skin_anomalia', name: 'Kromi Anomalía', goal: SEALS.goal, unit: SEALS.many,
  img: 'skins/anomalia/victory.webp', imgFb: 'skins/anomalia/preview.webp', sealImg: SEALS.img,
  label: 'Aspecto secreto · se forja con 5 Sellos del Lienzo', src: SEALS.src,
};
// Títulos extra al reclamar cada Estela de Jefe (se lucen en el Perfil de Pintor y en el Ranking)
export const DROP_TITLES = { tintero: 'domador', reina: 'cristalero', lord: 'rompeobsidiana' };
export const SEAL_IMG = SEALS.img;
