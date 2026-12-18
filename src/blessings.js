// Bendiciones Prisma: mejoras temporales de una run (Grietas, Asalto Rápido y Abismo Infinito).
// Al terminar una oleada se ofrecen 3 cartas al azar; cada carta se puede subir hasta Nv 3.
// Todo se reinicia al salir de la run. Módulo de puro estado (sin imports): player, projectiles,
// pigments y reactions lo consultan sin crear dependencias circulares.

export const CARDS = [
  { id: 'triple', name: 'Escupitajo Triple', icon: 'trident', c: '#FF6B81', desc: (l) => `Cada disparo sale en abanico de 3${l > 1 ? ` (+${(l - 1) * 15}% daño)` : ''}` },
  { id: 'dashBoom', name: 'Dash Explosivo', icon: 'burst', c: '#FF9F43', desc: (l) => `Al terminar el Dash estallas: ${30 + 15 * (l - 1)} de daño en área` },
  { id: 'volatile', name: 'Cristales Volátiles', icon: 'gem', c: '#29C5F6', desc: (l) => `Absorber un cristal lanza una onda de ${25 + 12 * (l - 1)} de daño` },
  { id: 'ring360', name: 'Arcoíris 360°', icon: 'rainbow', c: '#9B5DE5', desc: (l) => `El Rayo dispara anillos de ${10 + 2 * (l - 1)} gotas de color a tu alrededor` },
  { id: 'vampire', name: 'Vampiro de Reacciones', icon: 'bat', c: '#E0457B', desc: (l) => `Cada Reacción Cromática te cura ${5 * l} de vida` },
  { id: 'giant', name: 'Proyectiles Gigantes', icon: 'bubble', c: '#57D9A3', desc: (l) => `Disparos ${40 * l}% más grandes y ${20 * l}% más fuertes` },
  { id: 'rapid', name: 'Recarga Veloz', icon: 'bolt', c: '#FFD23F', desc: (l) => `Disparas ${Math.round((1 - rapidMul(l)) * 100)}% más rápido y el Dash recarga antes` },
  { id: 'stomach2', name: 'Estómago Doble', icon: 'candy', c: '#FFB3C7', desc: (l) => `Cada disparo de color gasta ${l > 1 ? 'mucho ' : ''}menos pigmento (×${costMul(l).toFixed(2)})` },
  // ULTRA RARA · exclusiva de Abismo Infinito (oleada 4+, ~4,5 % por selector, una sola vez por incursión):
  // los 5 pigmentos a la vez hasta que termine la run (dungeon.js · spectrumOn). max: 1 nivel.
  { id: 'espectro_total', name: 'Espectro Total', icon: 'spectrum', c: '#FFFFFF', max: 1, ultra: true,
    desc: () => 'Desbloquea los 5 pigmentos simultáneos durante el resto de esta incursión en el Abismo.' },
];
export const MAX_LV = 3;
const rapidMul = (l) => [1, 0.72, 0.6, 0.52][l];
const costMul = (l) => [1, 0.5, 0.38, 0.3][l];

// Niveles de cada bendición en la run actual (0 = no la tienes)
export const run = { triple: 0, dashBoom: 0, volatile: 0, ring360: 0, vampire: 0, giant: 0, rapid: 0, stomach2: 0, espectro_total: 0, picks: 0,
  // Evoluciones (Cartas Dúo Doradas): 0/1, se consiguen al cumplir sus 2 requisitos (evolutions.js)
  evo_electric_rain: 0, evo_solar_comet: 0, evo_prism_vortex: 0, evo_immortal_heart: 0 };

// Modificadores de la run (Rutas de portal y pasivas): los fija dungeon.js / routes.js
//   prismPts: puntos extra de probabilidad de Prismática · minEpic: cartas Épica o mejor
//   react: ×daño de Reacciones · ess: ×Esencia · heart: ×corazones de barril
//   elite: probabilidad de que un enemigo normal salga Élite
// shieldCd/shieldDur/shieldBreak: Forjas del Escudo Prismático (−2 s · +0,5 s · Onda de Ruptura ×2 Postura)
export const mods = { prismPts: 0, minEpic: false, react: 1, ess: 1, heart: 1, elite: 0, forgeCd: 0, shieldCd: 0, shieldDur: 0, shieldBreak: false };
export function resetMods() { mods.prismPts = 0; mods.minEpic = false; mods.react = 1; mods.ess = 1; mods.heart = 1; mods.elite = 0; mods.forgeCd = 0; mods.shieldCd = 0; mods.shieldDur = 0; mods.shieldBreak = false; }

export function resetRun() { for (const k in run) run[k] = 0; resetMods(); }

// Multiplicadores que leen los sistemas de combate
export const perk = {
  shotCd: () => rapidMul(run.rapid),
  dashCd: () => (run.rapid ? 0.7 - 0.1 * (run.rapid - 1) : 1) * (run.evo_solar_comet ? 0.8 : 1) * (1 - mods.forgeCd),   // Cometa Solar: −20 % · Forja
  shotCost: () => costMul(run.stomach2),
  shotSize: () => 1 + 0.4 * run.giant,
  shotDmg: () => (1 + 0.2 * run.giant) * (run.triple > 1 ? 1 + 0.15 * (run.triple - 1) : 1),
  dashBoomDmg: () => 30 + 15 * (run.dashBoom - 1),
  volatileDmg: () => 25 + 12 * (run.volatile - 1),
  ringN: () => 10 + 2 * (run.ring360 - 1),
  vampHeal: () => 5 * run.vampire,
  // Vórtice Prisma: +35 % daño del Rayo y +25 % velocidad de recarga del Arcoíris
  beamDmg: () => (run.evo_prism_vortex ? 1.35 : 1),
  rainbowRate: () => (run.evo_prism_vortex ? 1.25 : 1),
};

// Rareza fija por carta: Común (borde azul/verde), Épica (morado con brillo), Prismática (dorado animado).
export const RARITY = {
  common: { name: 'Común', w: 60, rank: 0 },
  epic: { name: 'Épica', w: 30, rank: 1 },
  prism: { name: 'Prismática', w: 10, rank: 2 },
  ultra: { name: 'Ultra Rara', w: 0, rank: 3 },   // no entra por peso: ver ULTRA (sorteo aparte)
};
// Espectro Total: probabilidad por selector de cartas y oleada mínima del Abismo
export const ULTRA = { chance: 0.045, minWave: 4, force: false };   // force: solo panel DEV (100 %)
// Contexto que fija dungeon.js al empezar cada oleada: ¿Abismo?, número de oleada y nº de colores activos
export const cardCtx = { abyss: false, wave: 0, colors: 3 };
export const ultraEligible = () => cardCtx.abyss && cardCtx.wave >= ULTRA.minWave && !run.espectro_total && cardCtx.colors < 5;
export const CARD_RARITY = {
  giant: 'common', rapid: 'common', stomach2: 'common',
  triple: 'epic', vampire: 'epic', volatile: 'epic',
  dashBoom: 'prism', ring360: 'prism',
  espectro_total: 'ultra',
};
export const rarityOf = (id) => CARD_RARITY[id] || 'common';

// n cartas distintas entre las que aún pueden subir de nivel, sorteadas por peso de rareza.
// minRarity: 'epic' en la Sala del Tesoro (si no quedan suficientes, se completa con las demás).
export const cardMax = (id) => (id.startsWith('evo_') ? 1 : CARDS.find((c) => c.id === id)?.max || MAX_LV);
// o.ultra: el selector puede sacar la Ultra Rara (solo selectores de oleada del Abismo; ver ultraEligible)
export function rollCards(n = 3, o = {}) {
  const min = Math.max(RARITY[o.minRarity || 'common'].rank, mods.minEpic ? 1 : 0);
  const avail = CARDS.filter((c) => !c.ultra && run[c.id] < cardMax(c.id) && !(o.exclude || []).includes(c.id));
  let pool = avail.filter((c) => RARITY[rarityOf(c.id)].rank >= min);
  if (pool.length < n) pool = pool.concat(avail.filter((c) => !pool.includes(c)));
  // Prismática: sus pesos se escalan para que la probabilidad de sacar una gane exactamente los puntos
  // extra pedidos (pasiva Prisma Iridiscente, Ruta Tinta), según las cartas que queden en el mazo
  const pts = (o.prismPts ?? 0) + mods.prismPts;
  let kp = 1;
  const W = (c) => RARITY[rarityOf(c.id)].w * (rarityOf(c.id) === 'prism' ? kp : 1);
  const out = [];
  // Sala de Alquimia: una carta de la lista preferida garantizada (si queda alguna disponible)
  if (o.prefer) {
    const pf = pool.filter((c) => o.prefer.includes(c.id));
    if (pf.length) { const c = pf[(Math.random() * pf.length) | 0]; out.push(c); pool.splice(pool.indexOf(c), 1); }
  }
  while (out.length < n && pool.length) {
    kp = 1;
    if (pts > 0) {
      let P = 0, O = 0;
      for (const c of pool) if (rarityOf(c.id) === 'prism') P += RARITY.prism.w; else O += RARITY[rarityOf(c.id)].w;
      if (P > 0 && O > 0) { const pt = Math.min(0.9, P / (P + O) + pts); kp = (pt * O) / (P * (1 - pt)); }
    }
    let tot = 0;
    for (const c of pool) tot += W(c);
    let r = Math.random() * tot, k = 0;
    while (k < pool.length - 1 && (r -= W(pool[k])) > 0) k++;
    out.push(pool.splice(k, 1)[0]);
  }
  // Ultra Rara: sorteo independiente; si sale, va al frente del selector y desplaza a la última carta
  // (al frente para que withEvolution, que recorta a 3, nunca la saque)
  if (o.ultra && n > 0 && ultraEligible() && !(o.exclude || []).includes('espectro_total') && (ULTRA.force || Math.random() < (o.ultraChance ?? ULTRA.chance))) {
    return [CARDS.find((c) => c.id === 'espectro_total'), ...out.slice(0, n - 1)];
  }
  return out;
}

export function grantCard(id) {
  if (!(id in run) || run[id] >= cardMax(id)) return false;
  run[id]++;
  run.picks++;
  return true;
}

export const cardById = (id) => CARDS.find((c) => c.id === id);
