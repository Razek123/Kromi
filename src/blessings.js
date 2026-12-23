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
  { id: 'espectro_total', name: 'Espectro Total', icon: 'spectrum', c: '#FFFFFF', max: 1, ultra: true, relic: true,
    desc: () => 'Desbloquea los 5 pigmentos simultáneos durante el resto de esta incursión en el Abismo.' },
  // Evolución de Reacciones por uso (Parche de Balance): entran al mazo cuando tu reacción más usada de la
  // run llega a 10 detonaciones (Expansión / Impacto) y a 25 (Maestría Doble, Nv3, tras elegir una rama).
  { id: 'react_exp', name: 'Expansión Cromática', icon: 'burst', c: '#7FE3FF', max: 1, gate: () => reactFocusN() >= REACT_EVO.at1,
    desc: () => `${reactFocusName()}: +35 % de radio y efectos más duraderos` },
  { id: 'react_imp', name: 'Impacto Cromático', icon: 'bolt', c: '#FF9F43', max: 1, gate: () => reactFocusN() >= REACT_EVO.at1,
    desc: () => `${reactFocusName()}: +40 % de daño y rompe más Postura y Guardias` },
  { id: 'react_dual', name: 'Maestría Doble', icon: 'sparkle', c: '#FFD23F', max: 1,
    gate: () => reactFocusN() >= REACT_EVO.at2 && (run.react_exp || run.react_imp) && !(run.react_exp && run.react_imp),
    desc: () => `Nv3 · ${reactFocusName()}: Expansión e Impacto a la vez` },
];
export const MAX_LV = 3;
const rapidMul = (l) => [1, 0.72, 0.6, 0.52][l];
const costMul = (l) => [1, 0.5, 0.38, 0.3][l];

// Niveles de cada bendición en la run actual (0 = no la tienes)
export const run = { triple: 0, dashBoom: 0, volatile: 0, ring360: 0, vampire: 0, giant: 0, rapid: 0, stomach2: 0, espectro_total: 0, picks: 0,
  react_exp: 0, react_imp: 0, react_dual: 0, slotsBonus: 0,
  // Evoluciones (Cartas Dúo Doradas): 0/1, se consiguen al cumplir sus 2 requisitos (evolutions.js)
  evo_electric_rain: 0, evo_solar_comet: 0, evo_prism_vortex: 0, evo_immortal_heart: 0 };

// Modificadores de la run (Rutas de portal y pasivas): los fija dungeon.js / routes.js
//   prismPts: puntos extra de probabilidad de Prismática · minEpic: cartas Épica o mejor
//   react: ×daño de Reacciones · ess: ×Esencia · heart: ×corazones de barril
//   elite: probabilidad de que un enemigo normal salga Élite
// shieldCd/shieldDur/shieldBreak: Forjas del Escudo Prismático (−2 s · +0,5 s · Onda de Ruptura ×2 Postura)
export const mods = { luck: 0, prismPts: 0, minEpic: false, react: 1, ess: 1, heart: 1, elite: 0, forgeCd: 0, shieldCd: 0, shieldDur: 0, shieldBreak: false };
export function resetMods() { mods.luck = 0; mods.prismPts = 0; mods.minEpic = false; mods.react = 1; mods.ess = 1; mods.heart = 1; mods.elite = 0; mods.forgeCd = 0; mods.shieldCd = 0; mods.shieldDur = 0; mods.shieldBreak = false; }

export function resetRun() { for (const k in run) run[k] = 0; for (const k in reactUses) delete reactUses[k]; resetMods(); }

// ---------- Evolución de Reacciones por uso ----------
export const REACT_EVO = { at1: 10, at2: 25, rad: 1.35, dur: 1.3, dmg: 1.4, guard: 1 };
const REACT_NAMES = { storm: 'Tormenta', steam: 'Vapor', solar: 'Solar', crystal: 'Cristalización', nova: 'Supernova', acid: 'Ácido', eclipse: 'Eclipse' };
export const reactUses = {};   // detonaciones por reacción en esta run
export function countReaction(kind) { reactUses[kind] = (reactUses[kind] || 0) + 1; return reactUses[kind]; }
// Reacción «foco»: la más usada de la run (la que especializan las cartas)
export function reactFocus() { let b = null, n = 0; for (const k in reactUses) if (reactUses[k] > n) { n = reactUses[k]; b = k; } return b; }
const reactFocusN = () => reactUses[reactFocus()] || 0;
const reactFocusName = () => REACT_NAMES[reactFocus()] || 'Tu reacción';
const specOn = (kind, k) => kind === reactFocus() && (run[k] || run.react_dual);
export const reactSpec = {
  rad: (kind) => (specOn(kind, 'react_exp') ? REACT_EVO.rad : 1),
  dur: (kind) => (specOn(kind, 'react_exp') ? REACT_EVO.dur : 1),
  dmg: (kind) => (specOn(kind, 'react_imp') ? REACT_EVO.dmg : 1),
  guard: (kind) => (specOn(kind, 'react_imp') ? REACT_EVO.guard : 0),   // +niveles de ruptura de Postura/Guardia
};

// ---------- Ranuras de cartas: 6 base, hasta 8 (jefe vencido en la run o Taller) ----------
// Subir de nivel una carta repetida NO gasta ranura. La reliquia (Espectro Total) y las Evoluciones tampoco.
export const SLOTS = { base: 6, max: 8, refund: 25, discard: 15 };
export const isRelic = (id) => id.startsWith('evo_') || !!CARDS.find((c) => c.id === id)?.relic;
export const slotsMax = () => Math.min(SLOTS.max, SLOTS.base + run.slotsBonus);
export const slotsUsed = () => CARDS.reduce((n, c) => n + (run[c.id] > 0 && !isRelic(c.id) ? 1 : 0), 0);
export const needsSlot = (id) => !isRelic(id) && !(run[id] > 0) && slotsUsed() >= slotsMax();
// Validación central (Hotfix Final Beta): ¿esta carta puede entrar YA sin pasar por el reemplazo?
// La usan la subida de nivel, el jefe, los cofres y TODOS los altares (grantCard la vuelve a comprobar).
// Tope de Evoluciones Doradas por run (evolutions.js lo reexporta): 2, vengan de subida de nivel o de altares
export const MAX_RUN_EVOS = 2;
const evoCount = () => Object.keys(run).reduce((n, k) => n + (k.startsWith('evo_') && run[k] > 0 ? 1 : 0), 0);
export const canGrant = (id) => (id in run) && run[id] < cardMax(id) && !needsSlot(id) &&
  !(id.startsWith('evo_') && evoCount() >= MAX_RUN_EVOS);
// Esencia de «Saltar» en selectores y altares del Abismo: escala con la oleada (1-based)
export const skipEssence = (wave = cardCtx.wave + 1) => Math.min(180, 12 + Math.round(wave * 2.5));
export function addCardSlot() { if (slotsMax() >= SLOTS.max) return false; run.slotsBonus++; return true; }
// Reemplazo: la carta vieja sale (devuelve Esencia según su nivel) y la nueva entra
export function dropCard(id) { const l = run[id] || 0; run[id] = 0; return SLOTS.refund * l; }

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

// Parche de Balance · 4 rarezas con borde propio: Común (verde), Rara (azul), Épica (morado con brillo) y
// Ultra Rara (prisma animado). La probabilidad de cada rareza depende de la sala/oleada de la run.
export const RARITY = {
  common: { name: 'Común', rank: 0 },
  rare: { name: 'Rara', rank: 1 },
  epic: { name: 'Épica', rank: 2 },
  ultra: { name: 'Ultra Rara', rank: 3 },
};
const TIERS = ['common', 'rare', 'epic', 'ultra'];
// % por sala/oleada (1-based): 1–4 · 5–10 · 11+
export const RARITY_TABLE = [
  { upTo: 4, w: [72, 23, 4.5, 0.5] },
  { upTo: 10, w: [52, 32, 13, 3] },
  { upTo: Infinity, w: [35, 35, 22, 8] },
];
export const rarityWeights = (n = cardCtx.wave + 1) => RARITY_TABLE.find((r) => n <= r.upTo).w;
// Espectro Total: oleada mínima del Abismo (su probabilidad sale de la fila Ultra de la tabla)
export const ULTRA = { minWave: 4, force: false };   // force: solo panel DEV (100 %)
// Contexto que fija dungeon.js al empezar cada oleada: ¿Abismo?, número de oleada y nº de colores activos
export const cardCtx = { abyss: false, wave: 0, colors: 3 };
export const ultraEligible = () => cardCtx.abyss && cardCtx.wave >= ULTRA.minWave && !run.espectro_total && cardCtx.colors < 5;
export const CARD_RARITY = {
  giant: 'common', rapid: 'common', stomach2: 'common',
  triple: 'rare', vampire: 'rare', volatile: 'rare', react_exp: 'rare',
  dashBoom: 'epic', ring360: 'epic', react_imp: 'epic',
  espectro_total: 'ultra', react_dual: 'ultra',
};
export const rarityOf = (id) => CARD_RARITY[id] || 'common';

export const cardMax = (id) => (id.startsWith('evo_') ? 1 : CARDS.find((c) => c.id === id)?.max || MAX_LV);
// n cartas distintas entre las que aún pueden subir de nivel. Cada hueco sortea primero la RAREZA (tabla por
// sala, renormalizada a las rarezas que tengan cartas disponibles) y luego una carta de esa rareza.
//   o.minRarity: 'rare' en la Sala del Tesoro · 'epic' en altares Prismáticos (si no quedan, se completa con las demás)
//   o.prismPts / mods.prismPts: puntos extra para Épica (pasiva Prisma Iridiscente, Ruta Tinta)
//   o.ultra: el selector puede sacar Espectro Total (solo oleadas del Abismo; ver ultraEligible)
//   o.strict: (altares Épicos/Prismáticos) la rareza mínima NUNCA baja: ni al tirar el Dado ni al completar
// Ranuras llenas: primero se ofrecen mejoras de nivel de cartas ya equipadas (Nv 1 → 2 → 3). En un altar (strict)
// sin mejoras posibles devuelve [] → dungeon.js paga Esencia directamente (sin bucle de reemplazo).
export function rollCards(n = 3, o = {}) {
  const min = Math.max(RARITY[o.minRarity || 'common'].rank, mods.minEpic ? 1 : 0);
  const ex = o.exclude || [];
  const ok = (c) => run[c.id] < cardMax(c.id) && !ex.includes(c.id) && (!c.gate || c.gate()) &&
    (c.id !== 'espectro_total' || (o.ultra && ultraEligible()));
  const avail = CARDS.filter(ok);
  let pool = avail.filter((c) => RARITY[rarityOf(c.id)].rank >= min);
  if (pool.length < n && !o.strict) pool = pool.concat(avail.filter((c) => !pool.includes(c)));
  const out = [];
  if (slotsUsed() >= slotsMax()) {
    // Ranuras llenas: mejoras de cartas equipadas primero (las de la rareza pedida, luego cualquiera)
    const owned = (c) => run[c.id] > 0 && !isRelic(c.id);
    let ups = pool.filter(owned);
    // altar estricto sin mejoras de su rareza: mejoras de equipadas de al menos Rara (nunca Comunes)
    if (o.strict && !ups.length) ups = avail.filter((c) => owned(c) && RARITY[rarityOf(c.id)].rank >= Math.max(1, min - 1));
    ups = ups.sort(() => Math.random() - 0.5).slice(0, n);
    if (o.strict) return ups;
    out.push(...ups);
    pool = pool.filter((c) => !ups.includes(c));
  }
  // Sala de Alquimia: una carta de la lista preferida garantizada (si queda alguna disponible)
  if (o.prefer && out.length < n) {
    const pf = pool.filter((c) => o.prefer.includes(c.id));
    if (pf.length) { const c = pf[(Math.random() * pf.length) | 0]; out.push(c); pool.splice(pool.indexOf(c), 1); }
  }
  if (ULTRA.force && o.ultra && ultraEligible()) {   // DEV: Espectro Total garantizado
    const u = pool.find((c) => c.id === 'espectro_total');
    if (u) { out.unshift(u); pool.splice(pool.indexOf(u), 1); }
  }
  const pts = ((o.prismPts ?? 0) + mods.prismPts) * 100;
  const base = rarityWeights();
  while (out.length < n && pool.length) {
    const w = TIERS.map((t, i) => (pool.some((c) => rarityOf(c.id) === t && RARITY[t].rank >= min) ? base[i] + (t === 'epic' ? pts : 0) + (t === 'rare' || t === 'epic' ? mods.luck : 0) : 0));   // + Suerte Prismática (Altar del Abismo)
    let tot = w.reduce((a, b) => a + b, 0), tier = null;
    if (tot > 0) { let r = Math.random() * tot; for (let i = 0; i < 4; i++) if ((r -= w[i]) <= 0 && w[i] > 0) { tier = TIERS[i]; break; } tier ||= TIERS[w.findLastIndex((x) => x > 0)]; }
    const list = tier ? pool.filter((c) => rarityOf(c.id) === tier) : pool;
    const c = list[(Math.random() * list.length) | 0];
    out.push(c); pool.splice(pool.indexOf(c), 1);
  }
  // Ultra Rara al frente del selector (withEvolution, que recorta a 3, nunca la saca)
  out.sort((a, b) => (rarityOf(b.id) === 'ultra') - (rarityOf(a.id) === 'ultra'));
  return out;
}

export function grantCard(id) {
  if (!canGrant(id)) return false;   // nunca por fuera del límite de ranuras (6 base, máx. 8; reliquias aparte)
  run[id]++;
  run.picks++;
  return true;
}

export const cardById = (id) => CARDS.find((c) => c.id === id);
