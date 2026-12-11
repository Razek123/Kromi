// Rutas de portal (v3.2): tras la Sala 1 y la Sala 2 de una Grieta o un Asalto aparecen 2 portales
// (Ruta Luz, Ruta Alquimia o Ruta Tinta). Kromi entra caminando al que prefiera; el otro se apaga.
// La ruta marca las recompensas hasta la siguiente elección (ver data/routes.js) y la elegida tras
// la Sala 2 decide el Epílogo coleccionable que se gana al completar la run.
import { ROUTES, ROUTE_IDS, PORTAL } from './data/routes.js';
import { TAU } from './utils/math.js';
import { OUT, floorShadow } from './render/toon.js';
import { OUTLINE_W, RAINBOW } from './config.js';
import { sprites } from './assets.js';
import { player } from './player.js';
import { mods } from './blessings.js';
import { pas } from './passives.js';
import { setInkRate } from './inkpools.js';
import { label } from './events.js';
import { burst, sparkles, haptic } from './fx.js';
import { shoutText } from './reactions.js';
import { sfxFanfare, sfxHeal } from './audio.js';

const mk = () => ({ kind: 'gate', on: false, id: '', x: 0, y: 0, t: 0, sortY: 0, chosen: false, fade: 0, pickT: 0, armed: false });
export const gates = [mk(), mk()];
let picked = null;

export function placeGates(cx, cy) {
  const ids = [...ROUTE_IDS].sort(() => Math.random() - 0.5).slice(0, 2);
  gates.forEach((g, i) => {
    Object.assign(g, mk(), { on: true, id: ids[i], x: cx + (i ? 1 : -1) * PORTAL.gap / 2, y: cy, sortY: cy, t: i * 0.6 });
    sparkles(g.x, g.y - 80, 5, 180);
  });
  picked = null;
  return ids;
}
export function clearGates() { for (const g of gates) g.on = false; picked = null; }

// Devuelve el id del portal elegido en este cuadro (solo una vez)
export function updateGates(dt) {
  let now = null;
  for (const g of gates) {
    if (!g.on) continue;
    g.t += dt;
    if (g.chosen) { g.pickT += dt; if (g.pickT > 1.2) g.on = false; }
    else if (picked) { g.fade += dt; if (g.fade > 0.6) g.on = false; }
    else if (!player.dead) {
      const d = Math.hypot(player.x - g.x, (player.y - g.y) * 1.4);
      if (!g.armed) { if (d > PORTAL.pickR + 30) g.armed = true; }
      else if (d < PORTAL.pickR) { g.chosen = true; picked = g.id; now = g.id; }
    }
  }
  return now;
}

// Modificadores de la ruta activa (se reemplazan en cada elección). Las pasivas de gelatina se suman.
export function applyRoute(id) {
  const R = ROUTES[id] || {};
  mods.react = R.react || 1;
  mods.minEpic = id === 'alquimia';
  mods.ess = R.ess || 1;
  mods.heart = R.heart || 1;
  mods.prismPts = pas.prismPts() + (R.prismPts || 0);
  mods.elite = R.elite || 0;
  setInkRate(R.ink || 1);
  const g = gates.find((q) => q.id === id) || player;
  for (const c of RAINBOW) burst(g.x, g.y - 80, c, 4, 300, { size: 5, life: 0.7 });
  burst(g.x, g.y - 80, '#ffffff', 1, 0, { kind: 2, size: 140, life: 0.45 });
  haptic([20, 30, 50]);
  sfxFanfare(true);
  if (R.heal) {
    const h = Math.round(player.maxHp * R.heal);
    player.hp = Math.min(player.maxHp, player.hp + h);
    burst(player.x, player.y - player.r, '#4AE3B5', 12, 220, { size: 5, up: 90 });
    shoutText(player.x, player.y - player.r * 2.3, `+${h} PV`, '#FFFFFF', '#2FBF93');
    sfxHeal();
  }
}

// ---------- Dibujo ----------
export function drawGateShadow(ctx, g) { if (g.on) floorShadow(ctx, g.x, g.y, 56, 15); }

export function drawGate(ctx, g) {
  const R = ROUTES[g.id];
  if (!g.on || !R) return;
  const alpha = g.chosen ? Math.max(0, 1 - Math.max(0, g.pickT - 0.4) * 1.6) : Math.max(0, 1 - g.fade * 1.8);
  if (alpha <= 0) return;
  const t = g.t, x = g.x, y = g.y;
  ctx.save();
  ctx.globalAlpha = alpha * (0.35 + 0.2 * Math.sin(t * 4));
  ctx.fillStyle = R.color;
  ctx.beginPath(); ctx.ellipse(x, y, PORTAL.pickR * 1.2, PORTAL.pickR * 0.45, 0, 0, TAU); ctx.fill();
  ctx.globalAlpha = alpha;
  const s = sprites[R.sprite];
  const grow = g.chosen ? 1 + Math.min(1, g.pickT * 2.5) * 0.15 : 1;
  const h = 175 * grow + Math.sin(t * 2.2) * 2;
  if (s) {
    const w = h * s.aspect;
    ctx.drawImage(s.cv, x - w / 2, y - h + 16, w, h);
  } else {
    // Arco procedural: marco grueso con remolino del color de la ruta
    const cy = y - h * 0.48, rx = h * 0.3, ry = h * 0.46;
    ctx.lineWidth = OUTLINE_W * 1.6; ctx.strokeStyle = OUT;
    ctx.fillStyle = R.color;
    ctx.beginPath(); ctx.ellipse(x, cy, rx, ry, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.ellipse(x, cy, rx * (0.75 - i * 0.22), ry * (0.75 - i * 0.22), t * (1.5 + i), 0, TAU * 0.6); ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.stroke();
    }
    ctx.font = '40px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
    ctx.fillText(R.icon, x, cy);
  }
  if (!g.chosen && !picked) label(ctx, R, x, y + 34);   // cartel en el piso: el banner de arriba nunca lo tapa
  ctx.restore();
}
export const gatePicked = () => picked;
