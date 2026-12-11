// Medidor de Combo / Flujo: sube con cada baja, Reacción Cromática o Parry con Dash.
// Se reinicia si Kromi recibe daño o tras 6 s sin acción. Niveles: x2 Combo · x5 ¡Flujo! · x10 ¡PRISMÁTICO!
// Desde x5: brillo arcoíris y +50 % de Esencia y XP en las bajas.
import { TAU } from './utils/math.js';
import { RAINBOW } from './config.js';

export const COMBO = { window: 6, tiers: [2, 5, 10], bonusAt: 5, bonus: 1.5 };
export const combo = { n: 0, t: 0, best: 0 };
let hook = null;            // main.js: sonidos y textos al subir de nivel o cortarse
export function setComboHook(fn) { hook = fn; }

export const comboTier = (n = combo.n) => (n >= COMBO.tiers[2] ? 3 : n >= COMBO.tiers[1] ? 2 : n >= COMBO.tiers[0] ? 1 : 0);
export const comboMul = () => (combo.n >= COMBO.bonusAt ? COMBO.bonus : 1);

export function addCombo(k = 1) {
  const before = comboTier();
  combo.n += k;
  combo.t = COMBO.window;
  if (combo.n > combo.best) combo.best = combo.n;
  const tier = comboTier();
  if (tier > before) hook?.('tier', tier, combo.n);
}
export function breakCombo(reason = 'hurt') {
  if (!combo.n) return;
  const n = combo.n;
  combo.n = 0; combo.t = 0;
  hook?.('break', n, reason);
}
export function resetCombo() { combo.n = 0; combo.t = 0; combo.best = 0; }
export function updateCombo(dt) { if (combo.n && (combo.t -= dt) <= 0) breakCombo('time'); }

// Brillo arcoíris sutil bajo Kromi desde x5 (capa de suelo)
export function drawComboAura(ctx, p, time) {
  const tier = comboTier();
  if (tier < 2 || p.dead) return;
  const k = tier === 3 ? 1 : 0.6, rx = p.r * 1.9, ry = p.r * 0.62, y = p.y + p.r * 0.75;
  ctx.save();
  ctx.lineWidth = tier === 3 ? 5 : 3.5;
  for (let i = 0; i < RAINBOW.length; i++) {
    const a0 = time * 2.2 + (i / RAINBOW.length) * TAU;
    ctx.globalAlpha = (0.32 + 0.12 * Math.sin(time * 6 + i)) * k;
    ctx.strokeStyle = RAINBOW[i];
    ctx.beginPath(); ctx.ellipse(p.x, y, rx, ry, 0, a0, a0 + TAU / RAINBOW.length + 0.05); ctx.stroke();
  }
  ctx.restore();
}
