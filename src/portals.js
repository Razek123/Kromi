// Grietas de Tinta (portal-grieta.webp): giran suavemente en su plano con pulso de escala.
// Al purificarse quedan cerradas en una flor arcoíris (procedural, estilo caricatura).
import { TUNING, COLORS, RAINBOW, OUTLINE_W } from './config.js';
import { TAU, rand, pick } from './utils/math.js';
import { sprites, silhouette } from './assets.js';
import { zones, plaza } from './world.js';
import { addWallH, addWallV } from './walls.js';
import { emit, sparkles } from './fx.js';
import { OUT, floorShadow, sparklePath } from './render/toon.js';

export const portals = [];
const PORTAL_W = 168, FLAT = 0.62;
const ZONE_IDX = [3, 2]; // zonas corruptas más cercanas a la plaza (este y oeste)

export function initPortals() {
  portals.length = 0;
  ZONE_IDX.forEach((zi, id) => {
    const z = zones[zi];
    const p = { id, x: z.x, y: z.y, zone: z, closed: false, t: rand(0, 10), bloom: 0, moteT: 0 };
    portals.push(p);
    // Recinto en "U" abierto hacia abajo: muro detrás y columnas de pilares a los lados
    addWallH(p.x, p.y - 96, 176);
    addWallV(p.x - 112, p.y - 84, p.y + 18);
    addWallV(p.x + 112, p.y - 84, p.y + 18);
  });
  // Portal Dorado del jefe: en la plaza, aparece cuando las 2 Grietas están purificadas
  portals.push({ id: 'boss', boss: true, active: false, x: plaza.x, y: plaza.y - 34, zone: null, closed: false, t: 0, bloom: 0, moteT: 0, appear: 0 });
}

export const bossPortal = () => portals.find((p) => p.boss);
export const riftPortals = () => portals.filter((p) => !p.boss);
// instant: al cargar partida (sin animación de aparición)
export function activateBossPortal(instant = false) {
  const p = bossPortal();
  if (!p || p.active) return p;
  p.active = true;
  p.appear = instant ? 1 : 0;
  return p;
}

export function nearPortal(pl) {
  for (const p of portals) {
    if (p.boss && (!p.active || p.appear < 1)) continue;
    if (!p.closed && Math.hypot(pl.x - p.x, pl.y - p.y) < TUNING.portalR) return p;
  }
  return null;
}

export function closePortal(p) {
  p.closed = true;
  p.bloom = 0;
}

export function updatePortals(dt) {
  for (const p of portals) {
    if (p.boss && !p.active) continue;
    if (p.boss) p.appear = Math.min(1, p.appear + dt * 0.8);
    p.t += dt;
    p.bloom = Math.min(1, p.bloom + dt * 1.6);
    p.moteT -= dt;
    if (p.moteT > 0) continue;
    if (!p.closed) { // motas de tinta que suben del vórtice
      p.moteT = 0.12;
      const a = rand(0, TAU), d = rand(10, PORTAL_W * 0.4);
      emit(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d * FLAT, p.boss ? pick(['#FFD23F', '#FF9F43', '#FFFFFF', '#9B5DE5']) : pick(['#3B2D54', '#9B5DE5', '#FF4FA3', '#29C5F6']),
        { vx: rand(-15, 15), vy: rand(-70, -35), life: rand(0.6, 1), size: rand(2.5, 4.5), drag: 1 });
    } else { // destellos ocasionales sobre la flor
      p.moteT = 0.45;
      sparkles(p.x + rand(-40, 40), p.y + rand(-26, 18), 1, 40);
    }
  }
}

// Capa de suelo (antes de las sombras y entidades): el portal es plano.
// Versión dorada del vórtice (se genera una vez): conserva el dibujo y lo tiñe de oro brillante.
let goldCv = null, goldSrc = null;
function goldSprite(s) {
  if (goldCv && goldSrc === s) return goldCv;
  const c = document.createElement('canvas');
  c.width = s.cv.width; c.height = s.cv.height;
  const g = c.getContext('2d');
  g.drawImage(s.cv, 0, 0);
  g.globalCompositeOperation = 'screen';      // levanta los morados oscuros
  g.fillStyle = '#7A5A1A'; g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'color';       // tono/saturación dorados, luz del original
  g.fillStyle = '#FFB800'; g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(s.cv, 0, 0);
  goldCv = c; goldSrc = s;
  return c;
}

export function drawPortal(ctx, p) {
  if (p.boss && !p.active) return;
  if (p.closed) { drawFlower(ctx, p); return; }
  const s = sprites.portal;
  const app = p.boss ? 1 - Math.pow(1 - p.appear, 3) : 1;
  const pulse = (1 + 0.05 * Math.sin(p.t * 3.2)) * app * (p.boss ? 1.25 : 1);
  ctx.save();
  ctx.translate(p.x, p.y);
  if (p.boss) { // rayos dorados que giran detrás del vórtice
    ctx.save();
    ctx.scale(1, FLAT);
    ctx.rotate(-p.t * 0.4);
    ctx.globalAlpha = 0.35 * app;
    ctx.fillStyle = COLORS.gold;
    for (let i = 0; i < 10; i++) { ctx.rotate(TAU / 10); ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(14, 0); ctx.lineTo(0, PORTAL_W * 0.95 * app); ctx.closePath(); ctx.fill(); }
    ctx.restore();
  }
  if (s) {
    // Gira "en su plano": se des-aplasta a círculo, se rota y se vuelve a aplastar
    ctx.scale(pulse, pulse * FLAT);
    ctx.rotate(p.t * (p.boss ? -0.8 : 0.55));
    const w = PORTAL_W;
    ctx.drawImage(p.boss ? goldSprite(s) : s.cv, -w / 2, -w / 2, w, w);
    if (p.boss) { ctx.globalAlpha = 0.2 + 0.12 * Math.sin(p.t * 4); ctx.drawImage(silhouette(s, '#FFF1B0'), -w / 2, -w / 2, w, w); ctx.globalAlpha = 1; }
  } else {
    ctx.scale(pulse, pulse * FLAT);
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = (p.boss ? ['#7A4A00', '#C98A1B', '#FFD23F', '#7A4A00'] : ['#2A1F3D', '#3B2D54', '#6A3FA0', '#2A1F3D'])[i];
      ctx.beginPath(); ctx.arc(0, 0, (PORTAL_W / 2) * (1 - i * 0.22), 0, TAU); ctx.fill();
    }
    ctx.lineWidth = OUTLINE_W * 1.5; ctx.strokeStyle = '#FF4FA3';
    ctx.beginPath(); ctx.arc(0, 0, PORTAL_W / 2, p.t, p.t + 4.5); ctx.stroke();
  }
  ctx.restore();
}

function drawFlower(ctx, p) {
  const k = 1 - Math.pow(1 - p.bloom, 3);
  const sway = Math.sin(p.t * 1.6) * 0.06;
  floorShadow(ctx, p.x, p.y + 6, 74 * k, 22 * k);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(k, k * 0.78);
  ctx.rotate(sway);
  ctx.lineWidth = OUTLINE_W; ctx.strokeStyle = OUT; ctx.lineJoin = 'round';
  // Pétalos arcoíris
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + p.t * 0.2;
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.ellipse(0, -44, 22, 36, 0, 0, TAU);
    ctx.fillStyle = p.boss ? ['#FFD23F', '#FFB627', '#FFE27A'][i % 3] : RAINBOW[i]; ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.ellipse(-6, -56, 6, 12, -0.3, 0, TAU); ctx.fill();
    ctx.restore();
  }
  // Centro dorado con brillo
  ctx.beginPath(); ctx.arc(0, 0, 26, 0, TAU);
  ctx.fillStyle = COLORS.gold; ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#FF9F43';
  ctx.beginPath(); ctx.arc(4, 5, 17, 0.2, Math.PI * 0.9); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.ellipse(-8, -9, 7, 4, -0.6, 0, TAU); ctx.fill();
  ctx.restore();
  const tw = Math.max(0, Math.sin(p.t * 2.4));
  if (tw > 0.05) { sparklePath(ctx, p.x + 46, p.y - 46, 9 * tw); ctx.fillStyle = '#ffffff'; ctx.fill(); }
}
