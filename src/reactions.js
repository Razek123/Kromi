// Reacciones Cromáticas y Escudos de Color.
//  - Golpear con Rojo, Cian u Oro deja una marca elemental de 4 s (aura en el piso + icono sobre la cabeza).
//  - Un segundo color distinto detona la Reacción:
//      Cian + Oro  → ¡TORMENTA!  rayo que encadena daño hasta a 3 enemigos cercanos.
//      Cian + Rojo → ¡VAPOR!     explosión amplia (2× daño) con empuje fuerte.
//      Rojo + Oro  → ¡SOLAR!     charco dorado hirviendo 4 s que daña a quien lo pise.
//  - Mundo 2 (reactions-w2.js): Cristalización, Supernova, Ácido y Eclipse con Violeta y Esmeralda.
//  - Dos colores que no combinan: la marca nueva reemplaza a la vieja.
//  - El Rayo Arcoíris ni marca ni reacciona.
//  - Escudo de Color: −50% de daño de otros colores; su propio color (o una Reacción) lo revienta con crítico ×2.5.
// Pools fijos (charcos, rayos, textos): cero asignaciones durante el combate.
import { cosPerk } from './customization.js';
import { COLORS, OUTLINE_W, PIGMENT_KEYS } from './config.js';
import { pas } from './passives.js';
import { mods, countReaction, reactSpec, REACT_EVO } from './blessings.js';
import { TAU, rand, clamp } from './utils/math.js';
import { enemies, damageEnemy, setDamageHooks, enemyTop } from './enemies.js';
import { burst, sparkles, splash, haptic, hitStop } from './fx.js';
import { addShake } from './camera.js';
import { OUT } from './render/toon.js';
import { sfxReaction, sfxShieldBreak, sfxShieldTink, sfxDeny } from './audio.js';
import { reactionUnlocked, firstLockedWarn, dmgMul, radMul, ALCH_INFO, reactionOf } from './alchemy.js';
import { triggerW2, updateW2, clearW2, drawW2Ground, drawW2Overlay } from './reactions-w2.js';
import { updateAcid, clearAcid, drawAcidGround } from './acid.js';
import { w3Reaction } from './fortressFoes.js';
import { lordReaction } from './monocromo.js';
import { masteryDmg, masteryRad, masteryLevel, MASTERY_BONUS } from './alchemyMastery.js';
import { postureReaction } from './posture.js';
import { addRainbowCharge } from './player.js';
import { reactBoost } from './companions.js';

export const MARK_T = 4;
const ELEM_COLOR = { red: COLORS.red, cyan: COLORS.cyan, gold: COLORS.gold, violet: COLORS.violet, emerald: COLORS.emerald };
export const REACTIONS = {
  storm: { text: '¡TORMENTA!', color: '#7FE3FF', edge: COLORS.gold },
  steam: { text: '¡VAPOR!', color: '#FFB3C7', edge: COLORS.cyan },
  solar: { text: '¡SOLAR!', color: COLORS.gold, edge: COLORS.red },
  crystal: { text: '¡CRISTALIZACIÓN!', color: '#E6F8FF', edge: COLORS.violet },
  nova: { text: '¡SUPERNOVA!', color: '#FFB3E6', edge: COLORS.violet },
  acid: { text: '¡ÁCIDO!', color: '#D8FF8A', edge: COLORS.emerald },
  eclipse: { text: '¡ECLIPSE!', color: '#E9D9FF', edge: COLORS.emerald },
};

const STORM = { jumps: 3, range: 270, dmg: 30, slow: 1.4 };
const STEAM = { r: 140, dmg: 64, knock: 560 };
const SOLAR = { r: 74, life: 4, dps: 34, tick: 0.25 };
const SHIELD = { resist: 0.5, crit: 2.5, r: 110, splash: 22 };

let onReaction = null;     // main.js: misiones, Vampiro de Reacciones
let onShieldBreak = null;
let onLocked = null;       // main.js: aviso "🔒 Se desbloquea al…"
export function setReactionHooks(h) { onReaction = h.reaction || null; onShieldBreak = h.shield || null; onLocked = h.locked || null; }

// ---------- Pools fijos ----------
const pools = Array.from({ length: 6 }, () => ({ on: false, x: 0, y: 0, t: 0, tick: 0, seed: 0, R: SOLAR.r, dps: SOLAR.dps }));
const bolts = Array.from({ length: 10 }, () => ({ on: false, ax: 0, ay: 0, bx: 0, by: 0, t: 0, seed: 0 }));
const texts = Array.from({ length: 6 }, () => ({ on: false, x: 0, y: 0, t: 0, kind: 'storm', label: '', color: '', edge: '' }));
const T_LIFE = 1.1, B_LIFE = 0.28;

function slot(arr) {
  let oldest = arr[0];
  for (const s of arr) { if (!s.on) return s; if (s.t > oldest.t) oldest = s; }
  return oldest;           // se recicla el más viejo
}
function floatText(x, y, label, color, edge) {
  const s = slot(texts);
  Object.assign(s, { on: true, x, y, t: 0, label, color, edge });
}
// Para las Evoluciones: rayo eléctrico decorativo y charco de fuego solar (mismos pools fijos)
export function zapBolt(ax, ay, bx, by) { bolt(ax, ay, bx, by); }
export function solarFire(x, y, R = SOLAR.r * 0.8, dps = SOLAR.dps * 0.8, life = 0) {
  const p = slot(pools);
  Object.assign(p, { on: true, x, y, t: life, tick: 0, seed: rand(0, TAU), R, dps });
}
function bolt(ax, ay, bx, by) {
  const b = slot(bolts);
  Object.assign(b, { on: true, ax, ay, bx, by, t: 0, seed: Math.random() * 100 });
}

// ---------- Escudos ----------
// Los escudos usan los 3 colores equipados en la PALETA (siempre se pueden romper)
export function giveShield(e) { e.shield = PIGMENT_KEYS[(Math.random() * PIGMENT_KEYS.length) | 0]; e.shieldHit = 0; }

// pre: modifica el daño antes de aplicarlo (escudos). Devuelve el daño final.
function preDamage(t, amt, o) {
  if (!t.shield) return amt;
  if (o.reaction || (o.elem && o.elem === t.shield)) {   // ¡crítico! el escudo revienta
    const col = ELEM_COLOR[t.shield];
    t.shield = null;
    o.crit = true;
    o.numColor = '#FFFFFF';
    burst(t.x, t.y - t.r * 0.4, col, 18, 360, { size: 5.5, life: 0.6 });
    burst(t.x, t.y - t.r * 0.4, '#ffffff', 1, 0, { kind: 2, size: SHIELD.r, life: 0.35 });
    burst(t.x, t.y - t.r * 0.4, '#ffffff', 8, 260, { kind: 1, size: 9, life: 0.45 });
    splash(t.x, t.y + t.r * 0.4, t.r * 1.2, col);
    floatText(t.x, enemyTop(t) - 18, '¡CRÍTICO!', '#FFFFFF', col);
    addShake(0.35); haptic(20); hitStop(0.05, 0.15);
    sfxShieldBreak();
    // La explosión salpica a los vecinos (cuenta como Reacción: también rompe sus escudos)
    for (const e of enemies) {
      if (e === t || !e.alive) continue;
      const dx = e.x - t.x, dy = e.y - t.y, d = Math.hypot(dx, dy) || 1;
      if (d < SHIELD.r + e.r) damageEnemy(e, SHIELD.splash, dx / d, dy / d, { knock: 200, reaction: true, quiet: true, color: col, numColor: col });
    }
    onShieldBreak?.(t);
    return amt * SHIELD.crit;
  }
  if (o.beam) return amt;            // el Rayo pega completo pero no revienta escudos
  t.shieldHit = 1;
  if (!o.quiet) sfxShieldTink();
  o.numColor = '#B9B4C9';
  return amt * SHIELD.resist;
}

// post: tras aplicar el daño (vivo o no): marcas y reacciones.
function postDamage(t, o) {
  const el = o.elem;
  if (!el || o.reaction || o.beam) return;
  const kind = t.mark && t.mark !== el && t.markT > 0 ? reactionOf(t.mark, el) : null;
  if (kind) {
    if (!reactionUnlocked(kind)) {           // Alquimia: aún bloqueada → la marca nueva reemplaza a la vieja
      if (t.alive) { t.mark = el; t.markT = MARK_T; }
      if (firstLockedWarn(kind)) {
        floatText(t.x, enemyTop(t) - 10, '¡BLOQUEADA!', '#B9B4C9', REACTIONS[kind].edge);
        sfxDeny();
        onLocked?.(kind, ALCH_INFO[kind]);
      }
      return;
    }
    t.mark = null; t.markT = 0;
    trigger(kind, t);
  } else if (t.alive) {
    t.mark = el; t.markT = MARK_T;
  }
}

function trigger(kind, t) {
  const R = REACTIONS[kind], x = t.x, y = t.y;
  floatText(x, enemyTop(t) - 10, R.text, R.color, R.edge);
  sfxReaction(kind);
  haptic([15, 20, 25]);
  // Alquimia, Lavanda Cósmica, Ruta Alquimia, Campeón Arkaden, Mago Prisma · Parte 3: Maestría (Nv. 2–3) y Espíritu Prisma
  const lvl = masteryLevel(kind);
  // Evolución de Reacciones por uso: al llegar a 10 y 25 detonaciones entran cartas de especialización
  const uses = countReaction(kind);
  if (uses === REACT_EVO.at1 || uses === REACT_EVO.at2) floatText(x, enemyTop(t) - 60, uses === REACT_EVO.at1 ? '¡ESPECIALIZACIÓN LISTA!' : '¡MAESTRÍA DOBLE LISTA!', '#FFFFFF', R.edge);
  const dm = dmgMul(kind) * pas.reactMul() * mods.react * cosPerk.reactDmg() * masteryDmg(kind) * reactBoost() * reactSpec.dmg(kind),
    rm = radMul(kind) * cosPerk.reactRad() * masteryRad(kind) * reactSpec.rad(kind);
  if (kind !== 'storm' && kind !== 'steam' && kind !== 'solar') triggerW2(kind, t, dm, rm);
  else if (kind === 'storm') {
    // Rayo que salta al vecino más cercano no golpeado (hasta 3 saltos)
    let from = t; const hit = [t];
    damageEnemy(t, STORM.dmg * 0.6 * dm, 0, 0, { reaction: true, slow: STORM.slow, color: R.color, numColor: '#BDEFFF' });
    for (let k = 0; k < STORM.jumps; k++) {
      let best = null, bd = (STORM.range * rm) ** 2;
      for (const e of enemies) {
        if (!e.alive || hit.includes(e)) continue;
        const d = (e.x - from.x) ** 2 + (e.y - from.y) ** 2;
        if (d < bd) { bd = d; best = e; }
      }
      if (!best) break;
      bolt(from.x, from.y - from.r * 0.5, best.x, best.y - best.r * 0.5);
      const dx = best.x - from.x, dy = best.y - from.y, d = Math.hypot(dx, dy) || 1;
      damageEnemy(best, STORM.dmg * dm, dx / d, dy / d, { reaction: true, knock: 120, slow: STORM.slow, color: R.color, numColor: '#BDEFFF' });
      burst(best.x, best.y - best.r * 0.4, '#7FE3FF', 6, 200, { size: 3.5, life: 0.3 });
      sparkles(best.x, best.y - best.r * 0.4, 2, 160);
      hit.push(best); from = best;
    }
    if (hit.length === 1) bolt(x - 30, y - 120, x, y - t.r * 0.5);   // sin vecinos: cae del cielo
    burst(x, y - t.r * 0.4, COLORS.gold, 10, 260, { size: 4, life: 0.4 });
    addShake(0.3);
  } else if (kind === 'steam') {
    for (const e of enemies) {
      if (!e.alive) continue;
      const dx = e.x - x, dy = e.y - y, d = Math.hypot(dx, dy) || 1;
      if (d > STEAM.r * rm + e.r) continue;
      const f = 1 - Math.max(0, d - e.r) / (STEAM.r * rm);
      damageEnemy(e, STEAM.dmg * dm * (0.55 + 0.45 * f), dx / d, dy / d, { reaction: true, knock: STEAM.knock * (0.4 + 0.6 * f), crit: true, color: '#FFFFFF', numColor: '#FFB3C7' });
    }
    burst(x, y, '#ffffff', 14, 260, { kind: 3, size: 16, life: 0.7, up: 60 });
    burst(x, y, COLORS.red, 12, 380, { size: 5, life: 0.5 });
    burst(x, y, COLORS.cyan, 12, 380, { size: 5, life: 0.5 });
    burst(x, y, '#ffffff', 1, 0, { kind: 2, size: STEAM.r * rm * 1.1, life: 0.4 });
    splash(x, y + 10, 30, '#FFB3C7');
    addShake(0.5); hitStop(0.045, 0.2);
  } else {
    const p = slot(pools);
    Object.assign(p, { on: true, x, y: y + t.r * 0.5, t: 0, tick: 0, seed: rand(0, TAU), R: SOLAR.r * rm, dps: SOLAR.dps * dm, life: SOLAR.life * reactSpec.dur(kind) });
    burst(x, y, COLORS.gold, 16, 300, { size: 5, life: 0.55, up: 80 });
    burst(x, y, COLORS.red, 8, 240, { size: 4, life: 0.45 });
    sparkles(x, y, 5, 240);
    addShake(0.3);
  }
  // Mundo 3: la Alquimia rompe el escudo del Escudero/Centinela y el Robo de Paleta de Lord Monocromo
  if (t.type === 'lord_monocromo') lordReaction(kind, t); else if (t.T?.w3) w3Reaction(kind, t);
  postureReaction(x, y, Math.min(3, lvl + reactSpec.guard(kind)));   // Barra de Postura (Impacto: +1 nivel) de los Jefes (más con Nv. 2–3)
  if (lvl >= 3) { masteryBonus(kind, t, x, y, dm); hitStop(0.055, 0.12); }   // ADN Kromi: micro-pausa de impacto (55 ms) al detonar Nv. 3
  onReaction?.(kind, t);
}

// Bonus de Maestría (Nv. 3): micro-aturdimiento, chispa extra o +4 % del Rayo Arcoíris
function masteryBonus(kind, t, x, y, dm) {
  const b = MASTERY_BONUS[kind].kind;
  if (b === 'ulti') { addRainbowCharge(0.04); sparkles(x, y - 30, 3, 200); return; }
  if (b === 'stun') {
    for (const e of enemies) {
      if (!e.alive || e.T.boss || Math.hypot(e.x - x, e.y - y) > 150 + e.r) continue;
      e.stun = Math.max(e.stun || 0, 0.5);
    }
    burst(x, y - 20, '#FFFFFF', 6, 200, { kind: 1, size: 7, life: 0.35 });
    return;
  }
  // spark: salta al enemigo vivo más cercano que no sea el objetivo
  let best = null, bd = 320 * 320;
  for (const e of enemies) {
    if (!e.alive || e === t) continue;
    const d = (e.x - x) ** 2 + (e.y - y) ** 2;
    if (d < bd) { bd = d; best = e; }
  }
  if (!best) return;
  bolt(x, y - t.r * 0.5, best.x, best.y - best.r * 0.5);
  const dx = best.x - x, dy = best.y - y, d = Math.hypot(dx, dy) || 1;
  damageEnemy(best, 30 * dm, dx / d, dy / d, { reaction: true, knock: 140, color: '#7FE3FF', numColor: '#BDEFFF' });
}

// Escudo Prismático: detona la marca de color activa de un enemigo con la mejor Reacción disponible
const DETONATE_ORDER = ['red', 'cyan', 'gold', 'violet', 'emerald'];
export function detonateMark(t) {
  if (!t.alive || !t.mark || !(t.markT > 0)) return false;
  const order = [...PIGMENT_KEYS, ...DETONATE_ORDER];
  for (const c of order) {
    if (c === t.mark) continue;
    const k = reactionOf(t.mark, c);
    if (!k || !reactionUnlocked(k)) continue;
    t.mark = null; t.markT = 0;
    trigger(k, t);
    return true;
  }
  return false;
}

export function initReactions() { setDamageHooks(preDamage, postDamage); }

export function clearReactions() {
  for (const p of pools) p.on = false;
  for (const b of bolts) b.on = false;
  for (const s of texts) s.on = false;
  clearW2(); clearAcid();
}

export function updateReactions(dt) {
  for (const e of enemies) {
    if (e.markT > 0) { e.markT -= dt; if (e.markT <= 0) e.mark = null; }
    if (e.shieldHit > 0) e.shieldHit = Math.max(0, e.shieldHit - dt * 5);
  }
  for (const p of pools) {
    if (!p.on) continue;
    p.t += dt;
    if (p.t >= (p.life || SOLAR.life)) { p.on = false; continue; }
    p.tick -= dt;
    if (p.tick <= 0) {
      p.tick = SOLAR.tick;
      for (const e of enemies) {
        if (!e.alive) continue;
        const dx = (e.x - p.x) / p.R, dy = (e.y + e.r * 0.5 - p.y) / (p.R * 0.6);
        if (dx * dx + dy * dy < 1.3) damageEnemy(e, p.dps * SOLAR.tick, 0, 0, { reaction: true, quiet: true, color: COLORS.gold, numColor: COLORS.gold });
      }
      if (Math.random() < 0.7) burst(p.x + rand(-p.R, p.R) * 0.6, p.y + rand(-12, 8), Math.random() < 0.5 ? COLORS.gold : COLORS.orange, 2, 90, { size: 4, life: 0.5, up: 90, grav: 120 });
    }
  }
  for (const b of bolts) if (b.on && (b.t += dt) >= B_LIFE) b.on = false;
  updateW2(dt); updateAcid(dt);
  for (const s of texts) if (s.on && (s.t += dt) >= T_LIFE) s.on = false;
}

// Capa de suelo: charcos solares y auras de marca
export function drawReactionGround(ctx, time) {
  drawAcidGround(ctx, time);
  drawW2Ground(ctx, time);
  for (const p of pools) {
    if (!p.on) continue;
    const a = Math.min(1, p.t * 6, ((p.life || SOLAR.life) - p.t) * 2), r = p.R * (0.6 + 0.4 * Math.min(1, p.t * 5));
    const wob = 1 + 0.05 * Math.sin(time * 9 + p.seed);
    ctx.globalAlpha = a;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, r * wob, r * 0.55 / wob, 0, 0, TAU);
    ctx.fillStyle = COLORS.orange; ctx.fill();
    ctx.lineWidth = OUTLINE_W; ctx.strokeStyle = OUT; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(p.x, p.y - 2, r * 0.8 * wob, r * 0.42 / wob, 0, 0, TAU);
    ctx.fillStyle = COLORS.gold; ctx.fill();
    // Burbujas hirviendo
    for (let i = 0; i < 5; i++) {
      const ph = (time * 1.6 + i * 0.37 + p.seed) % 1, ang = p.seed + i * 1.9;
      const bx = p.x + Math.cos(ang) * r * 0.5, by = p.y + Math.sin(ang) * r * 0.25;
      const br = 3 + 6 * Math.sin(ph * Math.PI);
      ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU);
      ctx.fillStyle = '#FFF2B0'; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = COLORS.orange; ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.ellipse(p.x - r * 0.35, p.y - r * 0.2, r * 0.22, r * 0.07, -0.2, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
  }
  for (const e of enemies) {
    if (!e.alive || !e.mark) continue;
    const c = ELEM_COLOR[e.mark], f = e.markT / MARK_T, k = e.T.base * e.r;
    ctx.globalAlpha = 0.55 + 0.35 * Math.sin(time * 8);
    ctx.lineWidth = 4; ctx.strokeStyle = c;
    ctx.setLineDash([10, 7]); ctx.lineDashOffset = -time * 30;
    ctx.beginPath(); ctx.ellipse(e.x, e.y + k, e.r * 1.25, e.r * 0.42, 0, 0, TAU * Math.max(0.15, f)); ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }
}

// Gota-icono de marca
function markIcon(ctx, x, y, c, s) {
  ctx.beginPath();
  ctx.moveTo(x, y - s * 1.25);
  ctx.bezierCurveTo(x + s * 0.9, y - s * 0.2, x + s, y + s * 0.85, x, y + s * 0.85);
  ctx.bezierCurveTo(x - s, y + s * 0.85, x - s * 0.9, y - s * 0.2, x, y - s * 1.25);
  ctx.fillStyle = c; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = OUT; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath(); ctx.ellipse(x - s * 0.3, y + s * 0.05, s * 0.18, s * 0.3, 0.3, 0, TAU); ctx.fill();
}

// Capa sobre las entidades: escudos, iconos de marca, rayos y textos de Reacción
export function drawReactionOverlay(ctx, time) {
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  for (const e of enemies) {
    if (!e.alive || e.grow < 0.5) continue;
    if (e.shield) {
      const c = ELEM_COLOR[e.shield], top = enemyTop(e), cy = (top + e.y + e.r * e.T.base) / 2;
      const rx = e.r * 1.45, ry = (e.y + e.r * e.T.base - top) * 0.6 + 6;
      const pulse = 1 + 0.03 * Math.sin(time * 5 + e.phase) + 0.08 * e.shieldHit;
      ctx.globalAlpha = 0.22 + 0.25 * e.shieldHit;
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.ellipse(e.x, cy, rx * pulse, ry * pulse, 0, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 6; ctx.strokeStyle = OUT; ctx.stroke();
      ctx.lineWidth = 3.5; ctx.strokeStyle = c; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(e.x, cy, rx * pulse * 0.82, ry * pulse * 0.82, 0, Math.PI * 1.1, Math.PI * 1.45); ctx.stroke();
    }
    if (e.mark) {
      const c = ELEM_COLOR[e.mark], f = e.markT / MARK_T;
      const y = enemyTop(e) - 26 + Math.sin(time * 6 + e.phase) * 3;
      const blink = f < 0.25 && Math.sin(time * 30) < 0;
      if (!blink) markIcon(ctx, e.x, y, c, 9);
    }
  }
  drawW2Overlay(ctx);
  // Rayos en zigzag
  for (const b of bolts) {
    if (!b.on) continue;
    const a = 1 - b.t / B_LIFE, dx = b.bx - b.ax, dy = b.by - b.ay, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    const N = clamp(Math.round(L / 28), 3, 12);
    ctx.beginPath(); ctx.moveTo(b.ax, b.ay);
    for (let i = 1; i < N; i++) {
      const f = i / N, j = Math.sin(b.seed + i * 12.9898 + ((time * 40) | 0)) * 16;
      ctx.lineTo(b.ax + dx * f + nx * j, b.ay + dy * f + ny * j);
    }
    ctx.lineTo(b.bx, b.by);
    ctx.globalAlpha = a;
    ctx.lineWidth = 10; ctx.strokeStyle = OUT; ctx.stroke();
    ctx.lineWidth = 6; ctx.strokeStyle = '#7FE3FF'; ctx.stroke();
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#FFFFFF'; ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

// Texto de Reacción (encima de partículas y números): entra con rebote, sube y se desvanece
export function drawReactionTexts(ctx) {
  ctx.lineJoin = 'round';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const s of texts) {
    if (!s.on) continue;
    const f = s.t / T_LIFE, pop = f < 0.15 ? 0.5 + 0.8 * (f / 0.15) : 1.3 - 0.3 * Math.min(1, (f - 0.15) / 0.15);
    const y = s.y - 40 * f;
    ctx.globalAlpha = Math.min(1, (1 - f) / 0.25);
    ctx.save();
    ctx.translate(s.x, y); ctx.rotate(-0.06); ctx.scale(pop, pop);
    ctx.font = '900 30px system-ui, -apple-system, sans-serif';
    ctx.lineWidth = 11; ctx.strokeStyle = OUT; ctx.strokeText(s.label, 0, 0);
    ctx.lineWidth = 5; ctx.strokeStyle = s.edge; ctx.strokeText(s.label, 0, 0);
    ctx.fillStyle = s.color; ctx.fillText(s.label, 0, 0);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

// Texto flotante genérico grande (¡TRAGADO!, etc.)
export function shoutText(x, y, label, color = '#FFFFFF', edge = COLORS.mint) { floatText(x, y, label, color, edge); }
