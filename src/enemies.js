// Gotas de Tinta: tres enemigos ilustrados con IA ligera (sin asignaciones por frame).
//  - gotero: perseguidor rápido; de cerca se infla 0,3 s y da un saltito (embestida corta).
//  - bruto: lento, pesado y con mucha vida; baja los cuernos 0,45 s y embiste.
//  - manchador: mantiene distancia media (180–260), se infla 0.4 s (aviso) y escupe tinta esquivable.
//  - prismato (Mundo 2): igual que el Manchador, pero dispara una ráfaga de 2 esquirlas de cristal.
//  - reina: la Reina de Cristal (jefa del Jardín, IA en queen.js).
// Animación frame-by-frame desde sus atlas (animator.js): el golpe/disparo cae justo en el frame 3, y al
// morir reproducen la salpicadura y el charco antes de desvanecerse. Sin atlas: sprite fijo o vectorial.
// Parpadeo blanco (silueta cacheada), rebote de escala al impacto y números de daño flotantes.
import { cdK, tellK, abyssK } from './difficulty.js';
import { BRUTO_REY } from './data/bosses.js';
import { ELITE } from './data/rooms.js';
import { ENEMY, TUNING, RAINBOW, COLORS, OUTLINE_W, LIMITS } from './config.js';
import { TAU, rand, pick, easeOutBack, clamp } from './utils/math.js';
import { burst, splash, haptic, damageNumber, sparkles } from './fx.js';
import { addShake } from './camera.js';
import { smoothClosed } from './render/shapes.js';
import { OUT, floorShadow, glossArc, dropPoints, sparklePath } from './render/toon.js';
import { area, zones } from './world.js';
import { sprites, silhouette, atlases } from './assets.js';
import { animateEnemy, makeEnemyAnim, enemyDieTime } from './animator.js';
import { pas } from './passives.js';
import { collideProps } from './props.js';
import { collideWalls, hitsWall } from './walls.js';
import { steerAround } from './arenaLayouts.js';
const STEER = { x: 0, y: 0 };
import { fireInk } from './projectiles.js';
import { hurtPlayer } from './player.js';
import { portals } from './portals.js';
import { sfxHit, sfxKill } from './audio.js';
import { initBoss, updateBoss, drawBoss, drawBossShadow } from './boss.js';
import { initQueen, updateQueen, queenShieldAbsorb, queenDmgMul } from './queen.js';
import { hitStop } from './fx.js';
import { initW3, updateW3, w3Absorb, w3Killed, drawSiphon, drawSiphonShadow } from './fortressFoes.js';
import { initLord, updateLord, lordAbsorb } from './monocromo.js';
import { bossGate } from './bossGates.js';
import { initLienzo, updateLienzo, lienzoAbsorb, drawLienzo, drawLienzoShadow } from './bosses/lienzoCero.js';
import { initPosture, postureDamage, postureTick } from './posture.js';
import { affixDamage, affixDeath } from './nightmare.js';
import { initEspectro, updateEspectro, drawEspectro, drawEspectroShadow } from './enemies/espectroEspejismo.js';

export const enemies = [];
const freeList = [];
let onKill = null;
export const setKillHandler = (fn) => { onKill = fn; };
// reactions.js: escudos (pre: ajusta el daño) y marcas/Reacciones (post)
let preHook = null, postHook = null;
export function setDamageHooks(pre, post) { preHook = pre; postHook = post; }
const KING = BRUTO_REY.wave, KS = BRUTO_REY.scale;   // Bruto Rey (data/bosses.js)

export function spawnEnemy(type, x, y, o = {}) {
  if (enemies.length >= LIMITS.enemies) return null;
  const T = ENEMY[type];
  const e = freeList.pop() || {};
  Object.assign(e, {
    kind: 'enemy', type, T, x, y, hx: x, hy: y, vx: 0, vy: 0, r: T.r, hp: T.hp, max: T.hp,
    alive: true, remove: false, grow: 0, flash: 0, hit: 0, slow: 0, dmgAcc: 0, dmgT: 0, dmgColor: '#ffffff',
    t: rand(0, 100), phase: rand(0, TAU), face: T.faceL ? -1 : 1, sortY: y,
    atkCd: 0.6, shootCd: rand(1.2, 2.2), tell: 0, strafe: Math.random() < 0.5 ? 1 : -1, strafeT: rand(1.5, 3),
    zone: o.zone || null, respawn: !!o.respawn, deadT: 0, aggro: false,
    mark: null, markT: 0, shield: null, shieldHit: 0, stun: 0, king: false, kingCd: 0, kingTell: 0,
    // Animación: aviso (tell/tellDur) → golpe (goT, frame 3) → recuperación (recT); embestida (lunge)
    an: makeEnemyAnim(e.an || {}), dieT: 0, tellDur: T.tell || 0, goT: 0, recT: 0, recDur: 0,
    lunge: false, ldx: 0, ldy: 0, lungeCd: rand(0.8, 1.8),
    burstLeft: 0, burstT: 0, frozen: 0, lz: false, invul: false, es: false, clone: false, hidden: false, owner: null, affix: null, affixBroken: false, spdK: 1, atkK: 1, cursed: false, treasure: false,
  });
  if (o.king) {   // Bruto Rey (mini-jefe del Abismo): más grande, más vida y onda de tinta
    e.king = true; e.r = Math.round(T.r * KS.r); e.hp = e.max = T.hp * KS.hp; e.kingCd = KING.firstCd;
  }
  e.fly = type === 'tejedor_cromatico' || type === 'cazador_relampago';   // cruzan los fosos de la arena
  e.dummy = !!o.dummy;   // Sala de Práctica: muñeco quieto que no ataca
  e.elite = !!o.elite && !o.king;   // Sala Élite: más grandes y con más vida (aura morada en el piso)
  if (e.elite) { e.r = Math.round(T.r * ELITE.r); e.hp = e.max = Math.round(T.hp * ELITE.hp); }
  if (type === 'tintero') initBoss(e);
  else if (type === 'reina') initQueen(e);
  else if (type === 'lord_monocromo') initLord(e);
  else if (type === 'lienzo_cero') initLienzo(e);   // Jefe Secreto v1.0
  else if (T.es) { initEspectro(e, o); e.bs = e.bs || ''; }   // Espectro Espejismo y su clon (v1.0)
  else if (T.w3) initW3(e);
  else { e.bs = ''; e.z = 0; }
  initPosture(e);   // Barra de Postura (solo los 3 jefes; el resto queda en 0)
  enemies.push(e);
  return e;
}

export function clearEnemies() { while (enemies.length) freeList.push(enemies.pop()); }
export function saveEnemies() { const s = enemies.slice(); enemies.length = 0; return s; }
export function loadEnemies(list) { clearEnemies(); for (const e of list) enemies.push(e); }
// Los Sifones del Vacío (objetos destructibles) no cuentan para despejar la sala
export function aliveCount() { let n = 0; for (const e of enemies) if (e.alive && !e.T.prop) n++; return n; }

// Enemigos del mundo: viven en las zonas corruptas y solo atacan si Kromi se acerca.
export function initWorldEnemies() {
  clearEnemies();
  const guarded = new Set(portals.map((p) => p.zone));
  zones.forEach((z, zi) => {
    if (z.purified) return;
    const list = guarded.has(z) ? ['gotero'] : ['gotero', zi % 2 ? 'manchador' : 'bruto'];
    list.forEach((type, k) => {
      for (let tries = 0; tries < 20; tries++) {
        const a = guarded.has(z) ? Math.PI / 2 + rand(-0.5, 0.5) : rand(0, TAU) + k * Math.PI;
        const d = guarded.has(z) ? z.r * 0.75 : rand(z.r * 0.25, z.r * 0.55);
        const x = clamp(z.x + Math.cos(a) * d, 110, area.w - 110), y = clamp(z.y + Math.sin(a) * d, 110, area.h - 110);
        if (!hitsWall(x, y, ENEMY[type].r + 8)) { spawnEnemy(type, x, y, { zone: z, respawn: true }).grow = 1; break; }
      }
    });
  });
}

// Quita del mundo a los enemigos de una zona purificada.
export function removeZoneEnemies(z) {
  for (let i = enemies.length - 1; i >= 0; i--) if (enemies[i].zone === z) freeList.push(enemies.splice(i, 1)[0]);
}

function flushDamage(t) {
  if (t.dmgAcc <= 0) return;
  const up = t.type === 'tintero' ? 3 - t.z / t.r : t.lz ? 3.3 : t.type === 'reina' || t.type === 'lord_monocromo' ? 2.8 : t.type === 'bruto' || t.type === 'centinela' ? 1.9 : 1.5;
  damageNumber(t.x + (t.type === 'tintero' ? rand(-30, 30) : 0), t.y - t.r * up, t.dmgAcc, t.dmgColor, t.dmgAcc >= 30);
  t.dmgAcc = 0;
}

// mode: 'world' (solo agresivos cerca de su zona) | 'arena' (siempre al ataque)
export function updateEnemies(dt, pl, mode) {
  // Compacta los eliminados (se marcan durante el frame para no alterar bucles en curso)
  for (let i = enemies.length - 1; i >= 0; i--) {
    if (enemies[i].remove) { const e = enemies[i]; enemies[i] = enemies[enemies.length - 1]; enemies.pop(); freeList.push(e); }
  }
  const M = area.wall + 30;
  for (const e of enemies) {
    const T = e.T;
    e.t += dt;
    if (!e.alive) {
      if (e.dieT > 0) {   // derrota animada: salpicadura → charco → se desvanece
        e.dieT -= dt;
        e.flash = Math.max(0, e.flash - dt * 6);
        if (e.dieT <= 0 && !e.respawn) e.remove = true;
      }
      e.deadT -= dt;
      if (e.respawn && e.deadT <= 0 && !(e.zone && e.zone.purified) && Math.hypot(pl.x - e.hx, pl.y - e.hy) > 420) {
        Object.assign(e, { alive: true, hp: e.max, grow: 0, x: e.hx, y: e.hy, vx: 0, vy: 0, dmgAcc: 0, tell: 0, aggro: false, dieT: 0, goT: 0, recT: 0, lunge: false });
        makeEnemyAnim(e.an);
        burst(e.x, e.y, COLORS.ink, 12, 140);
      }
      continue;
    }
    e.grow = Math.min(1, e.grow + dt * 2.5);
    e.flash = Math.max(0, e.flash - dt * 6);
    e.hit = Math.max(0, e.hit - dt * 5);
    e.slow = Math.max(0, e.slow - dt);
    e.atkCd -= dt;
    e.dmgT -= dt;
    if (e.dmgT <= 0) { flushDamage(e); e.dmgT = 0.22; }

    if (e.dummy) {   // muñeco de práctica: se queda en su sitio (solo el empujón se amortigua)
      e.aggro = true; e.stun = 0; e.tell = 0; e.goT = e.recT = 0; e.lunge = false;
      const k = 1 - Math.exp(-5 * dt);
      e.vx -= e.vx * k; e.vy -= e.vy * k;
      e.x = clamp(e.x + e.vx * dt + (e.hx - e.x) * k * 0.6, M, area.w - M);
      e.y = clamp(e.y + e.vy * dt + (e.hy - e.y) * k * 0.6, M, area.h - M);
      e.face = pl.x < e.x ? -1 : 1;
      continue;
    }
    if (e.pstMax && postureTick(e, dt, pl)) { e.aggro = true; e.frozen = Math.max(0, (e.frozen || 0) - dt); continue; }   // jefe aturdido (Postura rota)
    if (e.type === 'tintero') { e.aggro = true; updateBoss(e, dt, pl); continue; }
    if (e.type === 'reina') { e.aggro = true; e.frozen = Math.max(0, e.frozen - dt); updateQueen(e, dt, pl); continue; }
    if (e.type === 'lord_monocromo') { e.aggro = true; e.frozen = Math.max(0, e.frozen - dt); updateLord(e, dt, pl); continue; }
    if (e.lz) { e.aggro = true; e.frozen = Math.max(0, e.frozen - dt); updateLienzo(e, dt, pl); continue; }
    if (e.es) { e.frozen = Math.max(0, e.frozen - dt); if (e.stun > 0 && !e.hidden) { e.stun -= dt; continue; } updateEspectro(e, dt, pl); continue; }
    if (T.w3 && updateW3(e, dt, pl)) continue;   // Mundo 3: Escudero, Tejedor, Cazador, Centinela y Sifón
    if (e.stun > 0) {   // aturdido por la embestida de Kromi (o congelado por Cristalización): quieto y sin pegar
      e.stun -= dt; e.frozen = Math.max(0, e.frozen - dt); e.burstLeft = 0; e.tell = 0; e.kingTell = 0; e.goT = e.recT = 0; e.lunge = false;
      const k = 1 - Math.exp(-6 * dt);
      e.vx -= e.vx * k; e.vy -= e.vy * k;
      e.x = clamp(e.x + e.vx * dt, M, area.w - M); e.y = clamp(e.y + e.vy * dt, M, area.h - M);
      collideWalls(e, 0, e.r * 0.8); collideProps(e, 0, e.r * 0.8);
      continue;
    }
    if (e.king && e.aggro) {   // Onda de tinta: se infla y suelta un anillo de gotas
      if (e.kingTell > 0) {
        e.kingTell -= dt;
        if (e.kingTell <= 0) {
          const a0 = rand(0, TAU);
          for (let i = 0; i < KING.n; i++) { const a = a0 + (i / KING.n) * TAU; fireInk(e.x + Math.cos(a) * e.r, e.y - e.r * 0.3 + Math.sin(a) * e.r * 0.7, Math.cos(a), Math.sin(a), KING.speed, KING.dmg); }
          burst(e.x, e.y, COLORS.ink, 16, 300, { size: 5, life: 0.5 });
          burst(e.x, e.y, '#ffffff', 1, 0, { kind: 2, size: 120, life: 0.4 });
          addShake(0.4); e.hit = 1; e.kingCd = cdK(KING.cd);
          attackGo(e, 0.16, 0.3);
        }
      } else if ((e.kingCd -= dt) <= 0) { e.kingTell = e.kingTellDur = tellK(KING.tell); burst(e.x, e.y - e.r, '#ffffff', 1, 0, { kind: 2, size: 60, life: 0.3 }); }
    }
    const dx = pl.x - e.x, dy = pl.y - e.y, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d;
    // ¿Agresivo?
    if (pl.dead || e.grow < 1) e.aggro = false;
    else if (mode === 'arena') e.aggro = true;
    else {
      const home = Math.hypot(pl.x - e.hx, pl.y - e.hy), zr = e.zone ? e.zone.r : 200;
      if (!e.aggro && d < 300 && home < zr + 140) e.aggro = true;
      else if (e.aggro && (home > zr + 260 || d > 520)) e.aggro = false;
    }

    let tx = 0, ty = 0; // velocidad deseada
    const sp = T.speed * abyssK.spd * e.spdK * (e.slow > 0 ? 0.35 : 1) * (e.king ? KS.speed : 1) * (e.kingTell > 0 ? 0 : 1);   // Abismo: ritmo +4 %/10 ol.
    if (e.aggro) {
      if (T.shotSpeed) {   // a distancia: Manchador (1 bola de tinta) y Prismato (ráfaga de esquirlas)
        e.strafeT -= dt;
        if (e.strafeT <= 0) { e.strafe = -e.strafe; e.strafeT = rand(1.5, 3); }
        let rad = 0;
        if (d < T.near) rad = -1; else if (d > T.far) rad = 1;
        tx = (nx * rad - ny * e.strafe * 0.7) * sp;
        ty = (ny * rad + nx * e.strafe * 0.7) * sp;
        // Disparo con telegrafiado: se infla 0.4 s y escupe
        if (e.tell > 0) {
          tx = ty = 0;
          e.tell -= dt;
          if (e.tell <= 0) {
            fireInk(e.x + nx * e.r * 0.7, e.y - e.r * 0.25 + ny * e.r * 0.5, nx, ny, T.shotSpeed, T.dmg, T.burst ? 1 : 0);
            if (T.burst) { e.burstLeft = T.burst - 1; e.burstT = T.gap; }
            e.vx -= nx * 90; e.vy -= ny * 90; e.hit = 0.8;
            attackGo(e, 0.14, 0.24);   // frame 3 (escupe) justo ahora, luego frame 4
            e.shootCd = cdK(rand(T.cdMin, T.cdMax)) * e.atkK;
          }
        } else if (e.burstLeft > 0) {   // resto de la ráfaga del Prismato (apunta de nuevo a Kromi)
          tx = ty = 0;
          if ((e.burstT -= dt) <= 0) {
            e.burstLeft--; e.burstT = T.gap;
            fireInk(e.x + nx * e.r * 0.7, e.y - e.r * 0.25 + ny * e.r * 0.5, nx, ny, T.shotSpeed, T.dmg, 1);
            e.hit = 0.6; attackGo(e, 0.12, 0.2);
          }
        } else {
          e.shootCd -= dt;
          if (e.shootCd <= 0 && d < T.far + 160) { e.tell = e.tellDur = tellK(T.tell); burst(e.x, e.y - e.r, '#ffffff', 1, 0, { kind: 2, size: 34, life: 0.3 }); }
        }
      } else {
        // Embestida (Gotero: saltito · Bruto: cuernos abajo): aviso quieto → impulso en el frame 3
        const L = T.lunge;
        if (L && e.tell > 0) {
          e.tell -= dt;
          if (e.tell <= 0) {
            e.ldx = nx; e.ldy = ny; e.lunge = true; e.hit = 0.6;
            attackGo(e, L.time, L.rec);
            burst(e.x - nx * e.r * 0.6, e.y + e.r * 0.5, COLORS.ink, L.big ? 10 : 6, 180, { size: L.big ? 5 : 3.5 });
            if (L.big) addShake(0.18);
          }
        } else if (L && e.recT > 0) {
          tx = nx * sp * 0.25; ty = ny * sp * 0.25;     // se recompone tras la embestida
        } else if (!(L && e.goT > 0)) {
          tx = nx * sp; ty = ny * sp;
          if (L && (e.lungeCd -= dt) <= 0 && d < L.range && d > e.r + pl.r && e.kingTell <= 0) {
            e.tell = e.tellDur = tellK(L.tell); e.lungeCd = cdK(rand(L.cd[0], L.cd[1])) * e.atkK;
            burst(e.x, e.y - e.r, '#ffffff', 1, 0, { kind: 2, size: e.r * 1.3, life: 0.3 });
          }
        }
      }
    } else {
      // Deambula alrededor de su casa
      const gx = e.hx + Math.cos(e.t * 0.6 + e.phase) * 50, gy = e.hy + Math.sin(e.t * 0.45 + e.phase * 1.3) * 50;
      const hx = gx - e.x, hy = gy - e.y, hd = Math.hypot(hx, hy) || 1;
      const ws = Math.min(sp * 0.45, hd * 2);
      tx = (hx / hd) * ws; ty = (hy / hd) * ws;
      e.tell = 0;
    }
    if (e.aggro && (tx || ty)) { steerAround(e, pl, tx, ty, STEER); tx = STEER.x; ty = STEER.y; }   // pilares y fosos
    stepAttack(e, dt);
    if (e.lunge && e.goT > 0) { e.vx = e.ldx * T.lunge.speed * abyssK.spd; e.vy = e.ldy * T.lunge.speed * abyssK.spd; }
    else {
      if (e.lunge) { e.lunge = false; e.vx *= 0.3; e.vy *= 0.3; }
      const k = 1 - Math.exp(-T.accel * dt);
      e.vx += (tx - e.vx) * k; e.vy += (ty - e.vy) * k;
    }
    e.x = clamp(e.x + e.vx * dt, M, area.w - M);
    e.y = clamp(e.y + e.vy * dt, M, area.h - M);
    collideWalls(e, 0, e.r * 0.8);
    collideProps(e, 0, e.r * 0.8);

    // Daño por contacto
    if (e.aggro && !T.shotSpeed && e.atkCd <= 0 && d < e.r + pl.r + 8) { // > separación sólida (r + r)
      if (hurtPlayer(e.king ? T.dmg + KS.dmgBonus : T.dmg, nx, ny, T.mass)) {
        e.atkCd = cdK(0.9) * e.atkK;
        e.vx -= nx * 160 / T.mass; e.vy -= ny * 160 / T.mass;
        e.hit = 1;
      }
    }
    if (e.aggro || Math.abs(dx) < 260) { if (dx > 12) e.face = 1; else if (dx < -12) e.face = -1; }
    else if (Math.abs(e.vx) > 8) e.face = e.vx > 0 ? 1 : -1;
  }
  // Separación: no se enciman (el pesado empuja más de lo que es empujado)
  for (let i = 0; i < enemies.length; i++) {
    const a = enemies[i];
    if (!a.alive) continue;
    for (let j = i + 1; j < enemies.length; j++) {
      const b = enemies[j];
      if (!b.alive) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, m = a.r + b.r + 4;
      if (d < m) {
        const wa = b.T.mass / (a.T.mass + b.T.mass), nx = dx / d, ny = dy / d, o = m - d;
        a.x -= nx * o * wa; a.y -= ny * o * wa; b.x += nx * o * (1 - wa); b.y += ny * o * (1 - wa);
      }
    }
  }
  for (const e of enemies) { e.sortY = e.y + e.r * e.T.base; animateEnemy(e, dt, KING.tell); }
}

// Golpe del ataque (frame 3) durante `go` s y recuperación (frame 4) durante `rec` s
function attackGo(e, go, rec) { e.goT = go; e.recDur = rec; e.recT = 0; }
function stepAttack(e, dt) {
  if (e.goT > 0) { e.goT -= dt; if (e.goT <= 0) { e.goT = 0; e.recT = e.recDur; } }
  else if (e.recT > 0) e.recT = Math.max(0, e.recT - dt);
}

export function damageEnemy(t, amt, dx, dy, o = {}) {
  if (!t.alive) return;
  if (t.invul) { if (!o.quiet) burst(t.x - dx * t.r * 0.6, t.y - dy * t.r * 0.3, '#ffffff', 3, 120, { size: 3 }); return; }
  if (t.T.boss) { hitStop(0.028, 0.3); haptic(8); } // golpe al jefe: micro-pausa (sin trabar el rayo)
  if (preHook) amt = preHook(t, amt, o);
  if (t.affix === 'armored') amt = affixDamage(t, amt, o);   // Pesadilla: BLINDADO hasta una Reacción
  if (t.T.boss) amt *= pas.bossMul();   // Obsidiana Ámbar: +10 % daño a Jefes
  if (t.pstMax) { amt = postureDamage(t, amt, o); if (amt <= 0) return; }   // Postura: desgaste y crítico aturdido (con tope por ventana)
  if (t.type === 'reina') amt *= queenDmgMul(t);
  if (t.qshield > 0) amt = queenShieldAbsorb(t, amt, o);   // Escudo de Cristal de la Reina (×2 con Reacciones)
  if (t.type === 'lord_monocromo') amt = lordAbsorb(t, amt, o);   // Robo de Paleta / interrupción del Colapso
  else if (t.lz) { amt = lienzoAbsorb(t, amt, o); if (amt <= 0) { t.hit = 0.6; if (!o.quiet) flushDamage(t); return; } }   // Coraza de Pigmento
  else if (t.T.w3 || o.elem) amt = w3Absorb(t, amt, dx, dy, o);  // escudo frontal y aura del Tejedor
  if (t.T.boss) { amt = bossGate(t, amt, o); if (amt <= 0) { t.hit = Math.max(t.hit, 0.5); return; } }   // muros de fase + tope del Rayo
  t.hp -= amt;
  t.flash = 1;
  t.an.hurtT = 0.15;   // frame de golpe (no interrumpe un aviso de ataque)
  t.hit = 1;
  t.aggro = true;
  t.dmgAcc += amt;
  t.dmgColor = o.numColor || '#ffffff';
  if (o.knock) { t.vx += (dx * o.knock) / t.T.mass; t.vy += (dy * o.knock) / t.T.mass; }
  if (o.slow) t.slow = Math.max(t.slow, o.slow);
  if (!o.quiet) {
    sfxHit();
    flushDamage(t);
    burst(t.x - dx * t.r * 0.6, t.y - dy * t.r * 0.6, o.color || COLORS.white, 5, 160, { size: 3.5 });
    sparkles(t.x - dx * t.r * 0.6, t.y - dy * t.r * 0.6, 2, 120);
  }
  if (t.hp <= 0) killEnemy(t, o.color || pick(RAINBOW), o);
  postHook?.(t, o);
}

function killEnemy(t, color, o = {}) {
  if (t.type === 'bruto' && (o.beam || o.crit || t.king)) { hitStop(t.king ? 0.09 : 0.035); haptic(30); }
  if (t.T.boss) { hitStop(0.16); t.z = 0; }
  flushDamage(t);
  t.alive = false;
  t.tell = 0; t.kingTell = 0; t.goT = t.recT = 0; t.lunge = false;
  t.dieT = enemyDieTime(t.type);   // se retira al terminar la animación de derrota (updateEnemies)
  if (t.respawn) t.deadT = TUNING.worldRespawn;
  t.mark = null; t.shield = null; t.stun = 0; t.frozen = 0; t.burstLeft = 0;
  const big = t.type === 'bruto';
  sfxKill(big);
  splash(t.x, t.y, t.r * 1.6, color);
  splash(t.x + rand(-28, 28), t.y + rand(-22, 22), t.r * 0.9, pick(RAINBOW));
  burst(t.x, t.y, color, big ? 22 : 16, 340, { life: 0.6, size: 5.5 });
  burst(t.x, t.y, COLORS.ink, 8, 260, { life: 0.5, size: 4.5 });
  burst(t.x, t.y, '#ffffff', 1, 0, { kind: 2, size: t.king ? 180 : big ? 100 : 70, life: 0.4 });
  if (t.king) { for (const c of RAINBOW) burst(t.x, t.y, c, 6, 380, { size: 6, life: 0.8 }); splash(t.x, t.y, t.r * 1.4, COLORS.gold); }
  sparkles(t.x, t.y, 6, 280);
  addShake(big ? 0.45 : 0.32);
  haptic(18);
  if (t.T.w3) w3Killed(t, o);
  if (t.affix === 'volatile') affixDeath(t);   // Pesadilla: VOLÁTIL estalla a los 0,9 s
  onKill?.(t);
}

export function nearestEnemy(x, y, range, exclude = null) {
  let best = null, bd = range * range;
  for (const t of enemies) {
    if (!t.alive || t === exclude || t.grow < 0.5 || t.hidden) continue;
    const d = (t.x - x) ** 2 + (t.y - y) ** 2;
    if (d < bd) { bd = d; best = t; }
  }
  return best;
}

export const enemyBaseY = (t) => t.y + t.r * t.T.base;
// Frame actual del atlas (null si falta el atlas) y escala: el move 1 mide lo mismo que el sprite fijo
export function enemyFrame(t) {
  const A = atlases[t.type];
  if (!A) return null;
  const list = A[t.an.state] || A.move;
  return list[Math.min(t.an.f, list.length - 1)];
}
export const atlasScale = (t) => (t.r * t.T.sw) / atlases[t.type].refW;
// Y de la parte alta del sprite (barras, marcas, escudos)
export function enemyTop(t) {
  if (t.lz) return enemyBaseY(t) - 212;
  if (t.es) return enemyBaseY(t) - 150;
  const A = atlases[t.type];
  if (A) return enemyBaseY(t) + A.move[0].top * atlasScale(t);
  const spr = sprites[t.type];
  return t.y - (spr ? t.r * t.T.sw / spr.aspect - t.r * t.T.base : t.r * 1.2);
}

export function drawEnemyShadow(ctx, t) {
  if (t.type === 'tintero') { drawBossShadow(ctx, t); return; }
  if (t.lz) { drawLienzoShadow(ctx, t); return; }
  if (t.es) { drawEspectroShadow(ctx, t); return; }
  if (t.type === 'sifon') { drawSiphonShadow(ctx, t); return; }
  const s = Math.max(0.01, easeOutBack(t.grow)) * (t.alive ? 1 : t.an.alpha);
  const k = t.type === 'bruto' ? 1.15 : 1;
  floorShadow(ctx, t.x, enemyBaseY(t), t.r * k * s, t.r * 0.28 * k * s);
  if (t.elite && t.alive) {   // aura de élite
    ctx.save();
    ctx.globalAlpha = 0.55 + 0.2 * Math.sin(t.t * 5);
    ctx.strokeStyle = '#B57BFF'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(t.x, enemyBaseY(t), t.r * 1.25 * s, t.r * 0.4 * s, 0, 0, TAU); ctx.stroke();
    ctx.restore();
  }
}

const tellAmt = (t) => (t.tell > 0 ? Math.sin((1 - t.tell / (t.tellDur || 1)) * Math.PI * 0.5) * 0.32
  : t.kingTell > 0 ? Math.sin((1 - t.kingTell / (t.kingTellDur || KING.tell)) * Math.PI * 0.5) * 0.22 : 0);

// Frame del atlas anclado en su pivote: crece al aparecer, respira, rebota al impacto, brilla rosa al
// telegrafiar (los cuadros ya se inflan: la escala extra es solo un toque) y se desvanece al morir.
export function drawEnemy(ctx, t, time, player) {
  if (t.type === 'tintero') { drawBoss(ctx, t, time); return; }
  if (t.lz) { drawLienzo(ctx, t, time); return; }
  if (t.es) { drawEspectro(ctx, t, time); return; }
  if (t.type === 'sifon') { drawSiphon(ctx, t, time); return; }
  const fr = enemyFrame(t);
  if (!fr) { drawEnemySprite(ctx, t, time, player); return; }
  const tell = tellAmt(t), inflate = tell * 0.3, live = t.alive;
  const g = live ? Math.max(0.01, easeOutBack(t.grow)) : 1;
  const k = atlasScale(t);
  const br = live && t.an.state === 'move' ? Math.sin(time * (t.type === 'bruto' ? 2.2 : 4) + t.phase) * 0.02 : 0;
  const sx = g * (1 + 0.14 * t.hit + br + inflate), sy = g * (1 - 0.1 * t.hit - br + inflate * 0.8);
  const W = fr.w * k, H = fr.h * k, X = -fr.ax * k, Y = -fr.ay * k;
  const A0 = live ? 1 : t.an.alpha;
  ctx.save();
  ctx.translate(t.x + (tell ? Math.sin(time * 70) * 1.5 : 0), enemyBaseY(t) + t.r * 0.04 - (t.z || 0));   // z: salto de Lord Monocromo
  ctx.scale(t.face * sx, sy);
  ctx.globalAlpha = A0;
  ctx.drawImage(fr.cv, X, Y, W, H);
  if (tell) { ctx.globalAlpha = A0 * tell * 1.4; ctx.drawImage(silhouette(fr, '#FF4FA3'), X, Y, W, H); }
  if (t.frozen > 0 && live) { ctx.globalAlpha = 0.6; ctx.drawImage(silhouette(fr, '#CDEFFF'), X, Y, W, H); }
  else if (t.slow > 0 && live) { ctx.globalAlpha = 0.42; ctx.drawImage(silhouette(fr, COLORS.cyan), X, Y, W, H); }
  if (t.flash > 0) { ctx.globalAlpha = A0 * Math.min(1, t.flash * 1.25); ctx.drawImage(silhouette(fr, '#ffffff'), X, Y, W, H); }
  ctx.globalAlpha = 1;
  ctx.restore();
  if (live) drawExtras(ctx, t, time, enemyBaseY(t) + fr.top * k * sy);
}

// Respaldo: sprite fijo de siempre (si falta el atlas) o dibujo vectorial (si falta todo)
function drawEnemySprite(ctx, t, time, player) {
  if (!t.alive) return;
  const spr = sprites[t.type];
  const inflate = tellAmt(t);
  if (!spr) { drawEnemyVector(ctx, t, time, player, inflate); return; }
  const g = Math.max(0.01, easeOutBack(t.grow));
  const W = t.r * t.T.sw, H = W / spr.aspect;
  const br = Math.sin(time * (t.type === 'bruto' ? 2.2 : 4) + t.phase) * 0.035; // respiración gelatinosa
  const sx = g * (1 + 0.2 * t.hit + br + inflate), sy = g * (1 - 0.16 * t.hit - br + inflate * 0.8);
  const flipX = t.T.faceL ? -t.face : t.face;
  ctx.save();
  ctx.translate(t.x + (inflate ? Math.sin(time * 70) * 1.5 : 0), enemyBaseY(t) + t.r * 0.04);
  ctx.scale(flipX * sx, sy);
  ctx.drawImage(spr.cv, -W / 2, -H, W, H);
  if (inflate) { ctx.globalAlpha = inflate * 1.4; ctx.drawImage(silhouette(spr, '#FF4FA3'), -W / 2, -H, W, H); }
  if (t.slow > 0) { ctx.globalAlpha = 0.42; ctx.drawImage(silhouette(spr, COLORS.cyan), -W / 2, -H, W, H); }
  if (t.flash > 0) { ctx.globalAlpha = Math.min(1, t.flash * 1.25); ctx.drawImage(silhouette(spr, '#ffffff'), -W / 2, -H, W, H); }
  ctx.globalAlpha = 1;
  ctx.restore();
  drawExtras(ctx, t, time, enemyBaseY(t) - H * sy * 0.92);
}

// Corona del Bruto Rey y estrellitas de aturdido (sobre la cabeza, top = Y de la coronilla)
function drawExtras(ctx, t, time, top) {
  if (t.king) {
    const cs = sprites.hatCrown, w = t.r * 1.25;
    ctx.save();
    ctx.translate(t.x + t.face * t.r * 0.05, top + Math.sin(time * 3) * 2);
    ctx.rotate(0.08 * t.face);
    if (cs) ctx.drawImage(cs.cv, -w / 2, -w / cs.aspect * 0.8, w, w / cs.aspect);
    else {
      ctx.beginPath();
      ctx.moveTo(-w / 2, 0); ctx.lineTo(-w / 2, -w * 0.42); ctx.lineTo(-w / 4, -w * 0.2); ctx.lineTo(0, -w * 0.5);
      ctx.lineTo(w / 4, -w * 0.2); ctx.lineTo(w / 2, -w * 0.42); ctx.lineTo(w / 2, 0); ctx.closePath();
      ctx.fillStyle = COLORS.gold; ctx.fill(); ctx.lineWidth = OUTLINE_W; ctx.strokeStyle = OUT; ctx.lineJoin = 'round'; ctx.stroke();
      ctx.fillStyle = COLORS.red; ctx.beginPath(); ctx.arc(0, -w * 0.14, w * 0.07, 0, TAU); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }
  if (t.frozen > 0) {   // Cristalización: cristales de hielo sobre la cabeza
    ctx.lineWidth = 2.5; ctx.strokeStyle = OUT;
    for (let i = -1; i <= 1; i++) {
      const x = t.x + i * t.r * 0.45, y = top + 2 - (i ? 0 : 8), h = i ? 14 : 20;
      ctx.beginPath(); ctx.moveTo(x, y - h); ctx.lineTo(x + 6, y - h * 0.4); ctx.lineTo(x, y); ctx.lineTo(x - 6, y - h * 0.4); ctx.closePath();
      ctx.fillStyle = i ? '#BFEFFF' : '#E6F8FF'; ctx.fill(); ctx.stroke();
    }
  } else if (t.stun > 0) {
    for (let i = 0; i < 3; i++) {
      const a = time * 6 + (i / 3) * TAU, x = t.x + Math.cos(a) * t.r * 0.7, y = top - 6 + Math.sin(a) * t.r * 0.22;
      sparklePath(ctx, x, y, 8, a);
      ctx.fillStyle = COLORS.gold; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = OUT; ctx.stroke();
    }
  }
}

// Barra de vida tipo píldora (después del Y-sort para que no la tapen los props).
// v3.8 — Aviso claro antes de atacar: globo «!» amarillo que late sobre la cabeza durante el aviso
function drawTellMark(ctx, t) {
  const k = t.tell > 0 ? 1 - t.tell / (t.tellDur || 1) : 1 - t.kingTell / (t.kingTellDur || KING.tell);
  const s = (t.king ? 1.25 : 1) * (0.85 + 0.25 * Math.sin(k * Math.PI * 3)), x = t.x, y = enemyTop(t) - (t.hp < t.max ? 30 : 18);
  ctx.save();
  ctx.translate(x, y); ctx.scale(s, s);
  ctx.beginPath(); ctx.arc(0, 0, 12, 0, TAU);
  ctx.fillStyle = k > 0.6 ? '#FF4D6D' : '#FFD23F'; ctx.fill();
  ctx.lineWidth = 3.5; ctx.strokeStyle = OUT; ctx.stroke();
  ctx.fillStyle = OUT;
  ctx.fillRect(-2.2, -7.5, 4.4, 9);
  ctx.beginPath(); ctx.arc(0, 5.5, 2.4, 0, TAU); ctx.fill();
  ctx.restore();
}

export function drawEnemyBars(ctx) {
  for (const t of enemies) {
    if (t.alive && !t.T.boss && (t.tell > 0 || t.kingTell > 0)) drawTellMark(ctx, t);
    if (!t.alive || t.hp >= t.max || t.T.boss) continue; // el jefe usa la barra grande del HUD
    const w = t.r * 1.6, h = 7, x = t.x - w / 2, y = enemyTop(t) - 12;
    ctx.fillStyle = OUT; ctx.beginPath(); ctx.roundRect(x - 2, y - 2, w + 4, h + 4, 5); ctx.fill();
    ctx.fillStyle = COLORS.red; ctx.beginPath(); ctx.roundRect(x, y, Math.max(0, w * t.hp / t.max), h, 3.5); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(x + 2, y + 1, Math.max(0, w * t.hp / t.max - 4), 2);
  }
}

// ---------- Fallback vectorial (si falta el PNG) ----------
const BN = 14;
const bx = new Float32Array(BN), by = new Float32Array(BN);

function horn(ctx, side, r) {
  ctx.beginPath();
  ctx.moveTo(side * r * 0.28, -r * 0.78);
  ctx.quadraticCurveTo(side * r * 0.55, -r * 1.25, side * r * 0.72, -r * 1.12);
  ctx.quadraticCurveTo(side * r * 0.66, -r * 0.82, side * r * 0.62, -r * 0.6);
  ctx.closePath();
  ctx.fillStyle = COLORS.inkDark; ctx.fill();
  ctx.lineWidth = OUTLINE_W * 0.8; ctx.strokeStyle = OUT; ctx.stroke();
}

function drawEnemyVector(ctx, t, time, player, inflate) {
  {
    const r = t.r;
    const s = Math.max(0.01, easeOutBack(t.grow));
    ctx.save();
    ctx.translate(t.x, t.y + r * 0.6);
    ctx.scale(s * (1 + 0.18 * t.hit + inflate), s * (1 - 0.18 * t.hit + inflate));
    ctx.translate(0, -r * 0.6);

    if (t.type !== 'manchador') { horn(ctx, -1, r); horn(ctx, 1, r); }

    dropPoints(bx, by, BN, r, time, 0.05, 0.12, t.phase);
    smoothClosed(ctx, bx, by, BN);
    ctx.fillStyle = COLORS.ink; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = COLORS.inkDark;
    ctx.beginPath(); ctx.rect(-r * 2, -r * 2, r * 4, r * 4);
    ctx.ellipse(-r * 0.15, -r * 0.2, r * 0.98, r * 0.88, 0, 0, TAU);
    ctx.fill('evenodd');
    if (t.slow > 0) { ctx.fillStyle = 'rgba(41,197,246,0.4)'; ctx.fillRect(-r * 2, -r * 2, r * 4, r * 4); }
    if (t.flash > 0) { ctx.globalAlpha = Math.min(1, t.flash * 1.2); ctx.fillStyle = '#ffffff'; ctx.fillRect(-r * 2, -r * 2, r * 4, r * 4); ctx.globalAlpha = 1; }
    ctx.restore();
    smoothClosed(ctx, bx, by, BN);
    ctx.lineWidth = OUTLINE_W; ctx.strokeStyle = OUT; ctx.lineJoin = 'round'; ctx.stroke();
    glossArc(ctx, 0, r * 0.05, r * 0.68, r * 0.12, 0.55);

    // Ojos amarillos que miran a Kromi
    let lx = 0, ly = 0;
    if (player) { const dx = player.x - t.x, dy = player.y - t.y, d = Math.hypot(dx, dy) || 1; lx = dx / d; ly = dy / d; }
    for (let side = -1; side <= 1; side += 2) {
      const cx = side * r * 0.3, cy = -r * 0.02;
      ctx.fillStyle = COLORS.gold;
      ctx.beginPath(); ctx.ellipse(cx, cy, r * 0.17, r * 0.14, 0, 0, TAU); ctx.fill();
      ctx.lineWidth = 2.2; ctx.strokeStyle = OUT; ctx.stroke();
      ctx.fillStyle = OUT;
      ctx.beginPath(); ctx.arc(cx + lx * r * 0.06, cy + ly * r * 0.05 + r * 0.02, r * 0.075, 0, TAU); ctx.fill();
    }
    // Cejas enojadas
    ctx.strokeStyle = OUT; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-r * 0.52, -r * 0.3); ctx.lineTo(-r * 0.12, -r * 0.16);
    ctx.moveTo(r * 0.52, -r * 0.3); ctx.lineTo(r * 0.12, -r * 0.16);
    ctx.stroke();
    // Boca: ceño fruncido o grito al recibir golpe
    if (t.hit > 0.2) {
      ctx.fillStyle = '#1a1326';
      ctx.beginPath(); ctx.ellipse(0, r * 0.38, r * 0.16, r * 0.12 * (0.6 + t.hit), 0, 0, TAU); ctx.fill();
    } else {
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, r * 0.5, r * 0.16, Math.PI * 1.2, Math.PI * 1.8); ctx.stroke();
    }
    ctx.restore();
    drawExtras(ctx, t, time, t.y - r * 1.1 * s);

  }
}
