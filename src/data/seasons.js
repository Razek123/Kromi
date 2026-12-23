// Temporadas (Pase de Batalla) y Facturación: todo es dato. Una temporada nueva = un objeto nuevo aquí
// (y su id en CURRENT_SEASON); la UI (season.js) y la lógica (seasonpass.js) no cambian.
//
// BILLING_MODE es la ÚNICA bandera de cobro de todo el juego:
//   'beta_simulated' → la Tienda Prisma acredita Gemas sin cobro real ($0) y registra qué paquetes atraen
//                       (betaShopAnalytics en localStorage). Es lo que corre en la Beta.
//   'live_payments'  → reservado para el Lanzamiento Oficial v1.0: gemshop.js pedirá el cobro a la
//                       pasarela de la tienda (aún sin implementar: con esta bandera la tienda queda cerrada).
import { IS_PRODUCTION } from '../appStage.js';
// Beta Final: compras simuladas a $0 · Lanzamiento ('production'): la simulación se apaga
export const BILLING_MODE = IS_PRODUCTION ? 'live_payments' : 'beta_simulated';
export const isBetaBilling = () => BILLING_MODE === 'beta_simulated';

// Recompensas: { t: tipo, n: cantidad, id }
//   ess (Esencia) · chest (cofre de Esencia) · gems (Gemas Prisma) · set (Aspecto del Vestidor)
//   trail (Estela de Luz, id de TRAILS) · vip (Insignia VIP + Marco Dorado en la Run Card)
//   boost (+10 % XP de Temporada) · crown (Corona de Temporada: sello en el perfil y en la Run Card)
const ess = (n) => ({ t: 'ess', n });
const chest = (n) => ({ t: 'chest', n });
const gems = (n) => ({ t: 'gems', n });
const trail = (id) => ({ t: 'trail', id });
const set = (id) => ({ t: 'set', id });

export const SEASONS = {
  season_0_beta: {
    id: 'season_0_beta', number: 0, title: 'Temporada 0: Beta Fundadores', short: 'BETA FUNDADORES',
    // v1.0 · Opción A: el pase crece a 25 niveles (mismo id: el progreso y lo reclamado se conservan)
    maxLevel: 25, xpPerLevel: 100, premiumCostGems: 150,
    // Carril Gratis: Esencia, cofres, 60 Gemas (5, 10, 15, 20) + 30 (25), Cometa Cian (4), Polvo Estelar (12),
    // Corona de Temporada (25)
    free: [
      [ess(60)], [chest(100)], [ess(80)], [trail('cyan_comet')], [gems(20), chest(120)],
      [ess(100)], [chest(150)], [ess(120)], [chest(180)], [gems(20), ess(150)],
      [chest(200)], [trail('stardust')], [ess(180)], [chest(250)], [gems(20), ess(200)],
      [chest(260)], [ess(220)], [chest(280)], [ess(240)], [gems(20), chest(300)],
      [ess(260)], [chest(320)], [ess(280)], [chest(350)], [{ t: 'crown' }, gems(30)],
    ],
    // Carril Premium (150 Gemas, recuperables: 30 + 40 + 40 + 40): VIP (1), Fuego Solar (6), Astro Prisma (8),
    // +10 % XP (10), Cristal Neón (14), Campeón Arkaden (18), Galaxia Cósmica estela (20),
    // Aspecto Mítico Galaxia Cósmica + Estela Prisma Arkaden (25)
    prem: [
      [{ t: 'vip' }], [chest(150)], [gems(30)], [ess(150)], [chest(200)],
      [trail('solar_fire')], [chest(250)], [gems(40), set('astro')], [ess(250)], [gems(40), { t: 'boost' }],
      [chest(300)], [ess(300)], [chest(350)], [trail('neon_crystal')], [gems(40), ess(400)],
      [chest(400)], [ess(420)], [set('arkaden')], [chest(450)], [trail('cosmic_galaxy')],
      [ess(450)], [chest(500)], [ess(500)], [chest(550)], [set('galaxia_cosmica'), trail('arkaden_prism')],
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

// v1.0 · Paquete de Bienvenida: oferta destacada de una sola vez (en Beta, simulada a $0)
export const WELCOME_PACK = { id: 'welcome_pack', name: 'Paquete de Bienvenida', price: '$39 MXN', gems: 150, aspect: 'fresa_glaseada', trail: 'stardust' };
// Sección «Aspectos Míticos» de la Tienda Prisma (precio en Gemas en data/costumes.js)
export const SHOP_MYTHICS = ['cristal_helado', 'espectro_neon', 'ambar_solar', 'obsidiana_forja'];

// Teaser del Lanzamiento Oficial (Santuario › selector de Mundos y Ajustes)
export const EDITION_LABEL = 'Edición Beta · Temporada 0';
export const NEXT_WORLD = { name: 'Mundo 3: Fortaleza de Obsidiana', note: 'Próximamente en Lanzamiento Oficial v1.0' };
