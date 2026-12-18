// Compañero Activo (Campaña v1.0 · Parte 3): 1 compañero rescatado del Santuario acompaña a Kromi
// (save.companion). Flota junto a Kromi con sus cuadros animados, no estorba ni recibe daño y dispara
// su habilidad pasiva sola, con un destello y un pulso. No añade ningún botón al HUD.
//  1. Maestro Pincel    · 16 s · zona segura del color activo: +15 % de velocidad de disparo encima
//  2. Gemelos Gota      · 14 s · 2 gotas guiadas con color complementario (facilitan las Reacciones)
//  3. Flor Musical      · 20 s · nota curativa (+6 PV) o, con vida llena, limpia charcos cercanos
//  4. Búho de Cristal   · 18 s · pulso que frena 35 % los proyectiles enemigos cercanos (3 s)
//  5. Espíritu Prisma   · 15 s · +8 % del Rayo y la siguiente Reacción hace +20 % de daño
// Pools fijos: nada se crea por frame.
import { save, writeSave } from './storage.js';
import { PIGMENTS, PIGMENT_KEYS, RAINBOW, OUTLINE_W } from './config.js';
import { TAU, damp } from './utils/math.js';
import { player, addRainbowCharge } from './player.js';
import { damageEnemy, nearestEnemy } from './enemies.js';
import { cleanInkAt } from './inkpools.js';
import { slowInkNear } from './projectiles.js';
import { reactionOf, reactionUnlocked } from './alchemy.js';
import { colorUnlocked } from './palette.js';
import { burst, sparkles, damageNumber, haptic } from './fx.js';
import { shoutText } from './reactions.js';
import { npcAtlas, w3Props, NPC_FILES } from './assets.js';
import { OUT, floorShadow } from './render/toon.js';
import { sfxBuddy, sfxHeal } from './audio.js';

export const BUDDIES = {
  npc_brush_elder: { name: 'Maestro Pincel', every: 16, c: '#C98B4E', short: 'Zona de pintura: +15 % de disparo', icon: 'brush', role: 'Ataque',
    desc: 'Pinta una zona del color activo bajo Kromi durante 6 s: dentro de ella disparas un 15 % más rápido.' },
  npc_mini_slimes: { name: 'Gemelos Gota', every: 14, c: '#29C5F6', short: '2 gotas guiadas de color complementario', icon: 'drop', role: 'Pintura',
    desc: 'Lanza 2 gotas guiadas a los enemigos más cercanos (8 de daño) con el color que reacciona con su marca: Reacciones más fáciles.' },
  npc_prism_flower: { name: 'Flor Musical', every: 20, c: '#FFD23F', short: 'Nota curativa +6 PV o limpia charcos', icon: 'note', role: 'Curación',
    desc: 'Toca una nota que cura +6 PV; si tienes la vida llena, limpia los charcos de tinta cercanos.' },
  npc_crystal_owl: { name: 'Búho de Cristal', every: 18, c: '#BDEFFF', short: 'Frena 35 % los proyectiles cercanos', icon: 'owl', role: 'Defensa',
    desc: 'Cronopulso: frena un 35 % los proyectiles de tinta enemigos que estén cerca de Kromi.' },
  npc_prism_spirit: { name: 'Espíritu Prisma', every: 15, c: '#9BF3E0', short: '+8 % Rayo y +20 % a la siguiente Reacción', icon: 'sparkle', role: 'Soporte',
    desc: 'Carga +8 % de la barra del Rayo y tu siguiente Reacción hace +20 % de daño.' },
};
// Color de la etiqueta de rol (selector de compañeros)
export const ROLE_COLOR = { Ataque: '#FF4D6D', Pintura: '#29C5F6', 'Curación': '#2FBF93', Defensa: '#5B8DEF', Soporte: '#9B5DE5' };
export const BUDDY_IDS = Object.keys(BUDDIES);
const ZONE = { r: 96, life: 6, fire: 0.85 };   // fire: multiplica el enfriamiento del disparo (≈ +15 % de cadencia)
const DROP = { speed: 620, dmg: 8 };
const OWL = { r: 280, k: 0.65 };

// Compañeros que se pueden equipar (rescatados; el Espíritu Prisma solo tras vencer a Lord Monocromo)
export const equippable = () => BUDDY_IDS.filter((id) => save.rescued.includes(id));   // (el Espíritu solo entra en rescued al vencer a Lord o por DEV)
export const equipped = () => (save.companion && equippable().includes(save.companion) ? save.companion : '');
export function equipBuddy(id) {
  save.companion = id && equippable().includes(id) ? id : '';
  writeSave();
  return save.companion;
}
// Selector compacto del Mapa: siguiente compañero (ninguno → 1 → 2 → … → ninguno)
export function cycleBuddy() {
  const list = ['', ...equippable()], i = list.indexOf(equipped());
  return equipBuddy(list[(i + 1) % list.length]);
}
export const buddyImg = (id) => NPC_FILES[id] || '';

// ---------- Estado en combate ----------
const B = { id: '', x: 0, y: 0, t: 0, flash: 0, pulse: 0, face: 1, at: 0, boost: 1, sp: 0 };
const zone = { on: false, x: 0, y: 0, t: 0, c: '#ffffff' };
const drops = Array.from({ length: 2 }, () => ({ on: false, x: 0, y: 0, e: null, col: 'red', t: 0 }));

// Al empezar una incursión: el compañero arranca a mitad de su primera recarga
export function resetBuddy() {
  B.id = equipped(); B.t = B.id ? BUDDIES[B.id].every * 0.5 : 0; B.flash = 0; B.pulse = 0; B.boost = 1;
  B.x = player.x - 50; B.y = player.y - 30;
  zone.on = false;
  for (const d of drops) d.on = false;
}
export const buddyOn = () => !!B.id;
// Maestro Pincel: multiplicador del enfriamiento del disparo (player.js)
export const buddyFireMul = () => (zone.on && Math.hypot(player.x - zone.x, (player.y - zone.y) * 1.6) < ZONE.r ? ZONE.fire : 1);
// Espíritu Prisma: +20 % a la siguiente Reacción (reactions.js lo consume al detonar)
export function reactBoost() { const k = B.boost; B.boost = 1; return k; }

// combat: hay enemigos activos (las habilidades solo cuentan en pelea)
export function updateBuddy(dt, combat) {
  if (!B.id) return;
  const p = player;
  B.at += dt;
  B.flash = Math.max(0, B.flash - dt * 2.5);
  if (B.pulse > 0) B.pulse = Math.min(1.01, B.pulse + dt * 2.4);
  if (B.pulse > 1) B.pulse = 0;
  // Flota detrás de Kromi (del lado contrario a donde mira), suave, sin chocar con nada
  const side = -(p.facing || 1);
  B.face = p.facing || 1;
  const ox = B.x, oy = B.y;
  B.x = damp(B.x, p.x + side * (p.r + 34), 5, dt);
  B.y = damp(B.y, p.y - p.r * 0.9, 5, dt);
  B.sp = damp(B.sp, Math.hypot(B.x - ox, B.y - oy) / Math.max(dt, 1e-4), 8, dt);   // velocidad (anima el vuelo)
  if (zone.on && (zone.t -= dt) <= 0) zone.on = false;
  updateDrops(dt);
  if (p.dead || !combat) return;
  if ((B.t -= dt) > 0) return;
  B.t = BUDDIES[B.id].every;
  fire(B.id);
}

function fire(id) {
  const p = player, b = BUDDIES[id];
  B.flash = 1; B.pulse = 0.01;
  burst(B.x, B.y, b.c, 8, 180, { size: 4, life: 0.4 });
  sparkles(B.x, B.y, 3, 160);
  sfxBuddy(BUDDY_IDS.indexOf(id));
  if (id === 'npc_brush_elder') {
    const c = p.current ? PIGMENTS[p.current].color : RAINBOW[(Math.random() * RAINBOW.length) | 0];
    Object.assign(zone, { on: true, x: p.x, y: p.y + p.r * 0.55, t: ZONE.life, c });
    burst(zone.x, zone.y, c, 14, 240, { size: 5, life: 0.5 });
    shoutText(p.x, p.y - p.r * 2.4, '¡ZONA DE PINTURA!', '#FFFFFF', c);
  } else if (id === 'npc_mini_slimes') {
    let k = 0;
    for (const d of drops) {
      const t = nthNearest(k++);
      if (!t) break;
      Object.assign(d, { on: true, x: B.x, y: B.y, e: t, col: complement(t), t: 0 });
    }
  } else if (id === 'npc_prism_flower') {
    if (p.hp < p.maxHp) {
      const h = Math.min(6, p.maxHp - p.hp);
      p.hp += h;
      damageNumber(p.x, p.y - p.r * 2, Math.round(h), '#4AE3B5', false);
      burst(p.x, p.y - p.r, '#4AE3B5', 8, 160, { size: 4, up: 70 });
      shoutText(p.x, p.y - p.r * 2.6, '♪ +6 PV', '#FFFFFF', '#2FBF93');
      sfxHeal();
    } else if (cleanInkAt(p.x, p.y + p.r * 0.6, 220)) shoutText(p.x, p.y - p.r * 2.6, '♪ ¡LIMPIO!', '#FFFFFF', '#FFD23F');
  } else if (id === 'npc_crystal_owl') {
    const n = slowInkNear(p.x, p.y, OWL.r, OWL.k);
    burst(p.x, p.y, '#BDEFFF', 1, 0, { kind: 2, size: OWL.r * 2, life: 0.45 });
    burst(p.x, p.y, '#E6F8FF', 12, 300, { size: 4, life: 0.4 });
    if (n) shoutText(p.x, p.y - p.r * 2.6, '¡CRONOPULSO!', '#FFFFFF', '#5BB8E8');
  } else if (id === 'npc_prism_spirit') {
    addRainbowCharge(0.08);
    B.boost = 1.2;
    for (const c of RAINBOW) burst(p.x, p.y - p.r, c, 2, 200, { size: 4 });
    shoutText(p.x, p.y - p.r * 2.6, '+8 % RAYO', '#FFFFFF', '#9B5DE5');
  }
  haptic(8);
}

// k-ésimo enemigo vivo más cercano (0 o 1) sin asignar listas
function nthNearest(k) {
  const first = nearestEnemy(player.x, player.y, 640);
  if (k === 0 || !first) return first;
  return nearestEnemy(player.x, player.y, 640, first) || first;
}
// Color que reacciona con la marca del enemigo (o uno de la paleta si no tiene marca)
function complement(t) {
  if (t.mark && t.markT > 0) {
    for (const c of PIGMENT_KEYS) { const k = reactionOf(t.mark, c); if (c !== t.mark && k && reactionUnlocked(k) && colorUnlocked(c)) return c; }
  }
  // Solo colores ya desbloqueados y equipados en la Paleta (PIGMENT_KEYS = los 3 equipados)
  let n = 0;
  for (const c of PIGMENT_KEYS) if (colorUnlocked(c)) n++;
  let i = (Math.random() * n) | 0;
  for (const c of PIGMENT_KEYS) if (colorUnlocked(c) && i-- === 0) return c;
  return 'red';
}
function updateDrops(dt) {
  for (const d of drops) {
    if (!d.on) continue;
    d.t += dt;
    const e = d.e;
    if (!e?.alive || d.t > 2.5) { d.on = false; continue; }
    const dx = e.x - d.x, dy = e.y - e.r * 0.5 - d.y, dist = Math.hypot(dx, dy) || 1, sp = DROP.speed * dt;
    if (dist <= sp + e.r * 0.6) {
      d.on = false;
      damageEnemy(e, DROP.dmg, dx / dist, dy / dist, { elem: d.col, knock: 40, color: PIGMENTS[d.col].color });
      burst(e.x, e.y - e.r * 0.4, PIGMENTS[d.col].color, 8, 180, { size: 4, life: 0.35 });
      continue;
    }
    d.x += (dx / dist) * sp; d.y += (dy / dist) * sp - Math.sin(d.t * 9) * 40 * dt;
  }
}

export function clearBuddy() { zone.on = false; for (const d of drops) d.on = false; B.id = ''; }

// ---------- Dibujo ----------
// Capa de suelo: zona de pintura del Maestro Pincel
export function drawBuddyGround(ctx, time) {
  if (!zone.on) return;
  const a = Math.min(1, zone.t * 2, (ZONE.life - zone.t) * 4);
  ctx.save();
  ctx.translate(zone.x, zone.y);
  ctx.scale(1, 0.62);
  ctx.globalAlpha = 0.28 * a; ctx.fillStyle = zone.c;
  ctx.beginPath(); ctx.arc(0, 0, ZONE.r, 0, TAU); ctx.fill();
  ctx.globalAlpha = 0.85 * a; ctx.lineWidth = 5; ctx.strokeStyle = zone.c;
  ctx.setLineDash([14, 10]); ctx.lineDashOffset = -time * 40;
  ctx.beginPath(); ctx.arc(0, 0, ZONE.r, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  ctx.restore();
}

// Sobre las entidades: el compañero (cuadro «breathe» del atlas, «celebrate» al disparar) y sus gotas
export function drawBuddy(ctx) {
  if (!B.id) return;
  for (const d of drops) {
    if (!d.on) continue;
    ctx.beginPath(); ctx.arc(d.x, d.y, 8, 0, TAU);
    ctx.fillStyle = PIGMENTS[d.col].color; ctx.fill();
    ctx.lineWidth = OUTLINE_W * 0.7; ctx.strokeStyle = OUT; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.arc(d.x - 2.5, d.y - 3, 2.5, 0, TAU); ctx.fill();
  }
  const b = BUDDIES[B.id], bob = Math.sin(B.at * 2.6) * 5, H = 46;
  const x = B.x, y = B.y + bob;
  floorShadow(ctx, x, B.y + 42, H * 0.3, H * 0.08);
  // Indicador de recarga: arco fino bajo el compañero
  const k = 1 - Math.max(0, B.t) / b.every;
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(35,33,54,0.35)';
  ctx.beginPath(); ctx.ellipse(x, B.y + 42, 16, 6, 0, 0, TAU); ctx.stroke();
  ctx.strokeStyle = b.c;
  ctx.beginPath(); ctx.ellipse(x, B.y + 42, 16, 6, 0, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.stroke();
  // Pulso al usar la habilidad
  if (B.pulse > 0) {
    ctx.globalAlpha = 1 - B.pulse; ctx.lineWidth = 4; ctx.strokeStyle = b.c;
    ctx.beginPath(); ctx.arc(x, y - H * 0.5, 14 + B.pulse * 60, 0, TAU); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  const fr = frame(B.id, B.flash > 0.4);
  if (fr) {
    const s = H / fr.ref.h;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.drawImage(fr.f.cv, -fr.f.ax, -fr.f.ay, fr.f.w, fr.f.h);
    ctx.restore();
  } else {
    ctx.beginPath(); ctx.ellipse(x, y - H * 0.45, H * 0.36, H * 0.4, 0, 0, TAU);
    ctx.fillStyle = b.c; ctx.fill(); ctx.lineWidth = OUTLINE_W; ctx.strokeStyle = OUT; ctx.stroke();
  }
  if (B.flash > 0) {   // destello
    ctx.globalAlpha = B.flash * 0.7; ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x, y - H * 0.5, H * 0.5 * (1.4 - B.flash * 0.4), 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
  }
}
const F = { f: null, ref: null };
function frame(id, cel) {
  if (id === 'npc_prism_spirit') {
    const P = w3Props?.npc_prism_spirit;
    if (!P?.idle) return null;
    F.f = cel ? P.celebrate || P.idle : P.idle; F.ref = P.idle;
    return F;
  }
  const A = npcAtlas?.[id];
  if (!A?.breathe) return null;
  F.ref = A.breathe[0];
  if (cel && A.celebrate?.[0]) { F.f = A.celebrate[0]; return F; }
  // Ciclo real de animación: al seguir a Kromi alterna despegue y salto (~7 cuadros/s); quieto respira
  // y de vez en cuando saluda. Cada estado del atlas tiene un cuadro.
  if (B.sp > 60) { const k = ((B.at * 7) | 0) % 4; F.f = (k === 1 ? A.takeoff?.[0] : k === 2 ? A.hop?.[0] : k === 3 ? A.takeoff?.[0] : null) || A.breathe[0]; }
  else { const c = B.at % 6; F.f = (c > 5.2 && A.wave?.[0]) || (c > 2.6 && c < 2.9 && A.hop?.[0]) || A.breathe[0]; }
  return F;
}
