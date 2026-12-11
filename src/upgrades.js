// Mejoras permanentes (GDD §8): costos, textos y aplicación a las estadísticas reales de Kromi.
import { cosPerk } from './customization.js';
import { TUNING, PIGMENT_KEYS } from './config.js';
import { save, writeSave, UPGRADE_IDS } from './storage.js';

export const MAX_LEVEL = 5;

export const UPGRADES = {
  stomach: { name: 'Estómago Prisma', color: '#FF4D6D', costs: [25, 50, 90, 150, 230],
    fx: (l) => `Capacidad de pigmento +${l * 20}%` },
  magnet: { name: 'Imán Cromático', color: '#29C5F6', costs: [20, 45, 80, 130, 200],
    fx: (l) => `Radio de absorción +${l * 25}%` },
  rainbow: { name: 'Chorro Arcoíris', color: '#FFD23F', costs: [35, 70, 120, 190, 280],
    fx: (l) => `Rayo +${(l * 0.6).toFixed(1)} s · daño +${l * 15}%` },
  heart: { name: 'Corazón Gelatina', color: '#FF7AA8', costs: [25, 55, 95, 150, 220],
    fx: (l) => `Vida máxima ${TUNING.maxHp + l * 25} PV` },
  speed: { name: 'Rebote Veloz', color: '#57D9A3', costs: [30, 60, 100, 160, 240],
    fx: (l) => `Velocidad +${l * 8}%` },
};
export { UPGRADE_IDS };

export const level = (id) => save.upgrades[id];
export const nextCost = (id) => (save.upgrades[id] >= MAX_LEVEL ? null : UPGRADES[id].costs[save.upgrades[id]]);

// Vuelca los niveles guardados sobre el jugador (se llama al arrancar y tras cada compra).
export function applyUpgrades(p) {
  const u = save.upgrades;
  p.capMul = 1 + 0.2 * u.stomach;
  p.stomachMax = 100 * p.capMul;
  p.magnetMul = 1 + 0.25 * u.magnet;
  p.beamDur = TUNING.rainbowDur + 0.6 * u.rainbow;
  p.beamDpsMul = 1 + 0.15 * u.rainbow;
  p.speedMul = 1 + 0.08 * u.speed;
  const prevMax = p.maxHp;
  p.maxHp = TUNING.maxHp + 25 * u.heart + cosPerk.hpBonus();   // + Caballero Cristal
  if (p.maxHp > prevMax && !p.dead) p.hp += p.maxHp - prevMax;
  p.hp = Math.min(p.hp, p.maxHp);
  // El arcoíris se carga con el estómago lleno; si la capacidad sube, se recalcula
  if (p.rainbowReady && PIGMENT_KEYS.some((k) => p.stomach[k] < p.stomachMax)) p.rainbowReady = false;
}

// Compra: devuelve true si se aplicó. La Esencia vive en el jugador (fuente de verdad en juego).
export function buyUpgrade(id, p) {
  const cost = nextCost(id);
  if (cost === null || p.essence < cost) return false;
  p.essence -= cost;
  save.essence = p.essence;
  save.upgrades[id]++;
  applyUpgrades(p);
  if (id === 'heart' && !p.dead) p.hp = p.maxHp; // curación completa al mejorar
  writeSave();
  return true;
}
