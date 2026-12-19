// Vestidor v1.0 · Opción A (cero tintes): 15 ASPECTOS (sprites integrales dibujados a mano) y 6 ESTELAS DE LUZ
// que se combinan libremente. Compra con Esencia (Épicos), Logro, Pase de Temporada, Gemas Prisma (Míticos),
// Paquete de Bienvenida o recompensa de Lord Monocromo; equipar, vista previa en el pedestal del Santuario,
// avisos de Logro y la ventaja pasiva del aspecto equipado.
// El sistema antiguo de gelatinas teñidas se retiró: save.cos.colors/color se conservan intactos en el guardado
// (compatibilidad), pero ya no se leen.
import { save, writeSave, markDirty } from './storage.js';
import { COSTUMES, PERK, TRAILS } from './data/costumes.js';
import { ANOMALIA, BOSS_DROPS } from './data/bossDrops.js';

export const costumeById = (id) => COSTUMES.find((c) => c.id === id) || COSTUMES[0];
export const trailById = (id) => TRAILS.find((t) => t.id === id) || null;
export const isMythic = (id) => !!costumeById(id).mythic && id !== 'none';

// Vista previa del Vestidor (null = lo equipado)
const preview = { set: null, trail: null };
export function setPreview(kind, id) { preview[kind] = id; }
export function clearPreview() { preview.set = null; preview.trail = null; }
export const shownCostume = () => preview.set || save.cos.set;
export const shownTrail = () => preview.trail ?? save.cos.trail;

// ---------- Logros que regalan disfraces ----------
// Progreso actual de la meta de un set (0..n)
export function goalProgress(C) {
  const g = C.goal;
  if (!g) return 0;
  const v = g.key === 'reacts' ? save.reacts : g.key === 'boss' ? +save.boss : g.key === 'reina' ? +save.reina : save.abyssBest;
  return Math.min(g.n, v);
}
const achieved = (C) => !!C.goal && goalProgress(C) >= C.goal.n;

// kind: 'set' (aspecto) | 'trail' (Estela de Luz)
export function owned(kind, id) {
  if (kind === 'trail') return save.cos.trails.includes(id);
  const C = costumeById(id);
  return id === 'none' || save.cos.sets.includes(id) || achieved(C) || (C.reward === 'monocromo' && save.monocromo)
    || (!!C.founder && (save.unlockedSkins || []).includes(id));
}
export const equipped = (kind, id) => (kind === 'trail' ? save.cos.trail : save.cos.set) === id;
const itemOf = (kind, id) => (kind === 'trail' ? trailById(id) : costumeById(id));
// Bloqueado = no se compra con Esencia aquí: Logro, Temporada, recompensa o paquete (lo de Gemas se compra aquí)
export function locked(kind, id) {
  if (owned(kind, id)) return false;
  const it = itemOf(kind, id);
  if (!it) return true;
  if (kind === 'trail') return true;   // las Estelas se ganan en el Pase o en el Paquete de Bienvenida
  return !it.gems && (!!it.season || !!it.reward || !!it.pack || !!it.goal || !!it.founder);
}
export const seasonLock = (kind, id) => (!owned(kind, id) ? itemOf(kind, id)?.season || null : null);
// Texto del requisito de algo bloqueado
export function lockHint(kind, id) {
  const it = itemOf(kind, id);
  if (!it) return '';
  if (it.drop) { const D = BOSS_DROPS.find((x) => x.boss === it.drop); return D ? `Drop de jefe · ${D.goal} ${D.many} (${D.bossName})` : ''; }
  if (it.founder === 'link') return 'Fundador · vincula tu correo en la Bóveda';
  if (it.founder === 'monocromo') return 'Fundador · vence a Lord Monocromo en la Beta';
  if (it.pack === 'welcome' && !it.season) return 'Paquete de Bienvenida · Tienda Prisma';
  if (it.reward === 'monocromo') return 'Vence a Lord Monocromo (Mundo 3)' + (it.gems ? ` o ${it.gems} Gemas` : '');
  if (it.season) return `Pase de Temporada · Nivel ${it.season.lv}${it.season.lane === 'prem' ? ' Premium' : ''}`;
  return it.goal?.hint || '';
}
export const price = (kind, id) => (kind === 'trail' ? 0 : costumeById(id).cost);
export const gemPrice = (kind, id) => (kind === 'trail' ? 0 : costumeById(id).gems || 0);

export function equip(kind, id) {
  if (id === ANOMALIA.id) return false;   // Kromi Anomalía (v1.0): nunca se equipa en la Beta
  if (!owned(kind, id)) return false;
  if (kind === 'trail') save.cos.trail = save.cos.trail === id ? '' : id;   // tocar la equipada la quita
  else save.cos.set = id;
  writeSave();
  return true;
}

// Compra con Esencia (Épicos) y equipa. Devuelve 'ok' | 'poor' | 'locked' | 'owned'.
export function buy(kind, id, player) {
  if (owned(kind, id)) return 'owned';
  if (locked(kind, id) || kind !== 'set') return 'locked';
  const cost = price(kind, id);
  if (!cost) return 'locked';
  if (player.essence < cost) return 'poor';
  player.essence -= cost; save.essence = player.essence;
  save.cos.sets.push(id);
  equip(kind, id);
  return 'ok';
}
// Compra con Gemas Prisma (Formas Míticas). Devuelve 'ok' | 'poor' | 'locked' | 'owned'.
export function buyWithGems(id) {
  if (owned('set', id)) return 'owned';
  const g = gemPrice('set', id);
  if (!g) return 'locked';
  if (save.gems < g) return 'poor';
  save.gems -= g;
  grantAspect(id);
  save.cos.fresh = save.cos.fresh.filter((f) => f !== id);   // comprado a la vista: sin punto rojo
  equip('set', id);
  return 'ok';
}

// Entregas (Pase, Tienda, recompensas): quedan en el Vestidor con su punto rojo, sin equiparlas a la fuerza
export function grantAspect(id) {
  if (id === ANOMALIA.id) return false;   // Kromi Anomalía (v1.0): nunca se entrega en la Beta
  if (save.cos.sets.includes(id)) return false;
  save.cos.sets.push(id);
  if (!save.cos.fresh.includes(id)) save.cos.fresh.push(id);
  writeSave();
  return true;
}
export function grantTrail(id, autoEquip = false) {
  if (!trailById(id) || save.cos.trails.includes(id)) return false;
  save.cos.trails.push(id);
  if (!save.cos.freshTrails.includes(id)) save.cos.freshTrails.push(id);
  if (autoEquip && !save.cos.trail) save.cos.trail = id;
  writeSave();
  return true;
}

// Revisa los Logros: la primera vez que se cumple uno avisa (onUnlock) y enciende el punto rojo del
// Vestidor (save.cos.fresh, se apaga al abrir el Vestidor). Barato: llamar tras cada Reacción/victoria.
let onUnlock = null;
export function setCostumeUnlockHook(fn) { onUnlock = fn; }
export function checkCostumeGoals() {
  let any = false;
  for (const C of COSTUMES) {
    if (!C.goal || save.cos.annc.includes(C.id) || !achieved(C)) continue;
    save.cos.annc.push(C.id);
    if (!save.cos.sets.includes(C.id)) save.cos.sets.push(C.id);
    if (!save.cos.fresh.includes(C.id)) save.cos.fresh.push(C.id);
    any = true;
    onUnlock?.(C);
  }
  if (any) writeSave();
  return any;
}
export const freshCostumes = () => save.cos.fresh.length > 0 || save.cos.freshTrails.length > 0;
export function seeCostumes() { if (save.cos.fresh.length || save.cos.freshTrails.length) { save.cos.fresh = []; save.cos.freshTrails = []; writeSave(); } }

// Contador de por vida de Reacciones detonadas (meta del Mago Prisma)
export function countReaction() {
  save.reacts++;
  markDirty();
  if (save.reacts >= 25 && !save.cos.annc.includes('wizard')) checkCostumeGoals();
}

// ---------- Ventaja pasiva del set equipado ----------
const on = (k) => costumeById(save.cos.set).perk === k;
// Rey de Cromalia: Esencia de cofres y barriles ×1,15 (entero; exact = redondeo, si no aleatorio
// con el valor esperado justo, para drops pequeños como el barril de 5)
export function chestEss(v, exact = false) {
  const x = v * cosPerk.essMul();
  return exact ? Math.round(x) : Math.floor(x) + (Math.random() < x - Math.floor(x) ? 1 : 0);
}
export const cosPerk = {
  paintMul: () => (on('paint') ? 1 + PERK.paint : 1),
  // Cyber Arcade +8 % · Astro Prisma +12 % (con chispas estelares en la estela del disparo)
  shotMul: () => (on('shot') ? 1 + PERK.shot : on('astro') ? 1 + PERK.astro : 1),
  starTrail: () => on('astro'),
  // Campeón Arkaden: +10 % daño de las Reacciones y +10 % de toda la Esencia recogida
  reactDmg: () => (on('arkaden') ? 1 + PERK.arkReact : 1),
  essAll: () => (on('arkaden') ? 1 + PERK.arkEss : 1),
  reactRad: () => (on('react') ? 1 + PERK.react : 1),
  essMul: () => (on('ess') ? 1 + PERK.ess : 1),
  hpBonus: () => (on('hp') ? PERK.hp : 0),
  dashRate: () => (on('dash') ? 1 + PERK.dash : 1),
};
