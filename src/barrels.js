// Barriles destructibles y sus recompensas (Mapa, Grietas, Asalto y Abismo).
// Un barril es un prop 'barrel' con vida: los disparos de Kromi lo dañan y el Dash lo rompe de golpe.
// Al romperse muestra el sprite roto 0,25 s (astillas + pintura derramada), deja manchas y suelta:
//   25 % Corazón de Gelatina (+25 % de vida) · 40 % Cristal de Esencia (+5) · 35 % Astillas de pintura
//   (recarga instantánea de un color al azar).
import { diff } from './difficulty.js';
import { chestEss } from './customization.js';
import { PIGMENTS, PIGMENT_KEYS, RAINBOW, OUTLINE_W } from './config.js';
import { props, makeProp, hitsProp } from './props.js';
import { hitsWall } from './walls.js';
import { area } from './world.js';
import { spawnPoint, breakSpots } from './arenaLayouts.js';
import { player, refillPigment } from './player.js';
import { dropCoins } from './loot.js';
import { burst, splash, sparkles, haptic, hitStop } from './fx.js';
import { addShake } from './camera.js';
import { shoutText } from './reactions.js';
import { sprites, w3Props } from './assets.js';
import { OUT, floorShadow } from './render/toon.js';
import { sfxBarrelHit, sfxBarrelBreak, sfxHeal, sfxRefill } from './audio.js';
import { TAU, rand, pick } from './utils/math.js';
import { mods } from './blessings.js';

export const BARREL = { hp: 18, breakT: 0.25, heal: 0.25, essence: 5 };
export const DROPS = { heart: 0.25, essence: 0.40 };   // el resto (35 %): astillas de pintura
const WOOD = ['#8A5A35', '#B07A4A', '#5E3B22'];
const OBSIDIAN = ['#2A2740', '#4A496A', '#FFB82E'];
const GEODE = ['#BDEFFF', '#B79CFF', '#FFFFFF'];
// Rompibles exclusivos por mundo (Pulido Isaac): madera (M1) · Geoda de Cristal (M2) · Urna de Obsidiana (M3)
const SKIN = {
  wood: { s: ['barrelW', 'barrelWDmg', 'barrelWBroken'], chips: WOOD, k: [1, 1.03, 0.9] },
  geode: { s: ['geode', 'geodeDmg', 'geodeBroken'], chips: GEODE, k: [1.08, 1.03, 0.92] },
  urn: { s: ['urn', 'urnDmg', 'urnBroken'], chips: OBSIDIAN, k: [1, 1, 0.9] },
};
const chipsOf = (p) => (SKIN[p.skin] || SKIN.wood).chips;
const MAX_HEARTS = 8;

export const hearts = [];   // Corazones de Gelatina en el piso: { kind:'heart', x, y, z, vz, t, sortY }
let onDrop = null;          // main.js: misiones/estadísticas (tipo de recompensa)
export function setBarrelHook(fn) { onDrop = fn; }

// Vida inicial de un barril (se asigna perezosamente: los props del mapa ya existen al cargar)
const ensure = (p) => { if (p.hp === undefined) { p.hp = BARREL.hp; p.hitT = 0; p.breakT = 0; } return p; };

// Barril alcanzado por un círculo (x, y, r) en su base; null si no hay
export function barrelAt(x, y, r) {
  for (const p of props) {
    if (p.type !== 'barrel' || p.breakT > 0) continue;
    const dx = x - p.x, dy = y - p.colY, m = r + p.colR;
    if (dx * dx + dy * dy < m * m) return ensure(p);
  }
  return null;
}

export function barrelsInRadius(x, y, R, fn) {
  for (const p of props) {
    if (p.type !== 'barrel' || p.breakT > 0) continue;
    const dx = x - p.x, dy = y - p.colY;
    if (dx * dx + dy * dy < (R + p.colR) * (R + p.colR)) fn(ensure(p));
  }
}

export function damageBarrel(p, dmg, dirX = 0, dirY = 0) {
  ensure(p);
  if (p.breakT > 0) return;
  p.hp -= dmg;
  p.hitT = 0.18;
  p.kickX = dirX * 4; p.kickY = dirY * 2;
  if (p.hp <= 0) breakBarrel(p);
  else { sfxBarrelHit(p.skin); burst(p.x, p.y - p.h * 0.5, pick(chipsOf(p)), 3, 120, { size: 3, life: 0.25 }); if (p.skin === 'urn') burst(p.x, p.y - p.h * 0.45, '#FFB82E', 2, 90, { size: 3, life: 0.35, up: 40 }); }
}

// Barril de Obsidiana (solo Mundo 3): el cuadro "smashed" se ve un poco más antes de desvanecerse
const OBS_BREAK_T = 0.5;
const breakTime = (p) => (p.skin === 'urn' || p.skin === 'geode' ? OBS_BREAK_T : BARREL.breakT);

function breakBarrel(p) {
  p.breakT = p.breakDur = breakTime(p);
  p.colR = 0;           // ya no bloquea ni frena disparos
  const cx = p.x, cy = p.y - p.h * 0.45;
  // Astillas de madera + pintura de colores
  const chips = chipsOf(p);
  burst(cx, cy, chips[0], 8, 260, { size: 5, life: 0.5 });
  burst(cx, cy, chips[1], 6, 220, { size: 4, life: 0.45 });
  for (const c of RAINBOW) burst(cx, cy, c, 2, 200, { size: 4 });
  if (p.skin === 'geode') { burst(cx, cy, '#FFFFFF', 1, 0, { kind: 2, size: 90, life: 0.3 }); sparkles(cx, cy, 4, 200); burst(cx, cy, '#8FE3FF', 8, 320, { size: 4.5, life: 0.55, kind: 1 }); }
  if (p.skin === 'urn') { burst(cx, cy, '#FF7A1A', 8, 240, { size: 4, life: 0.6, up: 60 }); burst(cx, cy, '#120E1E', 10, 200, { size: 6, life: 0.7 }); }
  for (let i = 0; i < 5; i++) {
    const a = rand(0, TAU), d = rand(6, 34);
    splash(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d * 0.6, rand(10, 20), pick(RAINBOW));
  }
  addShake(0.15);
  haptic(15);
  sfxBarrelBreak(p.skin);
  reward(p);
}

function reward(p) {
  const r = Math.random();
  if (r < DROPS.heart * mods.heart) {
    if (hearts.length >= MAX_HEARTS) hearts.shift();
    hearts.push({ kind: 'heart', x: p.x, y: p.y + 4, z: 10, vz: 260, t: 0, sortY: p.y + 4 });
    onDrop?.('heart');
  } else if (r < DROPS.heart + DROPS.essence) {
    dropCoins(p.x, p.y - 10, 1, false, chestEss(BARREL.essence));   // + Rey de Cromalia
    onDrop?.('essence');
  } else {
    // Astillas de pintura: un color al azar se llena al instante
    const k = pick(PIGMENT_KEYS), c = PIGMENTS[k].color;
    refillPigment(k);
    shoutText(player.x, player.y - player.r * 2.3, '¡' + PIGMENTS[k].name.toUpperCase() + ' LLENO!', '#FFFFFF', c);
    burst(player.x, player.y, c, 10, 200, { size: 4 });
    sfxRefill();
    onDrop?.('paint');
  }
}

// El Dash atraviesa barriles: se rompen al instante
function dashBreak(pl) {
  if (!(pl.dashT > 0)) return;
  for (const p of props) {
    if (p.type !== 'barrel' || p.breakT > 0) continue;
    const dx = pl.x - p.x, dy = pl.y - p.colY, m = pl.r + p.colR + 6;
    if (dx * dx + dy * dy < m * m) { ensure(p); p.hp = 0; breakBarrel(p); hitStop(0.03); }
  }
}

export function updateBarrels(dt, pl) {
  dashBreak(pl);
  for (let i = props.length - 1; i >= 0; i--) {
    const p = props[i];
    if (p.type !== 'barrel' || p.hp === undefined) continue;
    if (p.hitT > 0) p.hitT -= dt;
    if (p.breakT > 0) { p.breakT -= dt; if (p.breakT <= 0) props.splice(i, 1); }
  }
  // Corazones: saltito, flotan, se imantan y curan al tocarlos
  for (let i = hearts.length - 1; i >= 0; i--) {
    const h = hearts[i];
    h.t += dt;
    h.vz -= 900 * dt; h.z += h.vz * dt;
    if (h.z <= 0) { h.z = 0; h.vz = Math.abs(h.vz) > 60 ? -h.vz * 0.4 : 0; }
    if (pl.dead) continue;
    const dx = pl.x - h.x, dy = pl.y - h.y, d = Math.hypot(dx, dy) || 1;
    if (d < 70 && h.t > 0.3) { const k = Math.min(1, dt * 9); h.x += dx * k; h.y += dy * k; h.sortY = h.y; }
    if (d < pl.r + 12 && h.t > 0.3) { collectHeart(pl, h); hearts.splice(i, 1); }
  }
}

function collectHeart(pl, h) {
  const add = Math.round(pl.maxHp * BARREL.heal * diff.heal);
  pl.hp = Math.min(pl.maxHp, pl.hp + add);
  shoutText(pl.x, pl.y - pl.r * 2.3, `+${add} PV`, '#FFFFFF', '#2FBF93');
  burst(pl.x, pl.y, '#ffffff', 1, 0, { kind: 2, size: 60, life: 0.35 });
  burst(pl.x, pl.y, '#4AE3B5', 12, 200, { size: 4.5 });
  sparkles(pl.x, pl.y, 4, 180);
  haptic([10, 30, 10]);
  sfxHeal();
}

export function clearHearts() { hearts.length = 0; }

// Coloca n rompibles en la arena (lejos de Kromi, muros y otros props). skin: 'wood' (M1) · 'geode' (M2) · 'urn' (M3)
// Zona prohibida: la franja del Muro Norte (ahí se empotran las puertas) y el punto de aparición de Kromi.
export function spawnArenaBarrels(n, skin = 'wood', spots = breakSpots()) {
  const M = area.wall + 80, top = area.wall + 210, sp = spawnPoint(), sx = sp.x, sy = sp.y;
  let placed = 0;
  // Primero, las esquinas que pide la formación (p. ej. Diagonal): rompibles en rincones opuestos
  for (const [x, y] of spots) {
    if (placed >= n) break;
    if (Math.hypot(x - player.x, y - player.y) < 150 || hitsWall(x, y, 30) || hitsProp(x, y, 40)) continue;
    const b = ensure(makeProp('barrel', x, y, rand(0.95, 1.1)));
    b.skin = SKIN[skin] ? skin : 'wood';
    props.push(b);
    placed++;
  }
  for (let i = 0; i < 80 && placed < n; i++) {
    const x = rand(M, area.w - M), y = rand(top, area.h - M);
    if (Math.hypot(x - player.x, y - player.y) < 180 || Math.hypot(x - sx, y - sy) < 200) continue;
    if (hitsWall(x, y, 50) || hitsProp(x, y, 46)) continue;
    // en grupitos de 1–3 para que se lean como "decorado" y no como obstáculos sueltos
    const k = Math.min(n - placed, 1 + ((Math.random() * 3) | 0));
    for (let j = 0; j < k; j++) {
      const px = x + (j - (k - 1) / 2) * 44 + rand(-5, 5), py = y + (j % 2) * 20;
      if (py < top || hitsWall(px, py, 30) || hitsProp(px, py, 26) || Math.hypot(px - sx, py - sy) < 200) continue;
      const b = ensure(makeProp('barrel', px, py, rand(0.95, 1.1)));
      b.skin = SKIN[skin] ? skin : 'wood';
      props.push(b);
      placed++;
    }
  }
  return placed;
}

// ---------- Dibujo ----------
// Barril: tiembla al recibir daño; al romperse cambia al sprite roto con un "pop" y se desvanece
// Barril de Obsidiana: intacto → agrietado tras el primer golpe → destrozado al romperse (suelta la cura)
function drawObsidianBarrel(ctx, p) {
  const B = w3Props?.obsidian_barrel;
  if (!B?.intact) return false;
  const broken = p.breakT > 0, dur = p.breakDur || OBS_BREAK_T;
  const f = broken ? B.smashed || B.cracked : p.hp < BARREL.hp ? B.cracked || B.intact : B.intact;
  const k = (p.w * 0.95) / B.intact.bw;
  let ox = 0, sc = 1;
  if (p.hitT > 0) ox = Math.sin(p.hitT * 90) * 3 * (p.hitT / 0.18) + (p.kickX || 0) * (p.hitT / 0.18);
  ctx.save();
  if (broken) {
    const u = 1 - p.breakT / dur;
    sc = 1 + 0.15 * Math.sin(Math.min(1, u * 2.5) * Math.PI);
    ctx.globalAlpha = u < 0.5 ? 1 : 1 - (u - 0.5) / 0.5;
  }
  ctx.translate(p.x + ox, p.y);
  ctx.scale(sc * k, sc * k);
  ctx.drawImage(f.cv, -f.ax, -f.ay);
  ctx.restore();
  return true;
}

// Rompible con sus 3 estados ilustrados: intacto → dañado (tras el primer golpe) → roto (pop y se desvanece)
function drawSkinned(ctx, p) {
  const S = SKIN[p.skin || 'wood'], broken = p.breakT > 0, st = broken ? 2 : p.hp < BARREL.hp ? 1 : 0;
  const s = sprites[S.s[st]] || sprites[S.s[0]];
  if (!s) return false;
  let ox = 0, sc = 1;
  if (p.hitT > 0) ox = Math.sin(p.hitT * 90) * 3 * (p.hitT / 0.18) + (p.kickX || 0) * (p.hitT / 0.18);
  ctx.save();
  if (broken) {
    const D = p.breakDur || BARREL.breakT, u = 1 - p.breakT / D;
    sc = 1 + 0.15 * Math.sin(Math.min(1, u * 2.5) * Math.PI);
    ctx.globalAlpha = u < 0.5 ? 1 : 1 - (u - 0.5) / 0.5;
  }
  const H = p.w * 1.18 * S.k[st], W = H * s.aspect;
  ctx.translate(p.x + ox, p.y + 2);
  ctx.scale(sc, sc);
  ctx.drawImage(s.cv, -W / 2, -H, W, H);
  ctx.restore();
  return true;
}

export function drawBarrel(ctx, p) {
  if (drawSkinned(ctx, p)) return;
  if (p.skin === 'urn' && drawObsidianBarrel(ctx, p)) return;
  const broken = p.breakT > 0;
  const s = broken ? sprites.barrelBroken || sprites.barrel : sprites.barrel;
  ctx.save();
  let ox = 0, sc = 1;
  if (p.hitT > 0) ox = Math.sin(p.hitT * 90) * 3 * (p.hitT / 0.18) + (p.kickX || 0) * (p.hitT / 0.18);
  if (broken) { const D = p.breakDur || BARREL.breakT, k = 1 - p.breakT / D; sc = 1 + 0.18 * Math.sin(Math.min(1, k * 2) * Math.PI); ctx.globalAlpha = Math.min(1, (p.breakT / D) * 2.2); }
  ctx.translate(p.x + ox, p.y);
  ctx.scale(sc, sc);
  if (s) {
    const w = broken ? p.w * 1.25 : p.w, h = w / s.aspect;
    ctx.drawImage(s.cv, -w / 2, -h, w, h);
  } else drawBarrelFallback(ctx, p.w, p.h, broken);
  ctx.restore();
}

function drawBarrelFallback(c, w, h, broken) {
  const top = broken ? -h * 0.55 : -h;
  c.lineWidth = OUTLINE_W; c.strokeStyle = OUT; c.lineJoin = 'round';
  c.fillStyle = '#A66E3F';
  c.beginPath();
  if (c.roundRect) c.roundRect(-w * 0.45, top, w * 0.9, -top, w * 0.18); else c.rect(-w * 0.45, top, w * 0.9, -top);
  c.fill(); c.stroke();
  c.strokeStyle = '#4A4562'; c.lineWidth = 3;
  for (const f of broken ? [0.5] : [0.28, 0.72]) { const y = top * (1 - f); c.beginPath(); c.moveTo(-w * 0.45, y); c.lineTo(w * 0.45, y); c.stroke(); }
  if (broken) { c.fillStyle = '#FF4D6D'; c.beginPath(); c.ellipse(w * 0.2, -4, w * 0.3, 6, 0, 0, TAU); c.fill(); }
}

export function drawHeartShadow(ctx, h) { floorShadow(ctx, h.x, h.y, 13 - Math.min(6, h.z * 0.1), 4); }

export function drawHeart(ctx, h) {
  const bob = Math.sin(h.t * 4) * 3, y = h.y - 16 - h.z + bob, S = 30;
  const s = sprites.heart;
  ctx.save();
  ctx.translate(h.x, y);
  const pulse = 1 + 0.06 * Math.sin(h.t * 7);
  ctx.scale(pulse, pulse);
  if (s) ctx.drawImage(s.cv, -S / 2, -S / 2, S, S / s.aspect);
  else {
    ctx.fillStyle = '#4AE3B5'; ctx.strokeStyle = OUT; ctx.lineWidth = OUTLINE_W * 0.8;
    ctx.beginPath(); ctx.moveTo(0, 10);
    ctx.bezierCurveTo(-16, -2, -10, -16, 0, -7); ctx.bezierCurveTo(10, -16, 16, -2, 0, 10);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillRect(-2, -6, 4, 11); ctx.fillRect(-5.5, -2.5, 11, 4);
  }
  ctx.restore();
}
