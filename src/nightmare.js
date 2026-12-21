// v1.0 · Modo Pesadilla real (Maestría ★★★★). Se desbloquea al superar 3-3 en ★★★ (o desde el panel DEV).
// Reglas: sin reintento gratis al caer · curación entre salas al 15 % · jefes en ritmo Furioso/Abisal desde el
//   inicio (MASTERY_SCALE nivel 4) · Maldición del Tiempo: si la sala se alarga, los enemigos entran en frenesí.
// Afijos cromáticos visibles (también en jefes Nv3 Abisales y oleadas 41+ del Abismo):
//   · BLINDADO: el daño directo baja al 35 % hasta que una Reacción de Alquimia lo detona (rompe la coraza).
//   · FRENÉTICO: +30 % de velocidad y ataques más seguidos.
//   · VOLÁTIL: al morir deja una carga que estalla a los 0,9 s.
// Recompensas: ×2 Esencia (MASTERY_LV[4].reward) y Ecos, +1 drop de jefe garantizado, título
//   «Sobreviviente de Pesadilla» e insignia/corona carmesí (Perfil y Ranking).
// Rendimiento: las cargas Volátiles viven en un arreglo fijo (pooling).
import { save, writeSave } from './storage.js';
import { stars } from './mastery.js';
import { hurtPlayer } from './player.js';
import { burst, haptic, sparkles } from './fx.js';
import { addShake } from './camera.js';
import { OUT } from './render/toon.js';
import { TAU, rand } from './utils/math.js';
import { sfxSlam, sfxShieldBreak } from './audio.js';

export const NM = { heal: 0.15, curseWarn: 50, curseT: 65, affixChance: 0.45, bombT: 0.9, bombR: 105, bombDmg: 18, echoes: 30 };
export const AFFIXES = {
  armored: { name: 'BLINDADO', c: '#8FA3C0' },
  frenzy: { name: 'FRENÉTICO', c: '#FF3B5C' },
  volatile: { name: 'VOLÁTIL', c: '#FFB82E' },
};
const AFFIX_IDS = Object.keys(AFFIXES);
export const CRIMSON = '#C0233F';

// ¿Desbloqueado? 3-3 superada en ★★★ (Lord Monocromo con ★★★ en la Fortaleza) o el panel DEV
export const nightmareUnlocked = () => save.nightmare?.open === true || (!!save.monocromo && stars('fortaleza') >= 3);

// Estado de la sala en curso (lo fija dungeon.js)
export const nm = { on: false, curse: false, warned: false };
export function setNightmare(on) { nm.on = !!on; nm.curse = false; nm.warned = false; clearBombs(); }

// ---------- Afijos ----------
export function giveAffix(e, id = AFFIX_IDS[(Math.random() * AFFIX_IDS.length) | 0]) {
  if (!e || e.affix) return;
  e.affix = id; e.affixBroken = false;
  if (id === 'frenzy') { e.spdK = 1.3; e.atkK = 0.77; }
}
// Daño directo contra BLINDADO: la primera Reacción rompe la coraza
export function affixDamage(t, amt, o) {
  if (t.affix !== 'armored' || t.affixBroken) return amt;
  if (o.reaction) {
    t.affixBroken = true;
    burst(t.x, t.y - t.r, AFFIXES.armored.c, 14, 300, { size: 4.5, life: 0.5 });
    burst(t.x, t.y - t.r, '#ffffff', 1, 0, { kind: 2, size: t.r * 2.4, life: 0.3 });
    sfxShieldBreak();
    return amt * 1.25;
  }
  return amt * 0.35;
}
// Maldición del Tiempo: todos los enemigos vivos entran en frenesí
export function curseAll(list) {
  for (const e of list) if (e.alive && !e.T.prop) { e.spdK = Math.max(e.spdK || 1, 1.3); e.atkK = Math.min(e.atkK || 1, 0.77); e.cursed = true; }
}

// ---------- Volátil: cargas retardadas ----------
const bombs = Array.from({ length: 12 }, () => ({ on: false, x: 0, y: 0, t: 0 }));
export function clearBombs() { for (const b of bombs) b.on = false; }
export function affixDeath(t) {
  if (t.affix !== 'volatile') return;
  let b = bombs.find((x) => !x.on);
  if (!b) b = bombs[0];
  b.on = true; b.x = t.x; b.y = t.y + t.r * 0.5; b.t = NM.bombT;
}
export function updateNightmareFx(dt, pl) {
  for (const b of bombs) {
    if (!b.on) continue;
    b.t -= dt;
    if (b.t > 0) continue;
    b.on = false;
    burst(b.x, b.y, AFFIXES.volatile.c, 18, 380, { size: 5.5, life: 0.55, up: 120 });
    burst(b.x, b.y, '#ffffff', 1, 0, { kind: 2, size: NM.bombR * 2, life: 0.35 });
    addShake(0.4); haptic(20); sfxSlam();
    const dx = pl.x - b.x, dy = pl.y - b.y, d = Math.hypot(dx, dy) || 1;
    if (!pl.dead && d < NM.bombR + (pl.r || 26) * 0.6) hurtPlayer(NM.bombDmg, dx / d, dy / d, 2);
  }
}
export function drawNightmareGround(ctx, time) {
  for (const b of bombs) {
    if (!b.on) continue;
    const k = 1 - b.t / NM.bombT;
    ctx.save();
    ctx.translate(b.x, b.y); ctx.scale(1, 0.5);
    ctx.globalAlpha = 0.25 + 0.35 * k;
    ctx.fillStyle = AFFIXES.volatile.c;
    ctx.beginPath(); ctx.arc(0, 0, NM.bombR * k, 0, TAU); ctx.fill();
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = Math.sin(time * 30) > 0 ? '#FFFFFF' : AFFIXES.volatile.c; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, NM.bombR, 0, TAU); ctx.stroke();
    ctx.restore();
  }
}
// Marca del afijo sobre el enemigo: anillo de color en el piso + pastilla con el nombre
export function drawAffix(ctx, e, topY, time) {
  if (!e.affix || !e.alive) return;
  const A = AFFIXES[e.affix], broken = e.affix === 'armored' && e.affixBroken;
  ctx.save();
  ctx.globalAlpha = broken ? 0.35 : 0.75 + 0.2 * Math.sin(time * 6 + e.phase);
  ctx.strokeStyle = A.c; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(e.x, e.y + e.r * e.T.base, e.r * 1.35, e.r * 0.42, 0, 0, TAU); ctx.stroke();
  ctx.globalAlpha = broken ? 0.5 : 1;
  ctx.font = '900 13px system-ui, sans-serif';
  const w = ctx.measureText(A.name).width + 14, x = e.x - w / 2, y = topY - 34;
  ctx.fillStyle = OUT; ctx.beginPath(); ctx.roundRect(x - 2, y - 2, w + 4, 22, 8); ctx.fill();
  ctx.fillStyle = A.c; ctx.beginPath(); ctx.roundRect(x, y, w, 18, 7); ctx.fill();
  ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(A.name, e.x, y + 9.5);
  ctx.restore();
}

// ---------- Recompensas ----------
// Etapa/jefe superado en Pesadilla: título, insignia carmesí y contador. Devuelve true si es la primera vez.
export function nightmareClear() {
  const N = save.nightmare;
  N.clears++;
  const first = !N.survivor;
  N.survivor = true; N.crown = true;
  if (!save.titles.includes('sobreviviente')) save.titles.push('sobreviviente');
  writeSave();
  return first;
}
// Pequeña lluvia carmesí al ganar en Pesadilla
export function crimsonBurst(x, y) {
  for (let i = 0; i < 3; i++) burst(x, y, i % 2 ? '#FFFFFF' : CRIMSON, 12, 300 + i * 80, { size: 6, life: 0.9, up: 100 });
  sparkles(x, y, 10, 300);
}
export const randAffixChance = () => rand(0, 1) < NM.affixChance;
