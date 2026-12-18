// Botín de Jefes (Kromi v1.0): cada jefe suelta su material al caer y, al reunir la meta, se RECLAMA su
// recompensa en el Vestidor (sección «TROFEOS DE JEFE», con barra «2 / 5 Sellos del Lienzo»).
//   Tintero Mayor (1-3)  → Gotas de Tinta Pura     ★ = 1 · ★★ = 2 · ★★★ = 3   meta 8  → Título + Gemas
//   Reina de Cristal (2-3) → Fragmentos de Prisma  ★ = 1 · ★★ = 2 · ★★★ = 3   meta 10 → Título + Gemas
//   Lord Monocromo (3-3) → Esquirlas de Obsidiana  ★ = 1 · ★★ = 2 · ★★★ = 3   meta 12 → Título + Gemas
//   Lienzo Cero          → Sellos del Lienzo  2 por Asalto de Jefes ganado · 1 por el jefe de la oleada 20 del
//                          Abismo · meta 5 → Aspecto secreto Kromi Lienzo Cero (no se vende)
// Se guarda en save.bossDrops (y en la nube con progressSync: campo «bossDrops» de player_progress).
import { save, writeSave } from './storage.js';
import { showToast } from './hud.js';
import { grantAspect } from './customization.js';

export const DROPS = {
  tintero: { key: 'ink', name: 'Gotas de Tinta Pura', one: 'Gota de Tinta Pura', goal: 8, c: '#9B5DE5', icon: 'drop',
    reward: { title: 'domador', gems: 60, txt: 'Título «Domador de Tinta» + 60 Gemas' } },
  reina: { key: 'prism', name: 'Fragmentos de Prisma', one: 'Fragmento de Prisma', goal: 10, c: '#7FDBFF', icon: 'gem',
    reward: { title: 'cristalero', gems: 80, txt: 'Título «Cristalero Real» + 80 Gemas' } },
  lord_monocromo: { key: 'obsidian', name: 'Esquirlas de Obsidiana', one: 'Esquirla de Obsidiana', goal: 12, c: '#FFB82E', icon: 'flame',
    reward: { title: 'rompeobsidiana', gems: 100, txt: 'Título «Rompe-Obsidiana» + 100 Gemas' } },
  lienzo_cero: { key: 'seals', name: 'Sellos del Lienzo', one: 'Sello del Lienzo', goal: 5, c: '#E9E4FF', icon: 'medal',
    reward: { aspect: 'skin_lienzo_cero', txt: 'Aspecto secreto Kromi Lienzo Cero' } },
};
export const DROP_KEYS = ['ink', 'prism', 'obsidian', 'seals'];
export const TITLE_NAMES = { arquitecto: 'Arquitecto del Color', domador: 'Domador de Tinta', cristalero: 'Cristalero Real', rompeobsidiana: 'Rompe-Obsidiana', retador: 'Retador', fundador: 'Fundador' };
export const dropByKey = (k) => Object.values(DROPS).find((d) => d.key === k);
export const dropCount = (k) => save.bossDrops?.[k] || 0;
export const dropClaimed = (k) => !!save.bossDrops?.claimed?.includes(k);
export const dropReady = (k) => !dropClaimed(k) && dropCount(k) >= dropByKey(k).goal;
export const anyDropReady = () => DROP_KEYS.some(dropReady);

// Cantidad por estrellas de Maestría (★–★★★; ★★★★ Pesadilla cuenta como ★★★)
export const dropsByStars = (stars) => Math.max(1, Math.min(3, stars | 0));

// Suma n del material del jefe type y avisa (limpio: un solo toast al cerrar la pelea). Devuelve lo sumado.
export function awardDrop(type, n) {
  const D = DROPS[type];
  if (!D || !(n > 0)) return 0;
  const b = save.bossDrops;
  b[D.key] = Math.min(999, (b[D.key] || 0) + n);
  writeSave();
  const have = b[D.key], done = dropClaimed(D.key);
  showToast('@trophy BOTÍN DE JEFE', `+${n} ${n === 1 ? D.one : D.name} · ${done ? have : `${Math.min(have, D.goal)} / ${D.goal}`}${!done && have >= D.goal ? ' · ¡RECLÁMALO EN EL VESTIDOR!' : ''}`, 3.2);
  return n;
}

// RECLAMAR en el Vestidor. Devuelve el texto de la recompensa o '' si aún no se puede.
export function claimDrop(k) {
  if (!dropReady(k)) return '';
  const D = dropByKey(k), R = D.reward;
  save.bossDrops.claimed.push(k);
  if (R.gems) save.gems += R.gems;
  if (R.title && !save.titles.includes(R.title)) save.titles.push(R.title);
  if (R.aspect) grantAspect(R.aspect);
  writeSave();
  return R.txt;
}
