// Escudo Prismático (Campaña v1.0 · Parte 3): poder activo defensivo.
//  - Se gana al completar el nodo 1-2 (save.pshield). Botón compacto arriba del Dash (hud.js).
//  - Al tocarlo (pointerdown): cúpula prismática hexagonal 1,5 s alrededor de Kromi que…
//      · bloquea por completo 1 golpe o proyectil pesado: al absorberlo estalla en un pulso que empuja
//        a los enemigos, recarga +10 % del Rayo y baja mucha Postura a los Jefes;
//      · limpia la tinta enemiga (Tinta Drenante incluida) en un radio medio;
//      · detona en cadena a los enemigos cercanos que ya tengan marca de color.
//  - Recarga 12 s (Mejoras: hasta 9 s · Forja: −2 s / +0,5 s / Onda de Ruptura durante la run).
import { save } from './storage.js';
import { RAINBOW, OUTLINE_W } from './config.js';
import { TAU } from './utils/math.js';
import { consumePress } from './input.js';
import { player, setShieldHook, addRainbowCharge } from './player.js';
import { enemies, damageEnemy } from './enemies.js';
import { cleanInkAt } from './inkpools.js';
import { eraseInkNear } from './projectiles.js';
import { mods } from './blessings.js';
import { detonateMark, shoutText } from './reactions.js';
import { achStat } from './achievements.js';
import { postureHit, PST, shieldReturn } from './posture.js';
import { burst, sparkles, haptic, hitStop } from './fx.js';
import { addShake } from './camera.js';
import { OUT } from './render/toon.js';
import { sfxShieldTink, sfxShieldBreak, sfxSwallow } from './audio.js';

export const SHIELD = { base: 12, dur: 1.5, R: 62, clean: 170, chain: 230, pulseR: 210, knock: 620, dmg: 14, ulti: 0.1, minCd: 7 };
export const shield = { t: 0, cd: 0, cdMax: SHIELD.base, pulse: 0, used: false };

export const shieldUnlocked = () => !!save.pshield;
export const shieldLevel = () => save.upgrades.shield || 0;
// Recarga y duración con Mejoras permanentes (Nv. 1–3) y con las Forjas de la run
export const shieldCdMax = () => Math.max(SHIELD.minCd, SHIELD.base - shieldLevel() - (mods.shieldCd || 0));
export const shieldDur = () => SHIELD.dur + (shieldLevel() >= 2 ? 0.25 : 0) + (mods.shieldDur || 0);
const breakMul = () => (shieldLevel() >= 3 ? 1.5 : 1) * (mods.shieldBreak ? 2 : 1);
export const shieldUp = () => shield.t > 0;
// Gasta la cúpula a propósito (p. ej. cortar la Aspiradora del Tintero): estalla en su pulso normal
export function burstShield() { if (shield.t <= 0) return false; pulse(); return true; }

export function resetShield() { shield.t = 0; shield.cd = 0; shield.pulse = 0; shield.cdMax = shieldCdMax(); }

// Golpe a Kromi con la cúpula arriba: se bloquea entero y la cúpula estalla (main.js lo conecta al arrancar)
export function initShield() {
  setShieldHook(() => {
    if (shield.t <= 0) return false;
    pulse();
    achStat('shieldParry');   // Logro «Reflejo Perfecto» (15 bloqueos)
    return true;
  });
}

export function updateShield(dt, active) {
  const p = player;
  shield.pulse = Math.max(0, shield.pulse - dt * 2.2);
  if (shield.cd > 0) shield.cd = Math.max(0, shield.cd - dt);
  if (shield.t > 0) {
    shield.t -= dt;
    eraseInkNear(p.x, p.y - p.r * 0.3, SHIELD.R + p.r * 0.4) && hitOnce();   // un proyectil que toca la cúpula = el golpe bloqueado
    if (shield.t <= 0) { shield.t = 0; burst(p.x, p.y - p.r * 0.4, '#E6F8FF', 10, 200, { size: 4, life: 0.35 }); }
  }
  if (!active) { consumePress('shield'); return; }
  if (consumePress('shield')) {
    if (!shieldUnlocked() || p.dead || shield.cd > 0 || shield.t > 0) { p.squashV -= 2; return; }
    activate();
  }
}
function hitOnce() { if (shield.t > 0) pulse(); }

function activate() {
  const p = player;
  shield.t = shieldDur();
  shield.cdMax = shieldCdMax();
  shield.cd = shield.cdMax;
  shield.used = true;
  p.squashV -= 6; p.coreFlash = 1;
  // Limpia la tinta (normal y Drenante) alrededor de Kromi
  const n = cleanInkAt(p.x, p.y + p.r * 0.5, SHIELD.clean);
  // Detona en cadena las marcas de color cercanas
  let chain = 0;
  for (const e of enemies) {
    if (!e.alive || !e.mark || !(e.markT > 0)) continue;
    if (Math.hypot(e.x - p.x, e.y - p.y) > SHIELD.chain + e.r) continue;
    if (detonateMark(e)) chain++;
  }
  for (const c of RAINBOW) burst(p.x, p.y - p.r * 0.4, c, 2, 220, { size: 4.5 });
  burst(p.x, p.y - p.r * 0.4, '#ffffff', 1, 0, { kind: 2, size: SHIELD.R * 2.6, life: 0.3 });
  sparkles(p.x, p.y - p.r, 4, 200);
  shoutText(p.x, p.y - p.r * 2.4, chain ? `¡ESCUDO! · ${chain} EN CADENA` : n ? '¡ESCUDO! · TINTA LIMPIA' : '¡ESCUDO PRISMÁTICO!', '#FFFFFF', '#5BB8E8');
  sfxShieldTink(); sfxSwallow();
  haptic([10, 20, 10]);
}

// Estallido al bloquear: empuja, daña poco, +10 % del Rayo y gran bloque de Postura a los Jefes
function pulse() {
  const p = player;
  shield.t = 0;
  shield.pulse = 1;
  p.invuln = Math.max(p.invuln, 0.6);
  p.squashV += 8;
  const R = SHIELD.pulseR;
  let bossIn = false, bossOut = false;
  for (const e of enemies) {
    if (!e.alive) continue;
    const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
    if (d > R + e.r) { if (e.pstMax || e.lz) bossOut = true; continue; }
    if (e.pstMax || e.lz) { bossIn = true; postureHit(e, PST.shield * breakMul()); }
    damageEnemy(e, SHIELD.dmg, dx / d, dy / d, { knock: e.T.boss ? 0 : SHIELD.knock, color: '#BDEFFF', numColor: '#E6F8FF', noPst: true });
  }
  // Jefe a distancia (bloqueaste su proyectil desde lejos): el bloqueo vuelve como orbe prismático hacia él
  if (bossOut && !bossIn) shieldReturn(p.x, p.y - p.r * 0.4, PST.shield * breakMul(), SHIELD.dmg);
  addRainbowCharge(SHIELD.ulti);
  for (const c of RAINBOW) burst(p.x, p.y - p.r * 0.4, c, 4, 380, { size: 5.5, life: 0.5 });
  burst(p.x, p.y - p.r * 0.4, '#ffffff', 1, 0, { kind: 2, size: R * 2, life: 0.4 });
  shoutText(p.x, p.y - p.r * 2.6, '¡BLOQUEADO!', '#FFFFFF', '#5BB8E8');
  sfxShieldBreak();
  hitStop(0.06); addShake(0.45); haptic([20, 30, 40]);
}

// DEV y Forja: estado listo
export function refillShield() { shield.cd = 0; }

// Cúpula hexagonal prismática alrededor de Kromi (y el anillo del pulso)
export function drawShield(ctx, time) {
  const p = player;
  if (shield.pulse > 0) {
    const k = 1 - shield.pulse, R = SHIELD.R + (SHIELD.pulseR - SHIELD.R) * k;
    ctx.save();
    ctx.translate(p.x, p.y - p.r * 0.3);
    ctx.globalAlpha = shield.pulse;
    hex(ctx, R, time * 2);
    ctx.lineWidth = 6; ctx.strokeStyle = '#E6F8FF'; ctx.stroke();
    ctx.restore();
  }
  if (shield.t <= 0) return;
  const total = shieldDur(), a = Math.min(1, (total - shield.t) * 8, shield.t * 5);
  const R = SHIELD.R * (0.85 + 0.15 * Math.min(1, (total - shield.t) * 6)) + p.r * 0.4;
  ctx.save();
  ctx.translate(p.x, p.y - p.r * 0.3);
  ctx.globalAlpha = a;
  hex(ctx, R, time * 0.8);
  ctx.fillStyle = 'rgba(190,240,255,0.18)'; ctx.fill();
  ctx.lineWidth = OUTLINE_W * 1.1; ctx.strokeStyle = OUT; ctx.stroke();
  // Aristas arcoíris (6 lados de colores)
  ctx.lineWidth = 4;
  for (let i = 0; i < 6; i++) {
    const a0 = time * 0.8 + (i * TAU) / 6, a1 = a0 + TAU / 6;
    ctx.strokeStyle = RAINBOW[i];
    ctx.beginPath(); ctx.moveTo(Math.cos(a0) * R, Math.sin(a0) * R); ctx.lineTo(Math.cos(a1) * R, Math.sin(a1) * R); ctx.stroke();
  }
  // Facetas internas y brillo
  ctx.globalAlpha = a * 0.5; ctx.lineWidth = 2; ctx.strokeStyle = '#ffffff';
  ctx.beginPath();
  for (let i = 0; i < 3; i++) { const q = time * 0.8 + (i * TAU) / 6; ctx.moveTo(Math.cos(q) * R, Math.sin(q) * R); ctx.lineTo(-Math.cos(q) * R, -Math.sin(q) * R); }
  ctx.stroke();
  ctx.globalAlpha = a * 0.85; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, R * 0.72, -2.5, -1.7); ctx.stroke();
  ctx.restore();
}
function hex(ctx, R, rot) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) { const a = rot + (i * TAU) / 6; ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R); }
  ctx.closePath();
}
