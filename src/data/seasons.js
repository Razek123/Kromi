// Temporadas (Pase de Batalla) y Facturación: todo es dato. Una temporada nueva = un objeto nuevo aquí
// (y su id en CURRENT_SEASON); la UI (season.js) y la lógica (seasonpass.js) no cambian.
//
// BILLING_MODE es la ÚNICA bandera de cobro de todo el juego:
//   'beta_simulated' → la Tienda Prisma acredita Gemas sin cobro real ($0) y registra qué paquetes atraen
//                       (betaShopAnalytics en localStorage). Es lo que corre en la Beta.
//   'live_payments'  → reservado para el Lanzamiento Oficial v1.0: gemshop.js pedirá el cobro a la
//                       pasarela de la tienda (aún sin implementar: con esta bandera la tienda queda cerrada).
export const BILLING_MODE = 'beta_simulated';
export const isBetaBilling = () => BILLING_MODE === 'beta_simulated';

// Recompensas: { t: tipo, n: cantidad, id }
//   ess (Esencia) · chest (cofre de Esencia) · gems (Gemas Prisma) · jelly (gelatina del Vestidor)
//   set (disfraz integral) · vip (Insignia VIP + Marco Dorado en la Run Card) · boost (+10 % XP de Temporada)
//   crown (Corona de Temporada: sello en el perfil y en la Run Card) · trail (Estela Arcoíris Dorada en el Dash)
const ess = (n) => ({ t: 'ess', n });
const chest = (n) => ({ t: 'chest', n });
const gems = (n) => ({ t: 'gems', n });

export const SEASONS = {
  season_0_beta: {
    id: 'season_0_beta', number: 0, title: 'Temporada 0: Beta Fundadores', short: 'BETA FUNDADORES',
    maxLevel: 15, xpPerLevel: 100, premiumCostGems: 150,
    // Carril Gratis: Esencia, cofres, 40 Gemas (Nv 5 y 12), Obsidiana Ámbar (5), Galaxia Neón (12), Corona (15)
    free: [
      [ess(60)], [chest(100)], [ess(80)], [chest(120)],
      [gems(20), { t: 'jelly', id: 'obsidiana_ambar' }],
      [ess(100)], [chest(150)], [ess(120)], [chest(180)], [ess(150)], [chest(200)],
      [gems(20), { t: 'jelly', id: 'galaxia_neon' }],
      [ess(180)], [chest(250)],
      [{ t: 'crown' }],
    ],
    // Carril Premium (150 Gemas): VIP (1), 150 Gemas recuperables (3, 8, 10, 15), Astro Prisma (8),
    // +10 % XP de Temporada (10), Campeón Arkaden + Estela Arcoíris Dorada (15)
    prem: [
      [{ t: 'vip' }], [chest(150)], [gems(30)], [ess(150)], [chest(200)], [ess(200)], [chest(250)],
      [gems(40), { t: 'set', id: 'astro' }],
      [ess(250)],
      [gems(40), { t: 'boost' }],
      [chest(300)], [ess(300)], [chest(350)], [ess(400)],
      [gems(40), { t: 'set', id: 'arkaden' }, { t: 'trail' }],
    ],
  },
};
export const CURRENT_SEASON = SEASONS.season_0_beta;

// XP de Temporada por evento (el Bono Premium del Nivel 10 suma +10 %)
export const SEASON_XP = { room: 12, raidWin: 30, boss: 60, abyssWave: 6, mission: 25, dailyChest: 40 };
export const SEASON_BOOST = 0.10;

// Tienda de Gemas Prisma (precios de referencia en MXN; en Beta se simulan a $0)
export const GEM_PACKS = [
  { id: 'gem_pack_1', name: 'Chispa Prisma', gems: 60, price: '$19 MXN' },
  { id: 'gem_pack_2', name: 'Trío Prisma', gems: 160, price: '$49 MXN', tag: 'Ideal para Temporada' },
  { id: 'gem_pack_3', name: 'Bolsa Real', gems: 360, price: '$99 MXN', tag: 'Más Popular' },
  { id: 'gem_pack_4', name: 'Cofre Arkaden', gems: 800, price: '$199 MXN', tag: 'Mejor Valor' },
];

// Teaser del Lanzamiento Oficial (Santuario › selector de Mundos y Ajustes)
export const EDITION_LABEL = 'Edición Beta · Temporada 0';
export const NEXT_WORLD = { name: 'Mundo 3: Fortaleza de Obsidiana', note: 'Próximamente en Lanzamiento Oficial v1.0' };
