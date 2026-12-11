// Zonas ácidas (Mundo 2), pool fijo sin asignaciones en combate:
//  - charco: lo deja el disparo Esmeralda al impactar (o al caer); corroe poco a poco.
//  - nube:   la Alquimia ¡ÁCIDO! (Oro + Esmeralda); más grande, más fuerte y dura 4 s.
// Ambas DERRITEN los Escudos de Color de quien las pise (sin crítico: el escudo simplemente se va).
import { COLORS, OUTLINE_W } from './config.js';
import { TAU, rand } from './utils/math.js';
import { enemies, damageEnemy, enemyTop } from './enemies.js';
import { burst } from './fx.js';
import { cleanInkAt } from './inkpools.js';
import { shoutText } from './reactions.js';
import { sfxShieldTink } from './audio.js';
import { OUT } from './render/toon.js';

export const ACID = {
  puddle: { R: 56, life: 2.6, dps: 16 },
  cloud: { R: 112, life: 4, dps: 30 },
  tick: 0.25,
};
const GREEN = COLORS.emerald, LIME = '#B6F25A';
const zones = Array.from({ length: 8 }, () => ({ on: false, cloud: false, x: 0, y: 0, R: 0, life: 0, dps: 0, t: 0, tick: 0, seed: 0 }));

function slot() {
  let old = zones[0];
  for (const z of zones) { if (!z.on) return z; if (z.t > old.t) old = z; }
  return old;
}

// o: { cloud, R, dps, life } (los valores por defecto salen de ACID)
export function dropAcid(x, y, o = {}) {
  const D = o.cloud ? ACID.cloud : ACID.puddle, z = slot();
  Object.assign(z, { on: true, cloud: !!o.cloud, x, y, R: o.R || D.R, life: o.life || D.life, dps: o.dps || D.dps, t: 0, tick: 0, seed: rand(0, TAU) });
  burst(x, y, GREEN, o.cloud ? 16 : 6, o.cloud ? 300 : 160, { size: o.cloud ? 5 : 3.5, life: 0.45, up: 50 });
  cleanInkAt(x, y, z.R * 0.7);
}
export function clearAcid() { for (const z of zones) z.on = false; }

function melt(e) {
  e.shield = null;
  burst(e.x, e.y - e.r * 0.4, GREEN, 10, 220, { size: 4, life: 0.45, up: 60 });
  burst(e.x, e.y - e.r * 0.4, LIME, 6, 160, { size: 3.5, life: 0.4 });
  shoutText(e.x, enemyTop(e) - 14, '¡DERRETIDO!', '#E9FFD6', GREEN);
  sfxShieldTink();
}

export function updateAcid(dt) {
  for (const z of zones) {
    if (!z.on) continue;
    z.t += dt;
    if (z.t >= z.life) { z.on = false; continue; }
    if ((z.tick -= dt) > 0) continue;
    z.tick = ACID.tick;
    for (const e of enemies) {
      if (!e.alive || e.grow < 0.5) continue;
      const dx = (e.x - z.x) / z.R, dy = (e.y + e.r * 0.5 - z.y) / (z.R * 0.62);
      if (dx * dx + dy * dy > 1.25) continue;
      if (e.shield) melt(e);
      damageEnemy(e, z.dps * ACID.tick, 0, 0, { quiet: true, reaction: z.cloud, color: GREEN, numColor: LIME });
    }
    if (Math.random() < 0.8) burst(z.x + rand(-z.R, z.R) * 0.6, z.y + rand(-10, 6), Math.random() < 0.5 ? GREEN : LIME, z.cloud ? 3 : 1, 70, { size: z.cloud ? 6 : 4, life: 0.7, up: z.cloud ? 110 : 70, grav: -20 });
  }
}

// Capa de suelo: charco verde burbujeante (la nube suma volutas que suben)
export function drawAcidGround(ctx, time) {
  for (const z of zones) {
    if (!z.on) continue;
    const a = Math.min(1, z.t * 6, (z.life - z.t) * 2), r = z.R * (0.55 + 0.45 * Math.min(1, z.t * 5));
    const wob = 1 + 0.05 * Math.sin(time * 7 + z.seed);
    ctx.globalAlpha = a * (z.cloud ? 0.85 : 1);
    ctx.beginPath(); ctx.ellipse(z.x, z.y, r * wob, r * 0.58 / wob, 0, 0, TAU);
    ctx.fillStyle = '#1F8F62'; ctx.fill();
    ctx.lineWidth = OUTLINE_W; ctx.strokeStyle = OUT; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(z.x, z.y - 2, r * 0.8 * wob, r * 0.44 / wob, 0, 0, TAU);
    ctx.fillStyle = GREEN; ctx.fill();
    for (let i = 0; i < (z.cloud ? 7 : 4); i++) {
      const ph = (time * 1.4 + i * 0.29 + z.seed) % 1, ang = z.seed + i * 2.1;
      const bx = z.x + Math.cos(ang) * r * 0.5, by = z.y + Math.sin(ang) * r * 0.26;
      ctx.beginPath(); ctx.arc(bx, by, 2.5 + 5 * Math.sin(ph * Math.PI), 0, TAU);
      ctx.fillStyle = LIME; ctx.fill();
    }
    if (z.cloud) {   // volutas tóxicas
      for (let i = 0; i < 5; i++) {
        const ph = (time * 0.7 + i * 0.2 + z.seed) % 1, ang = z.seed * 2 + i * 1.3;
        const cx = z.x + Math.cos(ang) * r * 0.45, cy = z.y - 20 - ph * 70;
        ctx.globalAlpha = a * 0.45 * Math.sin(ph * Math.PI);
        ctx.beginPath(); ctx.arc(cx, cy, 16 + 14 * ph, 0, TAU);
        ctx.fillStyle = i % 2 ? LIME : GREEN; ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
}
