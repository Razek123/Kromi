// Enemigos de la Fortaleza de Obsidiana (Mundo 3) — IA propia, enganchada desde enemies.js.
//  - escudero_bisel: escudo frontal (bloquea disparos de frente), embestida tras un aviso dorado.
//                    Vulnerable por la espalda o cuando una Reacción de Alquimia rompe el escudo.
//  - tejedor_cromatico: flota a distancia, dispara orbes doradas que se pueden tragar con el Dash
//                    (Parry) y da aura de resistencia (−50 %) del color de su núcleo a los vecinos.
//  - cazador_relampago: marca una X ámbar 0,7 s, se teletransporta encima, abanico de 3 agujas y se
//                    retira girando.
//  - centinela: mini-jefe de la Sala 5 (escudero gigante con onda sísmica de cuarzo).
//  - sifon: Sifón del Vacío, quieto en una esquina (hazards.js aplica su drenaje). Romperlo con una
//                    Reacción de Alquimia da +12 % de Rayo.
// Las poses salen de world3-atlas: move (2), telegraph, attack, special, hurt, defeat.
import { cdK, tellK } from './difficulty.js';
import { COLORS, PIGMENT_KEYS, OUTLINE_W, RAINBOW } from './config.js';
import { TAU, rand, clamp } from './utils/math.js';
import { area } from './world.js';
import { collideWalls, hitsWall } from './walls.js';
import { collideProps } from './props.js';
import { fireInk, INK_ORB, INK_SPEAR } from './projectiles.js';
import { player, hurtPlayer, addRainbowCharge } from './player.js';
import { enemies, enemyTop } from './enemies.js';
import { burst, sparkles, haptic, emit } from './fx.js';
import { addShake } from './camera.js';
import { shoutText } from './reactions.js';
import { OUT, floorShadow } from './render/toon.js';
import { w3Props } from './assets.js';
import { enemyDieTime } from './animator.js';
import { sfxShieldTink, sfxShieldBreak, sfxCharge, sfxBossShot, sfxDash, sfxSlam, sfxRefill } from './audio.js';

const AMBER = '#FFB82E', VOID = '#3A2F5C';
const ELEM = { red: COLORS.red, cyan: COLORS.cyan, gold: COLORS.gold };
// Reacción que se forma con los otros 2 colores (Robo de Paleta de Lord Monocromo)
export const OTHER_PAIR = { red: 'storm', cyan: 'solar', gold: 'steam' };

export function initW3(e) {
  const T = e.T;
  Object.assign(e, { bs: 'walk', bt: 0, tellDur: 0, guardUp: !!T.charge, guardT: 0, ldx: 0, ldy: 0, guardHit: 0,
    core: PIGMENT_KEYS[(Math.random() * PIGMENT_KEYS.length) | 0], mx: 0, my: 0, spin: 0, quakeCd: T.quake ? T.quake.cd * 0.6 : 0,
    lungeCd: T.charge ? rand(1.2, 2.2) : T.cd ? rand(...T.cd) : 0 });
  if (e.type === 'sifon') { e.face = 1; e.aggro = true; }
}

function setSt(e, s, t) { e.bs = s; e.bt = t; e.tellDur = t; }

function move(e, dt, tx, ty, pl) {
  const T = e.T, k = 1 - Math.exp(-T.accel * dt), M = area.wall + 30;
  e.vx += (tx - e.vx) * k; e.vy += (ty - e.vy) * k;
  e.x = clamp(e.x + e.vx * dt, M, area.w - M);
  e.y = clamp(e.y + e.vy * dt, M, area.h - M);
  collideWalls(e, 0, e.r * 0.8);
  collideProps(e, 0, e.r * 0.8);
  const dx = pl.x - e.x, dy = pl.y - e.y, d = Math.hypot(dx, dy) || 1;
  if (e.atkCd <= 0 && !pl.dead && d < e.r + pl.r + 8 && T.dmg) {
    const big = e.bs === 'charge';
    if (hurtPlayer(big ? Math.round(T.dmg * 1.35) : T.dmg, dx / d, dy / d, big ? 2.2 : T.mass)) { e.atkCd = 0.9; e.hit = 1; }
  }
}

// Devuelve true si la IA del Mundo 3 se encargó del enemigo este cuadro
export function updateW3(e, dt, pl) {
  const T = e.T;
  e.aggro = !pl.dead;
  e.bt -= dt;
  e.guardHit = Math.max(0, e.guardHit - dt * 4);
  if (e.type === 'sifon') { e.vx = e.vy = 0; return true; }
  // Escudo roto: vuelve a los pocos segundos
  if (T.charge && !e.guardUp && (e.guardT -= dt) <= 0) {
    e.guardUp = true;
    burst(e.x + e.face * e.r * 0.8, e.y - e.r * 0.5, AMBER, 10, 200, { size: 4 });
  }
  if (e.stun > 0) {
    e.stun -= dt; e.frozen = Math.max(0, e.frozen - dt);
    if (e.bs !== 'walk') setSt(e, 'walk', 0);
    move(e, dt, 0, 0, pl);
    return true;
  }
  const dx = pl.x - e.x, dy = pl.y - e.y, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d;
  const slowK = e.frozen > 0 ? 0.35 : e.slow > 0 ? 0.5 : 1, sp = T.speed * slowK * (e.spdK || 1);   // Pesadilla: FRENÉTICO
  let tx = 0, ty = 0;
  if (T.charge) {   // Escudero y Centinela
    const C = T.charge;
    switch (e.bs) {
      case 'walk':
        tx = nx * sp; ty = ny * sp;
        if (Math.abs(dx) > 10) e.face = dx > 0 ? 1 : -1;
        e.lungeCd -= dt;
        if (T.quake && (e.quakeCd -= dt) <= 0) { setSt(e, 'quakeTell', tellK(T.quake.tell)); sfxCharge(false); }
        else if (e.lungeCd <= 0 && d < C.range && pl.dead === false) {
          e.ldx = nx; e.ldy = ny; setSt(e, 'tell', tellK(C.tell));
          sfxCharge(false);
        }
        break;
      case 'tell':   // aviso dorado: quieto, raspa el piso
        e.face = e.ldx >= 0 ? 1 : -1;
        if (Math.random() < dt * 18) emit(e.x - e.ldx * e.r, e.y + e.r * 0.6, AMBER, { vx: rand(-60, 60), vy: -rand(40, 100), life: 0.35, size: 3.5, drag: 3 });
        if (e.bt <= 0) { setSt(e, 'charge', C.time); sfxDash(); addShake(T.boss ? 0.35 : 0.18); }
        break;
      case 'charge':
        e.vx = e.ldx * C.speed * slowK; e.vy = e.ldy * C.speed * slowK;
        if (Math.random() < 0.6) emit(e.x, e.y + e.r * 0.5, AMBER, { vx: -e.vx * 0.1, vy: -e.vy * 0.1, life: 0.3, size: 4, drag: 4 });
        if (e.bt <= 0 || hitsWall(e.x + e.ldx * e.r, e.y + e.ldy * e.r, 6)) {
          if (e.bt > 0) { addShake(0.3); burst(e.x + e.ldx * e.r, e.y, AMBER, 10, 220, { size: 4.5 }); e.stun = 0.5; }
          e.vx *= 0.2; e.vy *= 0.2;
          setSt(e, 'rec', C.rec);
          e.lungeCd = cdK(rand(...C.cd));
        }
        e.x = clamp(e.x + e.vx * dt, area.wall + 30, area.w - area.wall - 30);
        e.y = clamp(e.y + e.vy * dt, area.wall + 30, area.h - area.wall - 30);
        collideWalls(e, 0, e.r * 0.8); collideProps(e, 0, e.r * 0.8);
        if (e.atkCd <= 0 && !pl.dead && d < e.r + pl.r + 8 && hurtPlayer(Math.round(T.dmg * 1.35), nx, ny, 2.2)) e.atkCd = 0.9;
        return true;
      case 'rec':
        tx = nx * sp * 0.2; ty = ny * sp * 0.2;
        if (e.bt <= 0) setSt(e, 'walk', 0);
        break;
      case 'quakeTell':
        if (e.bt <= 0) {
          const Q = T.quake, a0 = rand(0, TAU);
          for (let i = 0; i < Q.n; i++) { const a = a0 + (i / Q.n) * TAU; fireInk(e.x + Math.cos(a) * e.r, e.y + Math.sin(a) * e.r * 0.6, Math.cos(a), Math.sin(a), Q.speed, Q.dmg, 1); }
          burst(e.x, e.y + e.r * 0.5, '#2A2342', 22, 360, { size: 6, life: 0.6 });
          burst(e.x, e.y, '#ffffff', 1, 0, { kind: 2, size: 200, life: 0.4 });
          addShake(0.7); haptic([30, 20, 50]); sfxSlam();
          e.quakeCd = cdK(Q.cd);
          setSt(e, 'rec', 0.6);
        }
        break;
    }
  } else if (T.orbSpeed) {   // Tejedor: flota a distancia y teje orbes doradas
    switch (e.bs) {
      case 'walk': {
        e.strafeT -= dt;
        if (e.strafeT <= 0) { e.strafe = -e.strafe; e.strafeT = rand(1.5, 3); }
        const rad = d < T.near ? -1 : d > T.far ? 1 : 0;
        tx = (nx * rad - ny * e.strafe * 0.7) * sp; ty = (ny * rad + nx * e.strafe * 0.7) * sp;
        e.shootCd -= dt;
        if (e.shootCd <= 0 && d < T.far + 200) { setSt(e, 'tell', tellK(T.tell)); sfxCharge(false); }
        break;
      }
      case 'tell':
        if (e.bt <= 0) {
          const a0 = Math.atan2(ny, nx);
          for (let i = -1; i <= 1; i += 2) { const a = a0 + i * 0.16; fireInk(e.x + Math.cos(a) * e.r, e.y - e.r * 0.6, Math.cos(a), Math.sin(a), T.orbSpeed, T.dmg, INK_ORB); }
          sfxBossShot(); e.hit = 0.6;
          e.shootCd = cdK(rand(T.cdMin, T.cdMax));
          setSt(e, 'shot', 0.3);
        }
        break;
      case 'shot':
        if (e.bt <= 0) setSt(e, 'walk', 0);
        break;
    }
    if (Math.abs(dx) > 12) e.face = dx > 0 ? 1 : -1;
  } else if (T.markT) {   // Cazador Relámpago
    switch (e.bs) {
      case 'walk': {
        e.strafeT -= dt;
        if (e.strafeT <= 0) { e.strafe = -e.strafe; e.strafeT = rand(1, 2); }
        const rad = d < 220 ? -1 : d > 320 ? 1 : 0;
        tx = (nx * rad - ny * e.strafe) * sp; ty = (ny * rad + nx * e.strafe) * sp;
        if (Math.abs(dx) > 12) e.face = dx > 0 ? 1 : -1;
        if ((e.lungeCd -= dt) <= 0) {
          // La X se marca a un costado de Kromi (nunca encima): hay que girarse para esquivar el abanico
          for (let i = 0; i < 8; i++) {
            const a = rand(0, TAU), R = rand(170, 230);
            const x = clamp(pl.x + Math.cos(a) * R, area.wall + 60, area.w - area.wall - 60), y = clamp(pl.y + Math.sin(a) * R * 0.8, area.wall + 70, area.h - area.wall - 60);
            if (!hitsWall(x, y, e.r)) { e.mx = x; e.my = y; break; }
            e.mx = x; e.my = y;
          }
          setSt(e, 'mark', T.markT);
          sfxCharge(false);
        }
        break;
      }
      case 'mark':
        if (e.bt <= 0) {   // ¡zas!
          burst(e.x, e.y - e.r * 0.5, AMBER, 12, 260, { size: 4, life: 0.4 });
          e.x = e.mx; e.y = e.my; e.vx = e.vy = 0;
          burst(e.x, e.y - e.r * 0.5, '#ffffff', 1, 0, { kind: 2, size: 90, life: 0.3 });
          burst(e.x, e.y - e.r * 0.5, AMBER, 14, 300, { size: 4.5, life: 0.45 });
          sfxDash();
          setSt(e, 'fire', 0.18);
        }
        break;
      case 'fire':
        e.face = dx > 0 ? 1 : -1;
        if (e.bt <= 0) {
          const a0 = Math.atan2(ny, nx), n = T.needles;
          for (let i = 0; i < n; i++) { const a = a0 + (i - (n - 1) / 2) * T.spread; fireInk(e.x + Math.cos(a) * e.r, e.y - e.r * 0.5 + Math.sin(a) * e.r * 0.5, Math.cos(a), Math.sin(a), T.needleSpeed, T.dmg, INK_SPEAR); }
          sfxBossShot(); e.hit = 0.6;
          e.ldx = -nx; e.ldy = -ny;
          setSt(e, 'retreat', T.retreat);
        }
        break;
      case 'retreat':
        e.spin += dt * 22;
        tx = e.ldx * T.speed * 1.9; ty = e.ldy * T.speed * 1.9;
        if (e.bt <= 0) { e.spin = 0; e.lungeCd = cdK(rand(...T.cd)); setSt(e, 'walk', 0); }
        break;
    }
  }
  move(e, dt, tx, ty, pl);
  return true;
}

// Daño: escudo frontal (Escudero/Centinela) y aura del Tejedor. dx, dy = dirección del golpe.
export function w3Absorb(t, amt, dx, dy, o) {
  const T = t.T;
  if (T.charge && t.guardUp && !o.reaction) {
    const front = dx * t.face < -0.15;   // el golpe viaja contra la cara del escudo
    if (front) {
      t.guardHit = 1;
      if (o.beam) return amt * 0.5;
      if (!o.quiet) { sfxShieldTink(); burst(t.x + t.face * t.r * 0.9, t.y - t.r * 0.5, AMBER, 4, 160, { size: 3.5, life: 0.25 }); }
      o.numColor = '#B9B4C9';
      return amt * T.guard;
    }
    o.numColor = AMBER;   // ¡por la espalda!
    return amt * 1.25;
  }
  if (o.elem && t.type !== 'tejedor_cromatico') {   // aura de resistencia del Tejedor (mismo color que su núcleo)
    for (const w of enemies) {
      if (!w.alive || w.type !== 'tejedor_cromatico' || w.core !== o.elem) continue;
      if (Math.hypot(w.x - t.x, w.y - t.y) < w.T.aura) { o.numColor = '#B9B4C9'; return amt * w.T.resist; }
    }
  }
  return amt;
}

// Reacción Cromática sobre un enemigo del Mundo 3: rompe el escudo del Escudero/Centinela
export function w3Reaction(kind, t) {
  if (!t?.alive || !t.T.charge || !t.guardUp) return;
  t.guardUp = false; t.guardT = t.T.regrow; t.stun = Math.max(t.stun, t.T.boss ? 1.2 : 0.8);
  shoutText(t.x, enemyTop(t) - 20, '¡ESCUDO ROTO!', '#FFFFFF', AMBER);
  burst(t.x + t.face * t.r * 0.8, t.y - t.r * 0.5, AMBER, 20, 360, { size: 5.5, life: 0.6 });
  burst(t.x, t.y - t.r * 0.5, '#ffffff', 1, 0, { kind: 2, size: t.r * 3.5, life: 0.35 });
  sfxShieldBreak(); addShake(0.4); haptic([20, 20, 30]);
}

// Muerte: el Sifón roto con Alquimia carga el Rayo
export function w3Killed(t, o) {
  if (t.type !== 'sifon') return;
  burst(t.x, t.y - t.r, VOID, 20, 320, { size: 5.5, life: 0.6 });
  // el cristal se hace añicos y libera el color que tenía atrapado
  for (const c of RAINBOW) burst(t.x, t.y - t.r * 1.4, c, 3, 280, { size: 5, life: 0.55 });
  if (o.reaction) {
    player.chargeMul = 1;
    addRainbowCharge(t.T.alchBonus);
    shoutText(t.x, t.y - t.r * 2.4, '+12 % RAYO', '#FFFFFF', '#9B5DE5');
    sfxRefill();
    sparkles(t.x, t.y - t.r, 8, 260);
  }
}


// ---------- Dibujo ----------
// Capa de suelo: X del Cazador, carril dorado de la embestida, aura del Tejedor y aviso sísmico
export function drawW3Ground(ctx, time) {
  for (const e of enemies) {
    if (!e.alive || !e.T.w3) continue;
    if (e.type === 'tejedor_cromatico') {
      ctx.save();
      ctx.globalAlpha = 0.18 + 0.06 * Math.sin(time * 3 + e.phase);
      ctx.strokeStyle = ELEM[e.core]; ctx.lineWidth = 4; ctx.setLineDash([10, 12]); ctx.lineDashOffset = -time * 30;
      ctx.beginPath(); ctx.ellipse(e.x, e.y + e.r * 0.9, e.T.aura, e.T.aura * 0.42, 0, 0, TAU); ctx.stroke();
      ctx.restore();
    } else if (e.bs === 'mark') {
      const k = 1 - e.bt / e.tellDur, s = 26 + 10 * k;
      ctx.save();
      ctx.translate(e.mx, e.my + e.r * 0.6);
      ctx.scale(1, 0.55);
      ctx.lineCap = 'round';
      ctx.strokeStyle = OUT; ctx.lineWidth = 14;
      ctx.beginPath(); ctx.moveTo(-s, -s); ctx.lineTo(s, s); ctx.moveTo(s, -s); ctx.lineTo(-s, s); ctx.stroke();
      ctx.strokeStyle = k > 0.7 && Math.sin(time * 40) > 0 ? '#ffffff' : AMBER; ctx.lineWidth = 8;
      ctx.stroke();
      ctx.restore();
    } else if (e.bs === 'tell' && e.T.charge) {
      const L = e.T.charge.speed * e.T.charge.time, W = e.r * 1.5, k = 1 - e.bt / e.tellDur;
      ctx.save();
      ctx.translate(e.x, e.y + e.r * 0.5);
      ctx.rotate(Math.atan2(e.ldy, e.ldx));
      ctx.fillStyle = `rgba(255,184,46,${0.12 + 0.22 * k})`;
      ctx.beginPath(); ctx.roundRect(0, -W / 2, L, W, W / 2); ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = AMBER; ctx.setLineDash([16, 10]); ctx.lineDashOffset = -time * 80; ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
    } else if (e.bs === 'quakeTell') {
      const k = 1 - e.bt / e.tellDur;
      ctx.save();
      ctx.translate(e.x, e.y + e.r * 0.6); ctx.scale(1, 0.55);
      ctx.strokeStyle = AMBER; ctx.lineWidth = 5; ctx.setLineDash([14, 10]);
      ctx.beginPath(); ctx.arc(0, 0, e.r * (1.2 + 2.4 * k), 0, TAU); ctx.stroke();
      ctx.restore();
    }
  }
}

// Sobre las entidades: escudo frontal dorado y el haz de drenaje del Sifón hacia Kromi
export function drawW3Fx(ctx, time) {
  for (const e of enemies) {
    if (!e.alive || !e.T.w3) continue;
    if (e.T.charge && e.guardUp) {
      const x = e.x + e.face * e.r * 0.95, y = e.y - e.r * 0.55, R = e.r * 1.05;
      ctx.save();
      ctx.globalAlpha = 0.55 + 0.4 * e.guardHit;
      ctx.lineCap = 'round';
      ctx.strokeStyle = OUT; ctx.lineWidth = 9;
      ctx.beginPath(); ctx.arc(x - e.face * R * 0.7, y, R, e.face > 0 ? -0.75 : Math.PI - 0.75, e.face > 0 ? 0.75 : Math.PI + 0.75); ctx.stroke();
      ctx.strokeStyle = e.guardHit > 0.3 ? '#ffffff' : AMBER; ctx.lineWidth = 5; ctx.stroke();
      ctx.restore();
    }
    if (e.type === 'sifon' && !player.dead && Math.hypot(player.x - e.x, player.y - e.y) < e.T.drainR) {
      ctx.save();
      ctx.globalAlpha = 0.5 + 0.25 * Math.sin(time * 12);
      ctx.strokeStyle = '#6B3FA8'; ctx.lineWidth = 4; ctx.setLineDash([8, 10]); ctx.lineDashOffset = time * 60;
      ctx.beginPath(); ctx.moveTo(player.x, player.y - player.r * 0.6);
      ctx.quadraticCurveTo((player.x + e.x) / 2, Math.min(player.y, e.y) - 80, e.x, e.y - e.r * 1.6); ctx.stroke();
      ctx.restore();
    }
  }
}

// Sifón del Vacío con sprite (world3-props-atlas): intacto ≥ 50 % PV; dañado < 50 % con microvibración;
// al destruirse muestra "shattered" con un pop breve y se desvanece. Escala fija del intacto (los 3 estados
// miden igual). false si no hay atlas → dibujo procedural.
const SIPHON_DIE = 0.65;
function drawSiphonSprite(ctx, t, time) {
  const P = w3Props?.void_siphon;
  if (!P?.intact) return false;
  const dead = !t.alive, low = t.hp < t.max * 0.5;
  const f = dead ? P.shattered || P.damaged : low ? P.damaged || P.intact : P.intact;
  const k = (t.r * 2.3) / P.intact.bw;
  let ox = 0, sc = Math.max(0.01, Math.min(1, t.grow * 1.2)) * (1 + 0.08 * t.hit), a = 1;
  if (dead) {
    const u = 1 - Math.max(0, t.dieT) / enemyDieTime(t.type);   // 0 → 1
    if (u >= 1) return true;
    sc *= 1 + 0.12 * Math.sin(Math.min(1, u * 2.5) * Math.PI);
    a = u < 0.55 ? 1 : 1 - (u - 0.55) / 0.45;
  } else if (low) ox = Math.sin(time * 70 + t.x) * 1.4;   // microvibración: el cristal está a punto de ceder
  ctx.save();
  ctx.globalAlpha = a;
  ctx.translate(t.x + ox, t.y + t.r * 0.6);
  ctx.scale(sc * k, sc * k);
  ctx.drawImage(f.cv, -f.ax, -f.ay);
  if (t.flash > 0 && !dead) {   // destello blanco al recibir el golpe (sin getImageData: un aro aditivo barato)
    ctx.globalAlpha = Math.min(0.6, t.flash);
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(f.cv, -f.ax, -f.ay);
  }
  ctx.restore();
  return true;
}

// Sifón del Vacío (procedural): pedestal de obsidiana con un vórtice violeta que gira
export function drawSiphon(ctx, t, time) {
  if (drawSiphonSprite(ctx, t, time)) return;
  if (!t.alive) {
    const a = Math.max(0, t.dieT / SIPHON_DIE);
    if (a <= 0) return;
    ctx.globalAlpha = a;
  }
  const x = t.x, y = t.y + t.r * 0.6, r = t.r, s = Math.max(0.01, Math.min(1, t.grow * 1.2)) * (1 + 0.1 * t.hit);
  ctx.save();
  ctx.translate(x, y); ctx.scale(s, s);
  ctx.lineWidth = OUTLINE_W; ctx.strokeStyle = OUT; ctx.lineJoin = 'round';
  // pedestal
  ctx.fillStyle = '#232136';
  ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(-r * 0.7, -r * 1.2); ctx.lineTo(r * 0.7, -r * 1.2); ctx.lineTo(r, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#4A496A';
  ctx.beginPath(); ctx.moveTo(-r * 0.55, -r * 0.2); ctx.lineTo(-r * 0.45, -r * 1.05); ctx.lineTo(-r * 0.2, -r * 1.05); ctx.lineTo(-r * 0.3, -r * 0.2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = AMBER; ctx.fillRect(-r * 0.75, -r * 0.5, r * 1.5, r * 0.12);
  // vórtice
  const cy = -r * 1.75;
  ctx.fillStyle = '#120E1E';
  ctx.beginPath(); ctx.arc(0, cy, r * 0.72, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#9B5DE5'; ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) { const a = time * 4 + i * 2.1; ctx.beginPath(); ctx.arc(0, cy, r * (0.2 + i * 0.16), a, a + 3.4); ctx.stroke(); }
  if (t.flash > 0) { ctx.globalAlpha = Math.min(1, t.flash); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, cy, r * 0.72, 0, TAU); ctx.fill(); }
  ctx.restore();
  ctx.globalAlpha = 1;
}
export const drawSiphonShadow = (ctx, t) => floorShadow(ctx, t.x, t.y + t.r * 0.6, t.r * 1.1, t.r * 0.32);

