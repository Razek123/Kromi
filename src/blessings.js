// Bendiciones Prisma: mejoras temporales de una run (Grietas, Asalto Rápido y Abismo Infinito).
// Al terminar una oleada se ofrecen 3 cartas al azar; cada carta se puede subir hasta Nv 3.
// Todo se reinicia al salir de la run. Módulo de puro estado (sin imports): player, projectiles,
// pigments y reactions lo consultan sin crear dependencias circulares.

export const CARDS = [
  { id: 'triple', name: 'Escupitajo Triple', icon: '🔱', c: '#FF6B81', desc: (l) => `Cada disparo sale en abanico de 3${l > 1 ? ` (+${(l - 1) * 15}% daño)` : ''}` },
  { id: 'dashBoom', name: 'Dash Explosivo', icon: '💥', c: '#FF9F43', desc: (l) => `Al terminar el Dash estallas: ${30 + 15 * (l - 1)} de daño en área` },
  { id: 'volatile', name: 'Cristales Volátiles', icon: '💎', c: '#29C5F6', desc: (l) => `Absorber un cristal lanza una onda de ${25 + 12 * (l - 1)} de daño` },
  { id: 'ring360', name: 'Arcoíris 360°', icon: '🌈', c: '#9B5DE5', desc: (l) => `El Rayo dispara anillos de ${10 + 2 * (l - 1)} gotas de color a tu alrededor` },
  { id: 'vampire', name: 'Vampiro de Reacciones', icon: '🦇', c: '#E0457B', desc: (l) => `Cada Reacción Cromática te cura ${5 * l} de vida` },
  { id: 'giant', name: 'Proyectiles Gigantes', icon: '🫧', c: '#57D9A3', desc: (l) => `Disparos ${40 * l}% más grandes y ${20 * l}% más fuertes` },
  { id: 'rapid', name: 'Recarga Veloz', icon: '⚡', c: '#FFD23F', desc: (l) => `Disparas ${Math.round((1 - rapidMul(l)) * 100)}% más rápido y el Dash recarga antes` },
  { id: 'stomach2', name: 'Estómago Doble', icon: '🍬', c: '#FFB3C7', desc: (l) => `Cada disparo de color gasta ${l > 1 ? 'mucho ' : ''}menos pigmento (×${costMul(l).toFixed(2)})` },
];
export const MAX_LV = 3;
const rapidMul = (l) => [1, 0.72, 0.6, 0.52][l];
const costMul = (l) => [1, 0.5, 0.38, 0.3][l];

// Niveles de cada bendición en la run actual (0 = no la tienes)
export const run = { triple: 0, dashBoom: 0, volatile: 0, ring360: 0, vampire: 0, giant: 0, rapid: 0, stomach2: 0, picks: 0 };

export function resetRun() { for (const k in run) run[k] = 0; }

// Multiplicadores que leen los sistemas de combate
export const perk = {
  shotCd: () => rapidMul(run.rapid),
  dashCd: () => (run.rapid ? 0.7 - 0.1 * (run.rapid - 1) : 1),
  shotCost: () => costMul(run.stomach2),
  shotSize: () => 1 + 0.4 * run.giant,
  shotDmg: () => (1 + 0.2 * run.giant) * (run.triple > 1 ? 1 + 0.15 * (run.triple - 1) : 1),
  dashBoomDmg: () => 30 + 15 * (run.dashBoom - 1),
  volatileDmg: () => 25 + 12 * (run.volatile - 1),
  ringN: () => 10 + 2 * (run.ring360 - 1),
  vampHeal: () => 5 * run.vampire,
};

// 3 cartas distintas al azar entre las que aún pueden subir de nivel
export function rollCards(n = 3) {
  const pool = CARDS.filter((c) => run[c.id] < MAX_LV);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return pool.slice(0, n);
}

export function grantCard(id) {
  if (!(id in run) || run[id] >= MAX_LV) return false;
  run[id]++;
  run.picks++;
  return true;
}

export const cardById = (id) => CARDS.find((c) => c.id === id);
