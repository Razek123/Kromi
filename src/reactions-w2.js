// Reacciones del Mundo 2 (las detona reactions.js con el mismo sistema de marcas):
//   Cian + Violeta      → ¡CRISTALIZACIÓN! congela 2 s al objetivo y a sus vecinos pegados (jefes: frenazo).
//   Rojo + Violeta      → ¡SUPERNOVA!      vórtice 0,9 s que atrae a los enemigos y luego explota.
//   Oro + Esmeralda     → ¡ÁCIDO!          nube tóxica 4 s que corroe y derrite escudos (acid.js).
//   Violeta + Esmeralda → ¡ECLIPSE!        daño masivo al objetivo y su entorno; cura a Kromi.
// Pools fijos (vórtices y eclipses): cero asignaciones durante el combate.
import { COLORS, OUTLINE_W } from './config.js';
import { TAU, rand } from './utils/math.js';
import { enemies, damageEnemy } from './enemies.js';
import { player } from './player.js';
import { burst, sparkles, splash, haptic, hitStop, damageNumber } from './fx.js';
import { addShake } from './camera.js';
import { dropAcid, ACID } from './acid.js';
import { OUT } from './render/toon.js';

export const CRYSTAL = { r: 95, freeze: 2, bossFreeze: 0.9, dmg: 22 };
export const NOVA = { r: 170, pull: 0.9, force: 1100, dmg: 74, knock: 380 };
export const ECLIPSE = { dmg: 150, r: 165, splash: 60, heal: 18 };
const ICE = '#BFEFFF';

const vortex = Array.from({ length: 4 }, () => ({ on: false, x: 0, y: 0, t: 0, R: 0, dmg: 0, seed: 0 }));
const eclipses = Array.from({ length: 4 }, () => ({ on: false, x: 0, y: 0, t: 0, R: 0 }));
const E_LIFE = 0.75;
function slot(arr) {
  let old = arr[0];
  for (const s of arr) { if (!s.on) return s; if (s.t > old.t) old = s; }
  return old;
}

function freeze(e, k) {
  if (e.T.boss) { e.frozen = Math.max(e.frozen, CRYSTAL.bossFreeze * k); e.slow = Math.max(e.slow, 2 * k); return; }
  e.stun = Math.max(e.stun, CRYSTAL.freeze * k); e.frozen = Math.max(e.frozen, CRYSTAL.freeze * k);
  e.vx = e.vy = 0; e.tell = 0; e.goT = e.recT = 0; e.lunge = false;
}

// dm: multiplicador de daño (Alquimia + pasivas + Ruta) · rm: multiplicador de radio
export function triggerW2(kind, t, dm, rm) {
  const x = t.x, y = t.y;
  if (kind === 'crystal') {
    damageEnemy(t, CRYSTAL.dmg * dm, 0, 0, { reaction: true, color: ICE, numColor: ICE });
    if (t.alive) freeze(t, 1);
    for (const e of enemies) {
      if (!e.alive || e === t) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < CRYSTAL.r * rm + e.r) freeze(e, 0.75);
    }
    burst(x, y - t.r * 0.4, ICE, 16, 300, { size: 5, life: 0.55 });
    burst(x, y - t.r * 0.4, '#ffffff', 8, 240, { kind: 1, size: 10, life: 0.5 });
    burst(x, y, '#ffffff', 1, 0, { kind: 2, size: CRYSTAL.r * rm * 1.3, life: 0.4 });
    splash(x, y + 12, 34, ICE);
    addShake(0.3); hitStop(0.04, 0.2);
  } else if (kind === 'nova') {
    const v = slot(vortex);
    Object.assign(v, { on: true, x, y: y + t.r * 0.3, t: 0, R: NOVA.r * rm, dmg: NOVA.dmg * dm, seed: rand(0, TAU) });
    burst(x, y, COLORS.violet, 12, 260, { size: 5, life: 0.5 });
    addShake(0.2);
  } else if (kind === 'acid') {
    dropAcid(x, y + t.r * 0.5, { cloud: true, R: ACID.cloud.R * rm, dps: ACID.cloud.dps * dm });
    burst(x, y, COLORS.gold, 10, 260, { size: 4.5, life: 0.45 });
    addShake(0.25);
  } else if (kind === 'eclipse') {
    damageEnemy(t, ECLIPSE.dmg * dm, 0, 0, { reaction: true, crit: true, color: '#2A1F3D', numColor: '#E9D9FF' });
    for (const e of enemies) {
      if (!e.alive || e === t) continue;
      const dx = e.x - x, dy = e.y - y, d = Math.hypot(dx, dy) || 1;
      if (d < ECLIPSE.r * rm + e.r) damageEnemy(e, ECLIPSE.splash * dm, dx / d, dy / d, { reaction: true, knock: 260, color: COLORS.violet, numColor: '#E9D9FF' });
    }
    const s = slot(eclipses);
    Object.assign(s, { on: true, x, y, t: 0, R: ECLIPSE.r * rm });
    if (!player.dead) {
      const h = Math.min(ECLIPSE.heal, player.maxHp - player.hp);
      player.hp += h;
      if (h > 0) damageNumber(player.x, player.y - player.r * 2, Math.round(h), COLORS.emerald, false);
      burst(player.x, player.y - player.r, COLORS.emerald, 8, 160, { size: 4, up: 70 });
    }
    burst(x, y, COLORS.violet, 18, 380, { size: 6, life: 0.6 });
    burst(x, y, COLORS.emerald, 14, 340, { size: 5, life: 0.55 });
    sparkles(x, y, 8, 320);
    addShake(0.7); haptic([30, 30, 60]); hitStop(0.07, 0.2);
  }
}

export function updateW2(dt) {
  for (const v of vortex) {
    if (!v.on) continue;
    v.t += dt;
    if (v.t < NOVA.pull) {   // atrae (los jefes apenas se mueven)
      for (const e of enemies) {
        if (!e.alive) continue;
        const dx = v.x - e.x, dy = v.y - e.y, d = Math.hypot(dx, dy) || 1;
        if (d > v.R * 1.35 || d < 14) continue;
        const f = NOVA.force * dt / (e.T.boss ? 8 : e.T.mass);
        e.vx += (dx / d) * f; e.vy += (dy / d) * f;
      }
      if (Math.random() < 0.7) { const a = rand(0, TAU); burst(v.x + Math.cos(a) * v.R, v.y + Math.sin(a) * v.R * 0.6, Math.random() < 0.5 ? COLORS.red : COLORS.violet, 1, 40, { size: 4, life: 0.35 }); }
    } else {                 // ¡explota!
      v.on = false;
      for (const e of enemies) {
        if (!e.alive) continue;
        const dx = e.x - v.x, dy = e.y - v.y, d = Math.hypot(dx, dy) || 1;
        if (d > v.R + e.r) continue;
        const f = 1 - Math.max(0, d - e.r) / v.R;
        damageEnemy(e, v.dmg * (0.55 + 0.45 * f), dx / d, dy / d, { reaction: true, crit: true, knock: NOVA.knock * f, color: '#FFFFFF', numColor: '#FFB3E6' });
      }
      burst(v.x, v.y, COLORS.red, 16, 420, { size: 6, life: 0.6 });
      burst(v.x, v.y, COLORS.violet, 16, 420, { size: 6, life: 0.6 });
      burst(v.x, v.y, '#ffffff', 1, 0, { kind: 2, size: v.R * 1.2, life: 0.45 });
      sparkles(v.x, v.y, 6, 300);
      splash(v.x, v.y + 8, 36, COLORS.violet);
      addShake(0.6); hitStop(0.05, 0.2); haptic([20, 20, 40]);
    }
  }
  for (const s of eclipses) if (s.on && (s.t += dt) >= E_LIFE) s.on = false;
}

export function clearW2() { for (const v of vortex) v.on = false; for (const s of eclipses) s.on = false; }

// Capa de suelo: espiral del vórtice
export function drawW2Ground(ctx, time) {
  for (const v of vortex) {
    if (!v.on) continue;
    const k = v.t / NOVA.pull, R = v.R * (1 - 0.35 * k);
    ctx.save();
    ctx.translate(v.x, v.y);
    ctx.scale(1, 0.6);
    ctx.globalAlpha = 0.25 + 0.3 * k;
    ctx.fillStyle = '#3B2D54';
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const a0 = -time * 9 + v.seed + (i / 3) * TAU;
      ctx.beginPath(); ctx.arc(0, 0, R * (0.4 + 0.2 * i), a0, a0 + 2.2);
      ctx.lineWidth = 9; ctx.strokeStyle = OUT; ctx.stroke();
      ctx.lineWidth = 5; ctx.strokeStyle = i % 2 ? COLORS.red : COLORS.violet; ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(0, 0, 10 + 8 * k, 0, TAU);
    ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.lineWidth = OUTLINE_W; ctx.strokeStyle = OUT; ctx.stroke();
    ctx.restore();
  }
}

// Sobre las entidades: disco del Eclipse (sol negro con corona violeta/esmeralda que se expande)
export function drawW2Overlay(ctx) {
  for (const s of eclipses) {
    if (!s.on) continue;
    const f = s.t / E_LIFE, R = s.R * (0.4 + 0.6 * Math.min(1, f * 3));
    ctx.globalAlpha = Math.min(1, (1 - f) * 2.5);
    ctx.beginPath(); ctx.arc(s.x, s.y - 30, R * 0.42, 0, TAU);
    ctx.fillStyle = '#1A1326'; ctx.fill();
    ctx.lineWidth = 10; ctx.strokeStyle = COLORS.violet; ctx.stroke();
    ctx.lineWidth = 4; ctx.strokeStyle = COLORS.emerald; ctx.stroke();
    ctx.beginPath(); ctx.arc(s.x, s.y - 30, R, 0, TAU);
    ctx.lineWidth = 5; ctx.strokeStyle = COLORS.emerald; ctx.stroke();
    ctx.globalAlpha = 1;
  }
}
