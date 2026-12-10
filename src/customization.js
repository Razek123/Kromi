// Vestidor: 6 colores de gelatina y 5 accesorios ilustrados (+ "Sin accesorio").
// Compra con Esencia, equipar, vista previa (el Santuario muestra lo que tocas antes de comprarlo)
// y los anclajes exactos de cada accesorio sobre el sprite de Kromi.
import { save, writeSave } from './storage.js';

// hue: tono destino del cuerpo (null = original). squeeze: cuánto se comprime la variación de tono
// del sprite alrededor del destino. sat/light: ajuste fino. cycle: Prisma Iridiscente rota el tono.
export const JELLY = [
  { id: 'mint', name: 'Menta Original', cost: 0, hue: null, swatch: '#57D9A3' },
  { id: 'coral', name: 'Fresa Coral', cost: 30, hue: 352, squeeze: 0.45, sat: 1.05, light: 1.0, swatch: '#FF6B81' },
  { id: 'glacial', name: 'Cian Glacial', cost: 30, hue: 196, squeeze: 0.5, sat: 1.05, light: 1.04, swatch: '#3CC8F4' },
  { id: 'solar', name: 'Oro Solar', cost: 50, hue: 44, squeeze: 0.35, sat: 1.15, light: 1.02, swatch: '#FFC93C' },
  { id: 'lavender', name: 'Lavanda Cósmica', cost: 70, hue: 272, squeeze: 0.45, sat: 0.95, light: 1.04, swatch: '#A98BFF' },
  { id: 'prism', name: 'Prisma Iridiscente', cost: 150, hue: 0, squeeze: 0.45, sat: 1.05, light: 1.02, cycle: true, swatch: 'conic-gradient(#FF6B81,#FFC93C,#57D9A3,#3CC8F4,#A98BFF,#FF6B81)' },
];

// Anclajes en fracciones de la caja del sprite de Kromi (ancho W, alto H, base abajo):
// cx = desplazamiento horizontal desde el centro (×W, + hacia donde mira), cy = centro desde arriba (×H),
// w = ancho del accesorio (×W), rot = inclinación (rad), bob = oscilación vertical (×H).
export const HATS = [
  { id: 'none', name: 'Sin accesorio', cost: 0 },
  { id: 'beret', name: 'Boina de Pintor', cost: 40, sprite: 'hatBeret', cx: 0.1, cy: 0.14, w: 0.6, rot: 0.14 },
  { id: 'shades', name: 'Lentes Arcoíris', cost: 60, sprite: 'hatShades', cx: 0.075, cy: 0.53, w: 0.7, rot: 0 },
  { id: 'wizard', name: 'Sombrero de Mago', cost: 90, sprite: 'hatWizard', cx: 0.1, cy: -0.02, w: 0.7, rot: 0.1 },
  { id: 'halo', name: 'Halo Prisma', cost: 0, abyss: true, lockBtn: 'LLEGA A LA OLEADA 10', lockMsg: ['HALO PRISMA', 'Se gana al llegar a la Oleada 10 del Abismo Infinito'], sprite: 'hatHalo', cx: 0.08, cy: -0.1, w: 0.62, rot: -0.06, bob: 0.035 },
  { id: 'crown', name: 'Corona del Tintero', cost: 0, boss: true, lockBtn: 'VENCE AL JEFE', lockMsg: ['CORONA DEL TINTERO', 'Se gana al vencer al Tintero Mayor'], sprite: 'hatCrown', cx: 0.1, cy: 0.07, w: 0.52, rot: 0.08 },
];

export const jellyById = (id) => JELLY.find((j) => j.id === id) || JELLY[0];
export const hatById = (id) => HATS.find((h) => h.id === id) || HATS[0];

// Vista previa del Vestidor (null = lo equipado)
const preview = { color: null, hat: null };
export function setPreview(kind, id) { preview[kind] = id; }
export function clearPreview() { preview.color = null; preview.hat = null; }
export const shownColor = () => preview.color || save.cos.color;
export const shownHat = () => preview.hat || save.cos.hat;

export const owned = (kind, id) => (kind === 'color' ? save.cos.colors : save.cos.hats).includes(id);
export const equipped = (kind, id) => (kind === 'color' ? save.cos.color : save.cos.hat) === id;
// La Corona no se compra: se gana al vencer al Jefe. El Halo Prisma: llegando a la Oleada 10 del Abismo
// (quien ya lo había comprado antes de v2.2 lo conserva).
export const locked = (kind, id) => kind === 'hat' && !owned(kind, id) && ((hatById(id).boss && !save.boss) || !!hatById(id).abyss);
export const price = (kind, id) => (kind === 'color' ? jellyById(id) : hatById(id)).cost;

export function equip(kind, id) {
  if (!owned(kind, id)) return false;
  if (kind === 'color') save.cos.color = id; else save.cos.hat = id;
  writeSave();
  return true;
}

// Compra (y equipa). Devuelve 'ok' | 'poor' | 'locked' | 'owned'.
export function buy(kind, id, player) {
  if (owned(kind, id)) return 'owned';
  if (locked(kind, id)) return 'locked';
  const cost = price(kind, id);
  if (player.essence < cost) return 'poor';
  player.essence -= cost; save.essence = player.essence;
  (kind === 'color' ? save.cos.colors : save.cos.hats).push(id);
  equip(kind, id);
  return 'ok';
}

// Al vencer al Jefe la Corona queda en el armario
export function grantBossCrown() {
  if (!save.cos.hats.includes('crown')) { save.cos.hats.push('crown'); writeSave(); }
}

// Abismo Infinito, Oleada 10: el Halo Prisma aparece en el Vestidor. Devuelve true si es nuevo.
export function grantAbyssHalo() {
  if (save.cos.hats.includes('halo')) return false;
  save.cos.hats.push('halo'); writeSave();
  return true;
}
