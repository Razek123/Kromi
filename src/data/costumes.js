// v1.0 · Opción A — 15 ASPECTOS de Kromi, cada uno un sprite integral animado dibujado a mano (cero tintes):
//   Común:      Kromi Clásico (base menta)
//   Épico:      6 Sets (Esencia o Logro) · kromi-costumes-atlas
//   Temporada:  Astro Prisma y Campeón Arkaden (Pase) · season-costumes-atlas
//   Mítico / Legendario: 6 Formas Especiales · mythic-forms-atlas (Tienda Prisma, Paquete de Bienvenida, Pase, Lord)
// Cada aspecto tiene una pequeña ventaja pasiva (perk de cosPerk o pasiva de passives.js).
// rarity: 'common' | 'epic' | 'season' | 'mythic' | 'legendary'
export const COSTUMES = [
  { id: 'none', name: 'Kromi Clásico', rarity: 'common', cost: 0, pill: '+10% carga del Arcoíris', perkTxt: '+10 % carga del Arcoíris (gelatina menta original)' },
  {
    id: 'painter', rarity: 'epic', name: 'Pintor Maestro', cost: 60, perk: 'paint', perkTxt: '+10 % radio de los charcos de pintura', pill: '+10% charcos de pintura',
  },
  {
    id: 'cyber', rarity: 'epic', name: 'Cyber Arcade', cost: 110, perk: 'shot', perkTxt: '+8 % velocidad de los proyectiles', pill: '+8% vel. de disparo',
  },
  {
    id: 'wizard', rarity: 'epic', name: 'Mago Prisma', cost: 0, perk: 'react', perkTxt: '+10 % radio de las Reacciones', pill: '+10% radio de Reacción',
    goal: { key: 'reacts', n: 25, label: 'Reacciones', hint: 'Detona 25 Reacciones de Alquimia' },
  },
  {
    id: 'king', rarity: 'epic', name: 'Rey de Cromalia', cost: 0, perk: 'ess', perkTxt: '+15 % Esencia de cofres y barriles', pill: '+15% Esencia de cofres',
    goal: { key: 'boss', n: 1, label: 'Tintero Mayor', hint: 'Vence a El Tintero Mayor' },
  },
  {
    id: 'crystal', rarity: 'epic', name: 'Caballero Cristal', cost: 0, perk: 'hp', perkTxt: '+15 vida máxima al iniciar la incursión', pill: '+15 vida máxima',
    goal: { key: 'reina', n: 1, label: 'Reina de Cristal', hint: 'Vence a La Reina de Cristal' },
  },
  {
    id: 'seraph', rarity: 'epic', name: 'Serafín Prisma', cost: 0, perk: 'dash', perkTxt: '+10 % velocidad de recarga del Dash', pill: '+10% recarga de Dash',
    goal: { key: 'abyss', n: 10, label: 'Oleada', hint: 'Llega a la Oleada 10 del Abismo' },
  },
  // Temporada 0 (carril Premium del Pase): atlas propio, season-costumes-atlas (npm run slice-season)
  {
    id: 'astro', rarity: 'season', name: 'Astro Prisma', cost: 0, perk: 'astro', perkTxt: '+12 % velocidad de los proyectiles y chispas estelares', pill: '+12% vel. de proyectiles',
    season: { lv: 8, lane: 'prem' },
  },
  {
    id: 'arkaden', rarity: 'season', name: 'Campeón Arkaden', cost: 0, perk: 'arkaden', perkTxt: '+10 % daño de las Reacciones y +10 % de Esencia', pill: '+10% Reacción · +10% Esencia',
    season: { lv: 18, lane: 'prem' },
  },
  // ---- Formas Míticas (mythic-forms-atlas) · fx: partículas ambientales propias (aspectFx.js) ----
  { id: 'fresa_glaseada', rarity: 'mythic', mythic: true, name: 'Fresa Glaseada', cost: 0, pack: 'welcome',
    perkTxt: '+15 % daño y radio del disparo Rojo', pill: '+15% disparo Rojo', fx: 'fresa' },
  { id: 'cristal_helado', rarity: 'mythic', mythic: true, name: 'Cristal Helado', cost: 0, gems: 120,
    perkTxt: '+15 % velocidad en pintura y Dash −0,25 s', pill: '+15% en pintura · Dash −0,25 s', fx: 'hielo' },
  { id: 'espectro_neon', rarity: 'mythic', mythic: true, name: 'Espectro Neón', cost: 0, gems: 120,
    perkTxt: '+25 % daño de las Reacciones', pill: '+25% daño de Reacción', fx: 'espectro' },
  { id: 'ambar_solar', rarity: 'legendary', mythic: true, name: 'Ámbar Solar', cost: 0, gems: 180,
    perkTxt: '+25 % Esencia y +1 rebote del disparo Oro', pill: '+25% Esencia · +1 rebote Oro', fx: 'ambar' },
  { id: 'galaxia_cosmica', rarity: 'mythic', mythic: true, name: 'Galaxia Cósmica', cost: 0, season: { lv: 25, lane: 'prem' },
    perkTxt: '+15 % carga del Arcoíris', pill: '+15% carga del Arcoíris', fx: 'galaxia' },
  { id: 'obsidiana_forja', rarity: 'mythic', mythic: true, name: 'Obsidiana Forja', cost: 0, reward: 'monocromo', gems: 200,
    perkTxt: '+10 % daño a Jefes', pill: '+10% daño a Jefes', fx: 'forja' },
  // ---- Aspectos de Fundador (Beta Final · skins/skin_*.webp): solo se consiguen en la Beta ----
  { id: 'skin_proto', rarity: 'founder', founder: 'link', name: 'Kromi Prototipo', cost: 0,
    desc: 'Regalo de Beta · ¡Estuviste desde el inicio! Vincula tu correo para desbloquearlo permanentemente',
    perkTxt: 'Cosmético de Fundador · el boceto original de Kromi', pill: 'Fundador · Beta' },
  { id: 'skin_prisma01', rarity: 'founder', founder: 'monocromo', name: 'Kromi Prisma 01', cost: 0,
    desc: 'Logro de Beta · Por vencer a Lord Monocromo en la Beta Cerrada',
    perkTxt: 'Cosmético de Fundador · corona de la Beta Cerrada', pill: 'Fundador · Logro' },
  // ---- Secreto v1.0 · Kromi Anomalía (skins/anomalia): 5 Sellos del Lienzo (Lienzo Cero). NO se vende ----
  { id: 'skin_anomalia', rarity: 'secret', drop: 'seals', name: 'Kromi Anomalía', cost: 0,
    desc: 'Un error en el lienzo: halo fracturado y cubitos glitch que flotan a su alrededor',
    perkTxt: 'Cosmético secreto · forjado con 5 Sellos del Lienzo', pill: 'Secreto · Sellos del Lienzo' },
];
export const FOUNDER_SKINS = ['skin_proto', 'skin_prisma01'];

export const RARITY = {
  common: { name: 'COMÚN', c: '#57D9A3' },
  epic: { name: 'ÉPICO', c: '#9B5DE5' },
  season: { name: 'TEMPORADA', c: '#FFB82E' },
  mythic: { name: 'MÍTICO', c: '#FF5E7E' },
  legendary: { name: 'LEGENDARIO', c: '#F8B830' },
  founder: { name: 'FUNDADOR', c: '#C9A13B' },
  secret: { name: 'SECRETO', c: '#E9E4FF' },
};
export const MYTHIC_IDS = COSTUMES.filter((c) => c.mythic).map((c) => c.id);

// ---- Estelas de Luz (trails.js): se equipan sobre cualquier aspecto ----
// src: de dónde sale (Pase de Temporada o Paquete de Bienvenida); el ícono vive en ui-icons/trail_<id>.webp
export const TRAILS = [
  { id: 'cyan_comet', name: 'Cometa Cian', desc: 'Cinta azul eléctrico con chispas nítidas', c: '#4CD4FF', season: { lv: 4, lane: 'free' } },
  { id: 'stardust', name: 'Polvo Estelar', desc: 'Rastro dorado con estrellitas de 4 puntas', c: '#F8B830', season: { lv: 12, lane: 'free' }, pack: 'welcome' },
  { id: 'solar_fire', name: 'Fuego Solar', desc: 'Llamas caramelo naranja y oro con brasas', c: '#FF8A3D', season: { lv: 6, lane: 'prem' } },
  { id: 'neon_crystal', name: 'Cristal Neón', desc: 'Fragmentos geométricos cian y rosa', c: '#FF5E7E', season: { lv: 14, lane: 'prem' } },
  { id: 'cosmic_galaxy', name: 'Galaxia Cósmica', desc: 'Neblina índigo-violeta con micro-estrellas', c: '#7B5CFF', season: { lv: 20, lane: 'prem' } },
  { id: 'arkaden_prism', name: 'Prisma Arkaden', desc: 'Arcoíris líquido bordeado en oro', c: '#FFD23F', season: { lv: 25, lane: 'prem' } },
  // Beta · Drops de Jefes (data/bossDrops.js): solo se reclaman juntando el material de cada jefe
  { id: 'tinta_pura', name: 'Tinta Pura', desc: 'Cinta de tinta índigo con gotas que salpican', c: '#4A3FA8', drop: 'tintero' },
  { id: 'prisma_reina', name: 'Prisma de la Reina', desc: 'Facetas lila y cian con destellos de cristal', c: '#8E7CE0', drop: 'reina' },
  { id: 'obsidiana_lord', name: 'Obsidiana Monocroma', desc: 'Humo negro con esquirlas y vetas de oro', c: '#FFB82E', drop: 'lord' },
];
export const TRAIL_IDS = TRAILS.map((t) => t.id);
export const trailIcon = (id) => `ui-icons/trail_${id}.webp`;

// Valores de las ventajas (los lee customization.cosPerk)
export const PERK = { paint: 0.10, shot: 0.08, react: 0.10, ess: 0.15, hp: 15, dash: 0.10, astro: 0.12, arkReact: 0.10, arkEss: 0.10 };

// Guardados antiguos: cada accesorio suelto comprado/ganado pasa a su set completo
export const LEGACY_HAT = { beret: 'painter', shades: 'cyber', wizard: 'wizard', crown: 'king', halo: 'seraph' };

export const portraitFile = (id) => `costumes/portrait_${id}.webp`;
