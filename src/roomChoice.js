// v1.0 Campaña Parte 2 — Bifurcación roguelite de 2 puertas entre salas + minimapa de etapa.
// Pulido Isaac: al despejar una sala intermedia, 2 arcos se empotran en el MURO NORTE (izquierda y derecha,
// simétricos) con solo una etiqueta corta: ALQUIMIA · FORJA · TESORO · ÉLITE (data/stages.js → DOORS). Kromi
// elige caminando hacia uno y entra hacia el norte; antes de la sala final aparece 1 sola Puerta Monumental. Sala de Tesoro: cofres de Esencia que se abren al tocarlos.
// Minimapa: ● — ● — ◉ — ○ — 👑 arriba al centro 2.5 s al cambiar de sala (y en la Pausa).
import { svgIcon } from './ui/icons.js';
import { DOORS, FINAL_DOOR, DOOR_IDS, DOOR_REWARD } from './data/stages.js';
import { ROOM_INFO } from './data/rooms.js';
import { TAU } from './utils/math.js';
import { OUT, floorShadow } from './render/toon.js';
import { OUTLINE_W, RAINBOW } from './config.js';
import { sprites, spriteUrl, ADV_ICON, imgOr } from './assets.js';
import { player } from './player.js';
import { burst, sparkles, haptic } from './fx.js';
import { dropCoins } from './loot.js';
import { addShake } from './camera.js';
import { sfxFanfare, sfxChest } from './audio.js';
import { safeRowY } from './arenaLayouts.js';
import { area, floorPt } from './world.js';
import { OPEN_ARENA } from './data/biomes.js';

const PICK_R = 66;
// Arcos del Muro Norte: la base queda dentro de la sala, el arco sube sobre el muro (camera.js encuadra ese margen)
// base: el pie del arco se ancla al borde interior del muro ilustrado (area.wall), compartido por los 3 Mundos
export const ARCH = { h: 138, base: 36, gap: 250, top: 36 };
const ARCH_SPR = { alchemy: 'archAlchemy', forge: 'archForge', treasure: 'archTreasure', elite: 'archElite' };
const FINAL_TAG = { boss: 'JEFE', miniboss: 'MINI-JEFE', intense: 'DESAFÍO' };
const mk = () => ({ kind: 'door', on: false, id: '', final: '', x: 0, y: 0, t: 0, sortY: 0, chosen: false, fade: 0, pickT: 0, armed: false });
export const doors = [mk(), mk()];
let picked = null;

// Elige 2 tipos distintos por peso (sin repetir Tesoro dos salas seguidas)
export function rollDoors(weights, last) {
  const pool = DOOR_IDS.filter((id) => !(id === 'treasure' && last === 'treasure'));
  const out = [];
  while (out.length < 2 && pool.length) {
    let tot = 0;
    for (const id of pool) tot += weights[id] || 1;
    let r = Math.random() * tot, k = 0;
    while (k < pool.length - 1 && (r -= weights[pool[k]] || 1) > 0) k++;
    out.push(pool.splice(k, 1)[0]);
  }
  return out;
}

// ids: 2 tipos de puerta, o [] con final = tipo de la sala final (Puerta Monumental)
export function placeDoors(ids, final = '') {
  // Arena abierta 21:9: cada portal se ancla a un balcón norte del panorama; el disparador queda al pie de sus escaleras
  const pts = (final ? [OPEN_ARENA.final] : OPEN_ARENA.balconies).map(([fx, fy]) => floorPt(fx, fy));
  const y = area.wall + 26;
  doors.forEach((d, i) => {
    const P = pts[i];
    if (!P) { d.on = false; return; }
    const x = Math.round(P.x), ay = Math.round(P.y) + ARCH.base;
    Object.assign(d, mk(), { on: true, id: final ? '' : ids[i], final, x, y, ax: x, ay, sortY: ay - 30, t: i * 0.6, rise: 0 });
    sparkles(d.x, ay - 70, 5, 180);
  });
  picked = null;
}
export function clearDoors() { for (const d of doors) d.on = false; picked = null; }

// Devuelve la puerta elegida en este cuadro (una sola vez): id del tipo, o 'final'
export function updateDoors(dt) {
  let now = null;
  for (const d of doors) {
    if (!d.on) continue;
    d.t += dt;
    d.rise = Math.min(1, d.rise + dt * 2.4);   // el arco «emerge» del muro
    if (d.chosen) { d.pickT += dt; if (d.pickT > 1.4) d.on = false; }
    else if (picked) { d.fade += dt; if (d.fade > 0.6) d.on = false; }
    else if (!player.dead) {
      const dist = Math.hypot(player.x - d.x, (player.y - d.y) * 1.4);
      if (!d.armed) { if (dist > PICK_R + 30) d.armed = true; }
      else if (dist < (d.final ? PICK_R * 1.25 : PICK_R)) { d.chosen = true; picked = d.final ? 'final' : d.id; now = picked; absorb(d); }
    }
    // Entrada: Kromi camina dentro del arco, hacia el norte
    if (d.chosen && d.pickT < 0.8) { player.x += (d.x - player.x) * Math.min(1, dt * 6); player.y += ((d.ay ?? d.y) - 34 - player.y) * Math.min(1, dt * 4); player.facing = 1; player.aimX = 0; player.aimY = -1; }
  }
  return now;
}
function absorb(d) {
  const c = d.final ? '#FFD23F' : DOORS[d.id].color;
  for (const col of RAINBOW) burst(d.ax ?? d.x, (d.ay ?? d.y) - 60, col, 3, 280, { size: 5, life: 0.7 });
  burst(d.ax ?? d.x, (d.ay ?? d.y) - 60, c, 14, 320, { size: 6, life: 0.8 });
  burst(d.ax ?? d.x, (d.ay ?? d.y) - 60, '#ffffff', 1, 0, { kind: 2, size: 160, life: 0.5 });
  addShake(0.3);
  haptic([20, 30, 60]);
  sfxFanfare(true);
}

// ---------- Sala de Tesoro: cofres de Esencia ----------
const chests = [];
export function placeTreasure(n = DOOR_REWARD.treasureChests) {
  chests.length = 0;
  const y = safeRowY() - 150, cx = area.w / 2;
  for (let i = 0; i < n; i++) chests.push({ kind: 'tchest', x: cx + (i - (n - 1) / 2) * 170, y: y + (i % 2 ? 26 : 0), sortY: 0, t: i * 0.4, open: 0, on: true });
  for (const c of chests) { c.sortY = c.y; sparkles(c.x, c.y - 30, 3, 140); }
}
export function clearTreasure() { chests.length = 0; }
export const treasureChests = chests;
export function updateTreasure(dt) {
  for (const c of chests) {
    c.t += dt;
    if (c.open > 0) { c.open += dt; if (c.open > 2.2) c.on = false; continue; }
    if (!player.dead && Math.hypot(player.x - c.x, (player.y - c.y) * 1.3) < 62) {
      c.open = 0.001;
      dropCoins(c.x, c.y - 30, DOOR_REWARD.chestCoins, true, 2);
      for (const col of RAINBOW) burst(c.x, c.y - 30, col, 2, 240, { size: 4.5 });
      sparkles(c.x, c.y - 40, 6, 220);
      haptic(25); sfxChest();
    }
  }
  for (let i = chests.length - 1; i >= 0; i--) if (!chests[i].on) chests.splice(i, 1);
}
export function drawTChestShadow(ctx, c) { floorShadow(ctx, c.x, c.y, 34, 10); }
export function drawTChest(ctx, c) {
  const s = sprites.chest, k = c.open > 0 ? Math.max(0, 1 - Math.max(0, c.open - 1.4) * 1.5) : 1;
  if (k <= 0) return;
  const bob = c.open > 0 ? 0 : Math.sin(c.t * 3) * 2;
  ctx.save();
  ctx.globalAlpha = k;
  if (c.open <= 0) {   // anillo dorado que invita a tocarlo
    ctx.globalAlpha = k * (0.3 + 0.2 * Math.sin(c.t * 4));
    ctx.fillStyle = '#FFD23F';
    ctx.beginPath(); ctx.ellipse(c.x, c.y, 46, 16, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = k;
  }
  if (s) {
    const h = 66 * (c.open > 0 ? 1 + 0.12 * Math.sin(Math.min(1, c.open * 4) * Math.PI) : 1), w = h * s.aspect;
    ctx.drawImage(s.cv, c.x - w / 2, c.y - h + 6 + bob, w, h);
  } else {
    ctx.lineWidth = OUTLINE_W; ctx.strokeStyle = OUT;
    ctx.fillStyle = '#B9733A'; ctx.beginPath(); ctx.roundRect(c.x - 30, c.y - 40 + bob, 60, 40, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#FFD23F'; ctx.beginPath(); ctx.roundRect(c.x - 7, c.y - 30 + bob, 14, 14, 3); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

// ---------- Dibujo de puertas (arcos del Muro Norte) ----------
export function drawDoorShadow(ctx, d) {
  if (!d.on) return;
  const D = d.final ? FINAL_DOOR[d.final] || FINAL_DOOR.boss : DOORS[d.id];
  ctx.save();   // resplandor del umbral en el piso (en vez de sombra: la puerta está en el muro)
  ctx.globalAlpha = (d.rise || 0) * (0.28 + 0.14 * Math.sin(d.t * 4)) * (d.chosen ? 1.6 : 1);
  ctx.fillStyle = D?.color || '#FFD23F';
  ctx.beginPath(); ctx.ellipse(d.x, d.y + 6, d.final ? 70 : 56, d.final ? 20 : 16, 0, 0, TAU); ctx.fill();
  ctx.restore();
}
export function drawDoor(ctx, d) {
  if (!d.on) return;
  const F = d.final ? FINAL_DOOR[d.final] || FINAL_DOOR.boss : null, D = F || DOORS[d.id];
  if (!D) return;
  const alpha = d.chosen ? Math.max(0, 1 - Math.max(0, d.pickT - 0.6) * 1.6) : Math.max(0, 1 - d.fade * 1.8);
  if (alpha <= 0) return;
  const big = d.final ? 1.18 : 1, rise = 1 - Math.pow(1 - (d.rise ?? 1), 3);
  const pulse = d.chosen ? 1 + Math.min(1, d.pickT * 2.5) * 0.08 : 1;
  const H = ARCH.h * big * pulse * (0.6 + 0.4 * rise), x = d.ax ?? d.x, y = (d.ay ?? d.y) + 4;
  const s = sprites[d.final ? 'archElite' : ARCH_SPR[d.id]];
  ctx.save();
  ctx.globalAlpha = alpha * rise;
  if (s) {
    const W = H * s.aspect;
    ctx.drawImage(s.cv, x - W / 2, y - H, W, H);
    if (d.chosen) {   // destello blanco al cruzar
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.max(0, 0.5 - d.pickT * 0.5);
      ctx.drawImage(s.cv, x - W / 2, y - H, W, H);
      ctx.globalCompositeOperation = 'source-over';
    }
  } else {
    // Respaldo: arco de piedra con luz del color de la puerta
    const Wd = H * 0.7, top = y - H;
    ctx.lineWidth = OUTLINE_W * 1.3; ctx.strokeStyle = OUT; ctx.fillStyle = '#5A4F7A';
    ctx.beginPath(); ctx.moveTo(x - Wd / 2, y); ctx.lineTo(x - Wd / 2, top + Wd / 2); ctx.arc(x, top + Wd / 2, Wd / 2, Math.PI, 0); ctx.lineTo(x + Wd / 2, y); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = D.color;
    ctx.beginPath(); ctx.moveTo(x - Wd * 0.36, y - 4); ctx.lineTo(x - Wd * 0.36, top + Wd / 2 + 6); ctx.arc(x, top + Wd / 2 + 6, Wd * 0.36, Math.PI, 0); ctx.lineTo(x + Wd * 0.36, y - 4); ctx.closePath(); ctx.fill();
  }
  if (!d.chosen && !picked && rise > 0.6) tag(ctx, d.final ? FINAL_TAG[d.final] || 'JEFE' : D.name.toUpperCase(), x, Math.max(y + 20, d.y - 2), D.color);
  ctx.restore();
}
// Etiqueta limpia bajo el arco: una sola palabra, tipografía pequeña con contorno (sin descripciones)
function tag(ctx, txt, x, y, c) {
  ctx.font = '900 15px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const w = ctx.measureText(txt).width + 20;
  ctx.fillStyle = 'rgba(35,33,54,0.82)';
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - 11, w, 22, 11); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = c; ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(txt, x, y + 1);
}

// ---------- Minimapa de la etapa ----------
// plan: tipos de sala ('?' = aún sin decidir) · at: sala actual · picks: { índice: id de puerta }
const NODE_ICON = { alchemy: ADV_ICON.doorAlchemy, forge: ADV_ICON.doorForge, treasure: ADV_ICON.doorTreasure, elite: ADV_ICON.doorElite };
export function stageMapHtml(plan, at, picks) {
  return plan.map((t, i) => {
    const st = i < at ? 'done' : i === at ? 'cur' : 'next';
    const last = i === plan.length - 1;
    let ic = '';
    if (last && (t === 'boss' || t === 'miniboss')) ic = imgOr(ADV_ICON.boss, svgIcon(t === 'boss' ? 'crown' : 'skull'));
    else if (picks[i] && NODE_ICON[picks[i]]) ic = `<img src="${spriteUrl(NODE_ICON[picks[i]])}" alt="">`;
    const title = t === '?' ? 'Por decidir' : (ROOM_INFO[t]?.name || '');
    return `${i ? '<i class="ln"></i>' : ''}<span class="sn ${st}${ic ? ' ic' : ''}${last ? ' fin' : ''}" title="${title}">${ic}</span>`;
  }).join('');
}
let mapEl = null, mapT = 0;
export function showStageMap(plan, at, picks, title, dur = 2.5) {
  if (!mapEl) { mapEl = document.createElement('div'); mapEl.id = 'stagemap'; document.body.appendChild(mapEl); }
  mapEl.innerHTML = `<small>${title}</small><div class="row">${stageMapHtml(plan, at, picks)}</div>`;
  mapEl.classList.add('show');
  mapT = dur;
}
export function tickStageMap(dt) {
  if (mapT > 0 && (mapT -= dt) <= 0) mapEl?.classList.remove('show');
}
export function hideStageMap() { mapT = 0; mapEl?.classList.remove('show'); }
