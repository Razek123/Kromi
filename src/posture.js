// Barra de Postura / Escudo de los 3 Jefes (Campaña v1.0 · Parte 3).
//  - Cada jefe tiene una Postura (dorada-cristalina, barra delgada bajo su vida en el HUD).
//  - Disparos simples: casi nada · Reacciones de Alquimia (más con Nv. 2–3), Parry devuelto (orbe dorado)
//    y el estallido del Escudo Prismático: grandes bloques.
//  - Al vaciarse: impacto metálico, ATURDIDO 3 s con estrellas girando, +45 % de daño crítico
//    (ventana perfecta para el Rayo) y luego recupera la Postura con un pulso defensivo.
//  - Sin golpes de postura un rato, se regenera despacio.
// Pools fijos (orbes devueltos) y nada se crea por frame.
import { diff } from './difficulty.js';
import { RAINBOW, OUTLINE_W } from './config.js';
import { TAU } from './utils/math.js';
import { enemies, damageEnemy } from './enemies.js';
import { burst, sparkles, haptic, hitStop } from './fx.js';
import { addShake } from './camera.js';
import { showBanner } from './hud.js';
import { shoutText } from './reactions.js';
import { OUT } from './render/toon.js';
import { sfxShieldBreak, sfxSlam, sfxShieldTink } from './audio.js';
import { queenParried, shatterMirrors } from './queen.js';
import { cutVacuum } from './boss.js';

const GOLD = '#FFB82E', GOLD_L = '#FFE08A';
// Postura máxima por jefe (Tintero +35 % tras las pruebas de beta: ya no cae en 2–3 rupturas rápidas)
export const PST_MAX = { tintero: 135, reina: 120, lord_monocromo: 140 };   // Lienzo Cero no usa Postura: Coraza de Pigmento propia
// Anti-abuso por jefe (tope de daño aturdido y crecimiento de la Postura tras cada ruptura): valores por defecto en PST
const STUN_CAP = {}, GROW = {};
const LONG_STATES = new Set(['intro', 'roar', 'collapse', 'phase', 'transition', 'slamAir']);
export const PST = {
  stun: 3, crit: 1.45, idle: 2.6, regen: 4,
  shot: 1, other: 1.8, beamK: 0.03,
  react: [0, 8.4, 15.4, 21],        // por nivel de Maestría de la Reacción (Nv. 1 · 2 · 3) · −30 % (antes 12 · 22 · 30)
  reactR: 320,                      // la Reacción debe detonar cerca del jefe
  parryGold: 0.25, parryInk: 0.1,   // fracción de la Postura máx. al devolver un orbe
  shield: 22,                       // estallido del Escudo Prismático
  grow: 0.25, growMax: 1.75,        // resistencia progresiva: cada ruptura superada sube la Postura máx. +25 % (tope ×1,75)
  stunHpCap: 0.28,                  // STUN_HP_CAP: daño máximo por ventana de aturdimiento (fracción de la vida máx.)
};

export function initPosture(e) {
  e.pstBase = Math.round((PST_MAX[e.type] || 0) * diff.pst);   // Maestría ★★★+: Postura más dura
  e.pstMax = e.pstBase; e.pstBreaks = 0; e.pstunDmg = 0;
  e.pst = e.pstMax; e.pstun = 0; e.pstIdle = 9; e.pstFlash = 0;
}

// Resta Postura (amt en puntos). Ignora a jefes ya aturdidos o en su entrada.
export function postureHit(e, amt) {
  if (!e?.alive || !e.pstMax || e.pstun > 0 || e.bs === 'intro' || amt <= 0) return;
  e.pst = Math.max(0, e.pst - amt);
  e.pstIdle = 0; e.pstFlash = 1;
  if (e.pst <= 0) breakPosture(e);
}

// Quiebre: aturdido t s (Lord: pose «stunned» del atlas). Cancela cualquier ataque en curso.
export function breakPosture(e, t = PST.stun, label = '¡POSTURA ROTA!') {
  if (!e?.alive || !e.pstMax) return;
  e.pst = 0; e.pstun = t; e.pstIdle = 0; e.pstunDmg = 0;
  e.invul = false; e.z = 0; e.zv = 0; e.vx *= 0.2; e.vy *= 0.2;
  e.jumps = 0; e.spiralLeft = 0; e.shots = 0; e.spearsLeft = 0; e.ringsLeft = 0; e.dashN = 0; e.lean = 0; e.dazed = true;
  e.bs = 'stunned'; e.bt = t; e.tellDur = t;
  if (e.type === 'lord_monocromo') e.stun = t;
  shoutText(e.x, e.y - e.r * 2.6, label, '#FFFFFF', GOLD);
  showBanner('¡ATURDIDO!', '+45 % de daño · ¡suelta el Rayo Arcoíris!', 1.4);
  burst(e.x, e.y - e.r, GOLD, 22, 380, { size: 6, life: 0.6 });
  burst(e.x, e.y - e.r, '#ffffff', 10, 300, { kind: 1, size: 9, life: 0.5 });
  burst(e.x, e.y - e.r * 0.6, '#ffffff', 1, 0, { kind: 2, size: e.r * 4, life: 0.4 });
  sfxShieldBreak(); sfxSlam();
  hitStop(0.055); addShake(0.75); haptic([40, 30, 80]);   // micro-pausa de impacto: 55 ms
}

// enemies.js → damageEnemy (antes de restar vida): Postura por golpe y crítico mientras está aturdido
export function postureDamage(t, amt, o) {
  if (!t.pstMax) return amt;
  if (t.pstun > 0) {
    // Crítico mientras está aturdido, con tope de daño por ventana: al llegar al 28 % de su vida máxima
    // el jefe se recupera en el siguiente cuadro (pulso de retroceso suave) y retoma su patrón
    o.crit = true; o.numColor = GOLD_L;
    const cap = (t.max || 0) * (STUN_CAP[t.type] ?? PST.stunHpCap), left = Math.max(0, cap - t.pstunDmg);
    const dmg = Math.min(amt * PST.crit, left);
    t.pstunDmg += dmg;
    if (t.pstunDmg >= cap - 0.01) t.pstun = Math.min(t.pstun, 1e-4);
    return dmg;
  }
  if (!o.reaction && !o.noPst) postureHit(t, o.beam ? amt * PST.beamK : o.elem ? PST.shot : PST.other);
  return amt;
}

// Reacción detonada en (x, y) con nivel de Maestría lvl: bloque grande de Postura a los jefes cercanos
export function postureReaction(x, y, lvl) {
  for (const e of enemies) {
    if (!e.alive || !e.pstMax) continue;
    if (lvl >= 2) {   // Examen del Mundo: Alquimia Nv. 2+ corta la Aspiradora del Tintero y rompe los Espejos de la Reina
      if (e.type === 'tintero') cutVacuum(e, x, y);
      if (e.type === 'reina') shatterMirrors(e, x, y);
    }
    if (Math.hypot(e.x - x, e.y - y) > PST.reactR + e.r) continue;
    postureHit(e, PST.react[lvl] || PST.react[1]);
  }
}

// enemies.js: mientras está aturdido la IA no corre (true = saltar su update)
export function postureTick(e, dt, pl) {
  if (!e.pstMax) return false;
  e.pstFlash = Math.max(0, e.pstFlash - dt * 3);
  if (e.pstun > 0) {
    e.pstun -= dt; e.bt = e.pstun;
    const k = 1 - Math.exp(-6 * dt);
    e.vx -= e.vx * k; e.vy -= e.vy * k;
    e.x += e.vx * dt; e.y += e.vy * dt;
    if (e.pstun <= 0) recover(e, pl);
    return true;
  }
  // Regeneración justa: se pausa en el aire, siendo invulnerable o en transiciones largas (no puedes golpearlo)
  if ((e.z || 0) > 0 || e.invul || LONG_STATES.has(e.bs)) return false;
  e.pstIdle += dt;
  if (e.pstIdle > PST.idle && e.pst < e.pstMax) e.pst = Math.min(e.pstMax, e.pst + PST.regen * dt);
  return false;
}

// Fin del aturdido: recupera la Postura con un pulso defensivo (empuja a Kromi si está pegado)
function recover(e, pl) {
  // Resistencia progresiva: 1.ª ruptura ×1,0 · 2.ª ×1,25 · 3.ª ×1,5 · tope ×1,75 de la Postura base
  e.pstBreaks = (e.pstBreaks || 0) + 1;
  const [gk, gm] = GROW[e.type] || [PST.grow, PST.growMax];
  e.pstMax = Math.round((e.pstBase || e.pstMax) * Math.min(gm, 1 + gk * e.pstBreaks));
  e.pstun = 0; e.pst = e.pstMax; e.stun = 0; e.dazed = false; e.pstunDmg = 0;
  e.bs = 'walk'; e.bt = 0;
  const dx = pl.x - e.x, dy = pl.y - e.y, d = Math.hypot(dx, dy) || 1;
  if (!pl.dead && d < 280) { pl.vx += (dx / d) * 460; pl.vy += (dy / d) * 460; }
  burst(e.x, e.y - e.r * 0.6, GOLD_L, 14, 300, { size: 4.5, life: 0.45 });
  burst(e.x, e.y - e.r * 0.6, '#ffffff', 1, 0, { kind: 2, size: 280, life: 0.35 });
  addShake(0.3);
  sfxShieldTink();
}

// HUD: fracción de Postura del jefe (null si no tiene)
export const postureFrac = (e) => (e?.alive && e.pstMax ? (e.pstun > 0 ? 0 : e.pst / e.pstMax) : null);

// ---------- Parry devuelto: el orbe vuela de vuelta al jefe ----------
const orbs = Array.from({ length: 4 }, () => ({ on: false, x: 0, y: 0, e: null, gold: false, t: 0, pst: 0, dmg: 0 }));
function bossNear(x, y) {
  let best = null, bd = 1e12;
  for (const e of enemies) {
    if (!e.alive || !(e.pstMax || e.lz)) continue;   // Lienzo Cero: sin Postura, pero el parry vuelve a él
    const d = (e.x - x) ** 2 + (e.y - y) ** 2;
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}
// kind: tipo de proyectil tragado (2 orbe dorada · 4 lanza dorada · otros = tinta común)
export function parryReturn(x, y, kind) {
  const e = bossNear(x, y);
  if (!e) return;
  let s = orbs.find((o) => !o.on) || orbs[0];
  Object.assign(s, { on: true, x, y, e, gold: kind === 2 || kind === 4, t: 0, pst: 0, dmg: 0 });
  shoutText(x, y - 40, s.gold ? '¡DEVUELTO!' : '¡REBOTE!', '#FFFFFF', GOLD);
}
// Escudo Prismático contra un Jefe fuera del radio del estallido: orbe prismático de rebote dirigido al Jefe
// que aplica la Postura del escudo (pst ya incluye la Onda de Ruptura de la Forja) y su daño.
export function shieldReturn(x, y, pst, dmg) {
  const e = bossNear(x, y);
  if (!e) return false;
  const s = orbs.find((o) => !o.on) || orbs[0];
  Object.assign(s, { on: true, x, y, e, gold: false, prism: true, t: 0, pst, dmg });
  shoutText(x, y - 40, '¡REBOTE PRISMA!', '#FFFFFF', '#5BB8E8');
  return true;
}

export function updatePosture(dt) {
  for (const o of orbs) {
    if (!o.on) continue;
    o.t += dt;
    const e = o.e;
    if (!e?.alive) { o.on = false; continue; }
    const tx = e.x, ty = e.y - e.r * 0.8 - (e.z || 0), dx = tx - o.x, dy = ty - o.y, d = Math.hypot(dx, dy) || 1;
    const sp = 950 * dt;
    if (d <= sp + e.r * 0.4) {
      o.on = false;
      postureHit(e, o.pst || e.pstMax * (o.gold ? PST.parryGold : PST.parryInk));
      damageEnemy(e, o.dmg || (o.gold ? 40 : 15), dx / d, dy / d, { color: o.prism ? '#BDEFFF' : GOLD, numColor: o.prism ? '#E6F8FF' : GOLD_L, noPst: true, parry: o.gold });
      o.prism = false;
      if (e.type === 'reina') queenParried(e);
      burst(tx, ty, GOLD, o.gold ? 18 : 8, 320, { size: 5, life: 0.5 });
      sparkles(tx, ty, 4, 240);
      addShake(o.gold ? 0.4 : 0.2); haptic(o.gold ? [20, 20, 40] : 12);
      continue;
    }
    o.x += (dx / d) * sp; o.y += (dy / d) * sp;
    if (Math.random() < 0.6) burst(o.x, o.y, o.prism ? RAINBOW[(Math.random() * RAINBOW.length) | 0] : Math.random() < 0.5 ? GOLD : GOLD_L, 1, 60, { size: 4, life: 0.25 });
  }
}
export function clearPosture() { for (const o of orbs) o.on = false; }

// Sobre las entidades: estrellas girando sobre los jefes aturdidos y orbes devueltos
export function drawPosture(ctx, time) {
  for (const e of enemies) {
    if (!e.alive || !(e.pstun > 0)) continue;
    const cx = e.x, cy = e.y - e.r * (e.type === 'tintero' ? 2.9 : 3.3) - (e.z || 0), R = e.r * 0.9;
    for (let i = 0; i < 5; i++) {
      const a = time * 4 + (i * TAU) / 5, x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R * 0.32;
      star(ctx, x, y, 9 + 2 * Math.sin(time * 9 + i), i % 2 ? GOLD : RAINBOW[i % RAINBOW.length], time * 3 + i);
    }
  }
  for (const o of orbs) {
    if (!o.on) continue;
    const r = o.gold ? 13 : 9;
    ctx.beginPath(); ctx.arc(o.x, o.y, r, 0, TAU);
    ctx.fillStyle = o.prism ? '#BDEFFF' : o.gold ? GOLD : '#C9A8FF'; ctx.fill();
    ctx.lineWidth = OUTLINE_W * 0.8; ctx.strokeStyle = OUT; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(o.x - r * 0.3, o.y - r * 0.35, r * 0.3, 0, TAU); ctx.fill();
  }
}
function star(ctx, x, y, r, c, rot) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5, q = i % 2 ? r * 0.45 : r; ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
  ctx.closePath();
  ctx.fillStyle = c; ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = OUT; ctx.stroke();
  ctx.restore();
}
