// Sala 3 — evento de Descanso: dos altares con una decisión rápida.
// Kromi camina hasta el que prefiera; el otro se apaga. Pares y textos en data/rooms.js.
//   Fuente Arcoíris (cura 60 %)       vs  Yunque Prisma (+1 nivel a una carta equipada)
//   Recarga Total (Rayo listo)         vs  Cofre Maldito (carta Prismática garantizada… y 2 Brutos)
import { diff } from './difficulty.js';
import { REST_PAIRS, REST_EVENTS, REST } from './data/rooms.js';
import { OUTLINE_W, RAINBOW } from './config.js';
import { TAU } from './utils/math.js';
import { OUT, floorShadow } from './render/toon.js';
import { sprites, w3Props } from './assets.js';
import { drawIcon } from './ui/icons.js';
import { player, addRainbowCharge } from './player.js';
import { run, rollCards, grantCard, canGrant, cardById, cardMax, CARDS, mods, skipEssence } from './blessings.js';
import { refillShield } from './shield.js';
import { DOOR_REWARD } from './data/stages.js';
import { burst, sparkles, haptic } from './fx.js';
import { addShake } from './camera.js';
import { shoutText } from './reactions.js';
import { sfxHeal, sfxFanfare, sfxRefill, sfxRoar, sfxChest } from './audio.js';

const mk = () => ({ kind: 'altar', on: false, id: '', x: 0, y: 0, t: 0, sortY: 0, chosen: false, fade: 0, pickT: 0, armed: false });
export const altars = [mk(), mk(), mk()];   // el 3.º solo en el Abismo: SALTAR (+Esencia)
let picked = null, skipEss = 0;

// forced: par fijo (Fortaleza de Obsidiana: Altar del Prisma Perdido)
// skip: Esencia del altar SALTAR (Abismo); 0 = sin él. Va centrado y más abajo que el par.
export function placeAltars(cx, cy, forced = null, skip = 0, skipY = cy + 150) {
  const pair = forced || REST_PAIRS[(Math.random() * REST_PAIRS.length) | 0];
  const flip = Math.random() < 0.5;   // al azar a qué lado queda cada uno
  altars.forEach((a, i) => {
    if (i === 2) {
      Object.assign(a, mk(), { on: skip > 0, id: 'skip', x: cx, y: skipY, sortY: skipY, t: 1.4 });
      if (skip > 0) sparkles(a.x, a.y - 60, 3, 140);
      return;
    }
    Object.assign(a, mk(), { on: true, id: pair[flip ? 1 - i : i], x: cx + (i ? 1 : -1) * REST.gap, y: cy, sortY: cy, t: i * 0.7 });
    sparkles(a.x, a.y - 60, 4, 160);
  });
  skipEss = skip;
  if (skip > 0) REST_EVENTS.skip.desc = `+${skip} Esencia · sin curar ni arriesgar`;
  picked = null;
  return pair;
}
export function clearAltars() { for (const a of altars) a.on = false; picked = null; }
export const restPicked = () => picked;

// Devuelve el id del altar elegido en este cuadro (solo una vez)
export function updateAltars(dt) {
  let now = null;
  for (const a of altars) {
    if (!a.on) continue;
    a.t += dt;
    if (a.chosen) a.pickT += dt;
    else if (picked) { a.fade += dt; if (a.fade > 0.6) a.on = false; }
    else if (!player.dead) {
      // Se arma cuando Kromi está fuera de su círculo (así no se elige solo si apareció encima)
      const d = Math.hypot(player.x - a.x, player.y - a.y);
      if (!a.armed) { if (d > REST.pickR + 24) a.armed = true; }
      else if (d < REST.pickR) { a.chosen = true; picked = a.id; now = a.id; }
    }
  }
  return now;
}

// ---------- Efectos ----------
// Altares de Carta Épica (Cofre Maldito, Carta de Obsidiana): la rareza NUNCA baja (el Dado conserva este filtro).
// Ranuras llenas → solo mejoras de nivel de cartas equipadas; si no hay ninguna posible, Esencia directa.
const EPIC_ROLL = { minRarity: 'epic', strict: true };
function epicOffer(top) {
  const cards = rollCards(3, EPIC_ROLL);
  if (!cards.length) {
    const ess = skipEssence() * 2;
    player.essence += ess;
    shoutText(player.x, top - 34, `SIN CARTAS ÉPICAS · +${ess} ESENCIA`, '#FFFFFF', '#9B5DE5');
  }
  return cards;
}
// Devuelve qué falta hacer en dungeon.js: { offer: cartas, brutes: n }
export function resolveRest(id) {
  const E = REST_EVENTS[id], a = altars.find((q) => q.id === id) || player;
  const top = player.y - player.r * 2.3;
  for (const c of RAINBOW) burst(a.x, a.y - 60, c, 4, 300, { size: 5, life: 0.7 });
  burst(a.x, a.y - 60, '#ffffff', 1, 0, { kind: 2, size: 120, life: 0.45 });
  haptic([20, 30, 50]);
  if (id === 'skip') {   // Abismo: salir del descanso sin curación ni riesgo
    player.essence += skipEss;
    burst(player.x, player.y - player.r, '#B9A6FF', 12, 220, { size: 5, up: 90 });
    shoutText(player.x, top, `SALTAR · +${skipEss} ESENCIA`, '#FFFFFF', '#9B5DE5');
    sfxChest();
    return {};
  }
  if (id === 'fountain') {
    const heal = Math.round(player.maxHp * E.heal * diff.heal);
    player.hp = Math.min(player.maxHp, player.hp + heal);
    burst(player.x, player.y - player.r, '#4AE3B5', 14, 220, { size: 5, up: 90 });
    shoutText(player.x, top, `+${heal} PV`, '#FFFFFF', '#2FBF93');
    sfxHeal();
    return {};
  }
  if (id === 'prism_heal') {   // Prisma Perdido: curación segura
    const heal = Math.round(player.maxHp * E.heal * diff.heal);
    player.hp = Math.min(player.maxHp, player.hp + heal);
    burst(player.x, player.y - player.r, '#7FE3FF', 16, 240, { size: 5, up: 90 });
    shoutText(player.x, top, `+${heal} PV`, '#FFFFFF', '#3CC8F4');
    sfxHeal();
    return {};
  }
  if (id === 'rush_heal') {   // Asalto de Jefes: curación del 40 %
    const heal = Math.round(player.maxHp * E.heal);
    player.hp = Math.min(player.maxHp, player.hp + heal);
    burst(player.x, player.y - player.r, '#4AE3B5', 14, 220, { size: 5, up: 90 });
    shoutText(player.x, top, `+${heal} PV`, '#FFFFFF', '#2FBF93');
    sfxHeal();
    return {};
  }
  if (id === 'obsidian_card' || id === 'rush_risk') {   // Carta Maldita de Obsidiana: carta Prismática a cambio de vida máxima
    const cost = Math.round(player.maxHp * E.hpCost);
    player.maxHp = Math.max(40, player.maxHp - cost);
    player.hp = Math.min(player.hp, player.maxHp);
    shoutText(player.x, top, `−${cost} VIDA MÁX.`, '#FFFFFF', '#C27A10');
    burst(player.x, player.y - player.r, '#161426', 18, 260, { size: 5.5 });
    burst(player.x, player.y - player.r, '#FFB82E', 10, 240, { size: 4.5 });
    const cards = epicOffer(top);
    addShake(0.4); sfxChest();
    return { offer: cards, roll: EPIC_ROLL };
  }
  // v1.0 Campaña Parte 2 · Sala de Forja
  if (id === 'forge_hp') {
    player.maxHp += DOOR_REWARD.forgeHp; player.hp = Math.min(player.maxHp, player.hp + DOOR_REWARD.forgeHp);
    burst(player.x, player.y - player.r, '#FF4D6D', 14, 240, { size: 5, up: 90 });
    shoutText(player.x, top, `+${DOOR_REWARD.forgeHp} VIDA MÁX.`, '#FFFFFF', '#E0457B');
    sfxHeal(); sfxFanfare();
    return {};
  }
  if (id === 'forge_heal') {
    const heal = Math.round(player.maxHp * DOOR_REWARD.forgeHeal * diff.heal);
    player.hp = Math.min(player.maxHp, player.hp + heal);
    burst(player.x, player.y - player.r, '#4AE3B5', 14, 220, { size: 5, up: 90 });
    shoutText(player.x, top, `+${heal} PV`, '#FFFFFF', '#2FBF93');
    sfxHeal();
    return {};
  }
  if (id === 'forge_cd') {
    mods.forgeCd = Math.min(0.4, mods.forgeCd + DOOR_REWARD.forgeCd);
    player.dashCd = 0;
    shoutText(player.x, top, '¡DASH MÁS VELOZ!', '#FFFFFF', '#C27A10');
    sfxRefill(); sfxFanfare();
    return {};
  }
  if (id === 'forge_sh_dur' || id === 'forge_sh_cd' || id === 'forge_sh_break') {
    if (id === 'forge_sh_dur') mods.shieldDur = Math.min(1, mods.shieldDur + 0.5);
    if (id === 'forge_sh_cd') mods.shieldCd = Math.min(4, mods.shieldCd + 2);
    if (id === 'forge_sh_break') mods.shieldBreak = true;
    refillShield();
    burst(player.x, player.y - player.r, '#7FDBFF', 14, 240, { size: 5, up: 90 });
    shoutText(player.x, top, id === 'forge_sh_dur' ? '¡CÚPULA +0,5 s!' : id === 'forge_sh_cd' ? '¡ESCUDO −2 s!' : '¡ONDA DE RUPTURA!', '#FFFFFF', '#5BB8E8');
    sfxRefill(); sfxFanfare();
    return {};
  }
  if (id === 'recharge') {
    addRainbowCharge(1);
    shoutText(player.x, top, '¡ARCOÍRIS LISTO!', '#FFFFFF', '#9B5DE5');
    sfxRefill(); sfxFanfare();
    return {};
  }
  if (id === 'anvil') {
    const owned = CARDS.filter((c) => run[c.id] > 0 && run[c.id] < cardMax(c.id));
    let card = owned.length ? owned[(Math.random() * owned.length) | 0] : rollCards(1).find((c) => canGrant(c.id));
    if (!card || !grantCard(card.id)) {   // todo al máximo o ranuras llenas: Esencia en vez de una carta extra
      const ess = skipEssence();
      player.essence += ess;
      shoutText(player.x, top, `+${ess} ESENCIA`, '#FFFFFF', '#9B5DE5');
      sfxChest(); return {};
    }
    shoutText(player.x, top, `${cardById(card.id).name.toUpperCase()} NV${run[card.id]}`, '#FFFFFF', '#9B5DE5');
    addShake(0.25);
    sfxChest(); sfxFanfare(true);
    return { perks: true, card: card.id };
  }
  // Cofre Maldito: carta Prismática garantizada (si ya están al máximo, Épica) y despiertan los Brutos
  const cards = epicOffer(top);
  addShake(0.45);
  sfxChest(); sfxRoar();
  return { offer: cards, roll: EPIC_ROLL, brutes: E.brutes };
}

// ---------- Dibujo ----------
const PRISM_STATE = { prism_heal: 'purified', obsidian_card: 'cursed_boon' };
export function drawAltarShadow(ctx, a) {
  if (!a.on) return;
  if (a.id in PRISM_STATE && w3Props?.lost_prism_altar) floorShadow(ctx, a.x, a.y + 4, 64, 18);
  else floorShadow(ctx, a.x, a.y, 44, 13);
}

// Altar del Prisma Perdido (Fortaleza): ambos altares nacen "corrupted"; el elegido se transforma en
// "purified" (curación) o "cursed_boon" (Carta Maldita) y se queda un momento a la vista antes de apagarse.
function drawPrismAltar(ctx, a, E, alpha) {
  const P = w3Props?.lost_prism_altar;
  if (!P?.corrupted || !(a.id in PRISM_STATE)) return false;
  const t = a.t, x = a.x, y = a.y;
  const f = a.chosen && a.pickT > 0.12 ? P[PRISM_STATE[a.id]] || P.corrupted : P.corrupted;
  const k = 132 / P.corrupted.bw;
  const pop = a.chosen ? 1 + 0.12 * Math.sin(Math.min(1, a.pickT * 3) * Math.PI) : 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  if (!picked) {   // anillo en el piso que invita a pisarlo (color del pacto)
    ctx.globalAlpha = alpha * (0.35 + 0.2 * Math.sin(t * 4));
    ctx.fillStyle = E.color;
    ctx.beginPath(); ctx.ellipse(x, y, REST.pickR * 1.15, REST.pickR * 0.42, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = alpha;
  }
  ctx.translate(x, y + 6);
  ctx.scale(k * pop, k * pop);
  ctx.drawImage(f.cv, -f.ax, -f.ay);
  ctx.restore();
  if (!a.chosen) {
    // ícono del pacto flotando sobre el orbe corrupto para distinguir los dos altares antes de elegir
    const top = y + 6 - f.ay * k, oy = top - 26 + Math.sin(t * 2.6) * 4;
    ctx.save();
    ctx.globalAlpha = alpha;
    drawIcon(ctx, E.icon, x, oy, 30, E.color, alpha);
    label(ctx, E, x, oy - 50);
    ctx.restore();
  }
  return true;
}

export function drawAltar(ctx, a) {
  const E = REST_EVENTS[a.id];
  if (!a.on || !E) return;
  const prism = a.id in PRISM_STATE && !!w3Props?.lost_prism_altar;
  const hold = prism ? 1.1 : 0.35;   // el altar transformado se queda más tiempo a la vista
  const alpha = a.chosen ? Math.max(0, 1 - Math.max(0, a.pickT - hold) * 2) : Math.max(0, 1 - a.fade * 1.8);
  if (alpha <= 0) return;
  if (prism && drawPrismAltar(ctx, a, E, alpha)) return;
  if (alpha <= 0) return;
  const t = a.t, x = a.x, y = a.y, invite = !picked;
  ctx.save();
  ctx.globalAlpha = alpha;
  // Anillo en el piso que invita a pisarlo
  if (invite) {
    ctx.globalAlpha = alpha * (0.35 + 0.2 * Math.sin(t * 4));
    ctx.fillStyle = E.color;
    ctx.beginPath(); ctx.ellipse(x, y, REST.pickR * 1.15, REST.pickR * 0.42, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = alpha;
  }
  // Fuente ilustrada (prop_fountain): reemplaza pedestal y orbe
  const fs = a.id === 'fountain' ? sprites.fountain : null;
  if (fs) {
    const h = 150 * (a.chosen ? 1 + Math.min(1, a.pickT * 3) * 0.08 : 1), w = h * fs.aspect;
    ctx.drawImage(fs.cv, x - w / 2, y - h + 14 + Math.sin(t * 2) * 0.8, w, h);
    if (!a.chosen) label(ctx, E, x, y - h - 26);
    ctx.restore();
    return;
  }
  // Pedestal ilustrado (npm run slice-pedestals → props/pedestal_<tipo>.webp)
  const pop = a.chosen ? 1 + Math.min(1, a.pickT * 3) * 0.5 : 1;
  const ps = E.ped ? sprites['ped' + E.ped[0].toUpperCase() + E.ped.slice(1)] : null;
  if (ps) {
    // el sprite ya trae su emblema flotante (engranaje, escudo, estrella, llama, cristal): sin ícono extra
    const h = 150 * pop ** 0.16, w = h * ps.aspect;
    const top = y - h + 12;
    ctx.drawImage(ps.cv, x - w / 2, top + Math.sin(t * 2) * 0.8, w, h);
    if (!a.chosen) label(ctx, E, x, top - 30);
    ctx.restore();
    return;
  }
  // Respaldo vectorial: pedestal de piedra + orbe con ícono
  ctx.lineWidth = OUTLINE_W; ctx.strokeStyle = OUT; ctx.lineJoin = 'round';
  ctx.fillStyle = '#968CAE';
  ctx.beginPath(); ctx.ellipse(x, y - 2, 40, 13, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#B6ADC8';
  ctx.beginPath(); ctx.rect(x - 26, y - 46, 52, 44); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#CEC7DC';
  ctx.beginPath(); ctx.ellipse(x, y - 46, 33, 11, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = E.color;
  ctx.beginPath(); ctx.rect(x - 26, y - 30, 52, 7); ctx.fill();
  const oy = y - 92 + Math.sin(t * 2.6) * 5 - (a.chosen ? a.pickT * 40 : 0), R = 30 * pop;
  ctx.globalAlpha = alpha * 0.35;
  ctx.fillStyle = E.color;
  ctx.beginPath(); ctx.arc(x, oy, R * 1.45 + Math.sin(t * 5) * 3, 0, TAU); ctx.fill();
  ctx.globalAlpha = alpha;
  ctx.beginPath(); ctx.arc(x, oy, R, 0, TAU);
  ctx.fillStyle = E.color; ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.ellipse(x - R * 0.35, oy - R * 0.45, R * 0.28, R * 0.14, -0.5, 0, TAU); ctx.fill();
  drawIcon(ctx, E.icon, x, oy + 1, R * 1.15, '#FFFFFF', alpha);
  // Cartel: nombre y efecto
  if (!a.chosen) label(ctx, E, x, oy - R - 40);
  ctx.restore();
}

export function label(ctx, E, x, ly) {
  {
    ctx.lineJoin = 'round'; ctx.miterLimit = 2;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '900 22px system-ui, -apple-system, sans-serif';
    ctx.lineWidth = 8; ctx.strokeStyle = OUT; ctx.strokeText(E.name, x, ly);
    ctx.fillStyle = '#FFFFFF'; ctx.fillText(E.name, x, ly);
    ctx.font = '800 16px system-ui, -apple-system, sans-serif';
    ctx.lineWidth = 6; ctx.strokeText(E.desc, x, ly + 22);
    ctx.fillStyle = E.txtColor || (E.color === '#9B5DE5' ? '#D9C2FF' : E.color); ctx.fillText(E.desc, x, ly + 22);
  }
}
