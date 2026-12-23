// El Tintero Mayor (boss-tintero.webp): jefe final de la Pradera Prisma. Es un enemigo más de enemies.js
// (le pegan disparos y Rayo), pero con su propia IA de 2 fases y telegrafiados muy claros:
//  Fase 1 (100–50%): avance pesado, aplastón con círculo rojo (1 s) + anillo de 6 gotas, invoca Goteros.
//  Fase 2 (<55%):    más rápido, ráfagas de 3 proyectiles, embestidas con carril rojo de aviso y (v3.8)
//                    doble salto con anillo de tinta en cada aterrizaje + ráfaga en espiral.
import { diff, scaledAi } from './difficulty.js';
import { BOSS, COLORS, RAINBOW, OUTLINE_W } from './config.js';
import { TAU, rand, clamp, easeOutBack } from './utils/math.js';
import { sprites, silhouette, atlases } from './assets.js';
import { area } from './world.js';
import { collideWalls } from './walls.js';
import { fireInk, INK_ORB } from './projectiles.js';
import { dropInk, suckInk, INK_LIFE } from './inkpools.js';
import { postureHit } from './posture.js';
import { shieldUp, burstShield } from './shield.js';
import { shoutText } from './reactions.js';
import { hurtPlayer } from './player.js';
import { enemies, spawnEnemy, damageEnemy } from './enemies.js';
import { burst, splash, sparkles, haptic, emit } from './fx.js';
import { addShake } from './camera.js';
import { showBanner } from './hud.js';
import { OUT, floorShadow } from './render/toon.js';
import { sfxSlam, sfxRoar, sfxCharge, sfxBossShot } from './audio.js';

// El Tintero Mayor escalado por Maestría (difficulty.js): ritmo, avisos, anillos/espirales, embestida y esbirros
const BOSS_SPEC = {
  cd: ['slamCd', 'summonCd', 'burstCd', 'dashCd', 'jump2Cd', 'spiralCd', 'rainCd', 'vacuumCd'],
  tell: ['slamTell', 'burstTell', 'dashTell', 'jump2Tell', 'jump2TellB', 'spiralTell', 'rainTell'],
  dashSpeed: ['dashSpeed'], dashTime: ['dashTime'],
  shots: ['ringN', 'jump2Ring', 'spiralN', 'rainN'], adds: ['maxAdds'],
};
const bossAi = () => scaledAi(BOSS, BOSS_SPEC);

export function initBoss(e) {
  Object.assign(e, {
    bs: 'intro', bt: 1.2, p2: false, invul: true, z: 0, sx: 0, sy: 0, tx: 0, ty: 0, ddx: 0, ddy: 1,
    cdSlam: 2.2, cdSummon: 4.5, cdBurst: 1.5, cdDash: 3, shots: 0, shotT: 0, stepT: 0, lean: 0, moved: 0,
    // Animación (animator.js): impacto del aplastón (frame 3 de slam), cierre de la ráfaga y mareo tras chocar
    slamHit: 0, burstRec: 0, dazed: false, burstTellDur: bossAi().burstTell,
    jumps: 0, slamTellDur: bossAi().slamTell, cdJump2: 2.5, cdSpiral: 4, spiralLeft: 0, spiralA: 0,
    // Parte 3: Lluvia de Goterones, Aspiradora de Tinta (al 60 %) y 2.º anillo concéntrico del doble salto
    cdRain: 4.5, vacDone: false, cdVac: 0, ring2T: 0, ring2X: 0, ring2Y: 0, ring2N: 0, vacK: 0,
  });
}

// ---------- Lluvia de Goterones: sombras telegrafiadas 0,9 s antes de caer ----------
const drops = Array.from({ length: 8 }, () => ({ on: false, x: 0, y: 0, t: 0, T: 1 }));
function rain(pl) {
  const B = bossAi();
  for (let i = 0; i < B.rainN; i++) {
    const d = drops.find((q) => !q.on);
    if (!d) break;
    const a = rand(0, TAU), r = i === 0 ? 0 : rand(70, B.rainSpread);
    d.on = true;
    d.x = clamp(pl.x + Math.cos(a) * r, area.wall + 50, area.w - area.wall - 50);
    d.y = clamp(pl.y + Math.sin(a) * r * 0.7, area.wall + 70, area.h - area.wall - 40);
    d.T = d.t = B.rainTell + i * 0.12;
  }
}
function updateRain(dt, pl) {
  const B = bossAi();
  for (const d of drops) {
    if (!d.on || (d.t -= dt) > 0) continue;
    d.on = false;
    const dx = pl.x - d.x, dy = pl.y - d.y, dd = Math.hypot(dx, dy * 1.4) || 1;
    if (!pl.dead && dd < B.rainR + pl.r * 0.5) hurtPlayer(B.rainDmg, dx / dd, dy / dd, 1.4);
    splash(d.x, d.y, 26, COLORS.ink);
    burst(d.x, d.y, COLORS.ink, 10, 220, { size: 4.5, life: 0.4, up: 60 });
    if (Math.random() < 0.4) dropInk(d.x, d.y + 6, rand(28, 36) * diff.puddle, INK_LIFE.boss);
    addShake(0.12);
  }
}
export function clearBossExtras() { for (const d of drops) d.on = false; }

// Aspiradora cortada (Escudo Prismático cerca o Alquimia Nv. 2+): daño masivo de Postura y se marea
export function cutVacuum(e, x, y) {
  if (e?.bs !== 'vacuum' || Math.hypot(e.x - x, e.y - y) > 440) return false;
  const B = bossAi();
  shoutText(e.x, e.y - e.r * 2.8, '¡SUCCIÓN CORTADA!', '#FFFFFF', '#FFB82E');
  showBanner('¡SUCCIÓN CORTADA!', 'Postura del Tintero muy dañada', 1.4);
  burst(e.x, e.y - e.r * 0.5, '#FFB82E', 20, 360, { size: 5.5, life: 0.55 });
  addShake(0.6); haptic([30, 20, 50]);
  e.dazed = true;
  setState(e, 'recover', 1.3);
  damageEnemy(e, B.vacuumCutDmg, 0, 1, { color: '#FFB82E', numColor: '#FFE08A', noPst: true });
  postureHit(e, B.vacuumCut);
  return true;
}

const addsAlive = () => { let n = 0; for (const e of enemies) if (e.alive && e.type !== 'tintero') n++; return n; };

function setState(e, s, t) { e.bs = s; e.bt = t; }

function landSlam(e, pl, ringN = bossAi().ringN) {
  const B = bossAi();
  e.slamHit = 0.24;   // frame 3 (impacto) exactamente al aterrizar
  addShake(0.75);
  haptic([40, 30, 40]);
  sfxSlam();
  for (let i = 0; i < 3; i++) { const a = rand(0, TAU); dropInk(e.x + Math.cos(a) * B.slamR * 0.8, e.y + e.r * 0.5 + Math.sin(a) * B.slamR * 0.4, rand(36, 48) * diff.puddle, INK_LIFE.boss); }
  splash(e.x, e.y + e.r * 0.6, 60, COLORS.ink);
  burst(e.x, e.y + e.r * 0.5, COLORS.ink, 18, 360, { size: 6, life: 0.6 });
  burst(e.x, e.y + e.r * 0.5, '#ffffff', 1, 0, { kind: 2, size: B.slamR * 2, life: 0.35 });
  const dx = pl.x - e.x, dy = pl.y - e.y, d = Math.hypot(dx, dy) || 1;
  if (!pl.dead && d < B.slamR + pl.r * 0.5) hurtPlayer(B.slamDmg, dx / d, dy / d, 2.2);
  // Anillo de gotas esquivables (desfasado en cada aplastón)
  const off = rand(0, TAU);
  for (let i = 0; i < ringN; i++) {
    const a = off + (i / ringN) * TAU;
    fireInk(e.x + Math.cos(a) * e.r, e.y + Math.sin(a) * e.r * 0.6, Math.cos(a), Math.sin(a), B.ringSpeed, B.inkDmg);
  }
}

// Marca el círculo del aplastón donde está Kromi (no lo persigue: se puede esquivar)
function markSlam(e, pl, tell) {
  e.tx = clamp(pl.x, area.wall + 70, area.w - area.wall - 70);
  e.ty = clamp(pl.y, area.wall + 90, area.h - area.wall - 50);
  e.slamTellDur = tell;
  setState(e, 'slamTell', tell);
}

function summon(e) {
  const n = 2 + diff.extraAdds;   // Maestría: esbirros extra por invocación
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1, row = i >> 1;
    const x = clamp(e.x + side * (e.r + 70 + row * 50), area.wall + 60, area.w - area.wall - 60), y = clamp(e.y + 40 + row * 60, area.wall + 60, area.h - area.wall - 60);
    const g = spawnEnemy('gotero', x, y);
    if (g) { burst(x, y, COLORS.ink, 12, 200, { size: 4.5, up: 90 }); splash(x, y + 10, 22, COLORS.ink); }
  }
  e.hit = 0.8;
}

export function updateBoss(e, dt, pl) {
  const B = bossAi(), T = e.T;
  e.bt -= dt;
  e.slamHit = Math.max(0, e.slamHit - dt);
  e.burstRec = Math.max(0, e.burstRec - dt);
  updateRain(dt, pl);
  if (e.ring2T > 0 && (e.ring2T -= dt) <= 0) {   // Doble Salto Entintado: anillo concéntrico desfasado
    const off = rand(0, TAU);
    for (let i = 0; i < e.ring2N; i++) { const a = off + ((i + 0.5) / e.ring2N) * TAU; fireInk(e.ring2X + Math.cos(a) * e.r * 0.6, e.ring2Y + Math.sin(a) * e.r * 0.4, Math.cos(a), Math.sin(a), B.ringSpeed * 0.8, B.inkDmg); }
  }
  const dx = pl.x - e.x, dy = pl.y - e.y, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d;
  let tx = 0, ty = 0;
  const speed = e.p2 ? B.speed2 : T.speed;

  // Cambio de fase: rugido, onda que empuja y breve invulnerabilidad
  if (!e.p2 && e.hp <= e.max * B.p2At) {   // inmediato (bossGates.js)
    e.p2 = true; e.invul = true; e.z = 0;
    setState(e, 'roar', B.roar);
    showBanner('¡FASE 2!', 'El Tintero se enfurece', 1.8);
    sfxRoar();
    addShake(0.9);
    haptic([60, 40, 60]);
    for (const c of RAINBOW) burst(e.x, e.y, c, 2, 300, { size: 5 });
    burst(e.x, e.y, COLORS.ink, 24, 420, { size: 6, life: 0.7 });
    if (d < 300 && !pl.dead) { pl.vx += nx * 520; pl.vy += ny * 520; }
  }

  switch (e.bs) {
    case 'intro':
    case 'roar':
      e.hit = Math.max(e.hit, 0.5 + 0.5 * Math.sin(e.bt * 30));
      if (e.bt <= 0) { e.invul = false; setState(e, 'walk', 0); }
      break;
    case 'walk': {
      tx = nx * speed; ty = ny * speed;
      e.cdRain -= dt; e.cdVac -= dt;
      // Aspiradora de Tinta (Examen del Mundo 1): al bajar del 60 % y luego cada 16 s
      if (e.hp <= e.max * B.vacuumAt && (!e.vacDone || e.cdVac <= 0)) {
        e.vacDone = true; e.cdVac = B.vacuumCd; e.vacK = 0;
        setState(e, 'vacuum', B.vacuumTime);
        showBanner('¡ASPIRADORA DE TINTA!', 'Córtala con el Escudo Prismático o Alquimia Nv. 2', 1.8);
        sfxRoar(); addShake(0.4);
        break;
      }
      if (e.cdRain <= 0 && d < 700) {   // Lluvia de Goterones (ambas fases)
        e.cdRain = B.rainCd * (e.p2 ? 0.8 : 1);
        setState(e, 'rainTell', 0.6); rain(pl);
        sfxBossShot();
        break;
      }
      // Pasos pesados
      e.stepT -= dt;
      if (e.stepT <= 0) { e.stepT = e.p2 ? 0.42 : 0.62; addShake(0.12); emit(e.x + rand(-30, 30), e.y + e.r * 0.8, COLORS.ink, { vx: rand(-40, 40), vy: -40, grav: 300, life: 0.4, size: 4 }); }
      if (!e.p2) {
        e.cdSlam -= dt; e.cdSummon -= dt;
        if (e.cdSummon <= 0 && addsAlive() < B.maxAdds) { e.cdSummon = B.summonCd; summon(e); }
        else if (e.cdSlam <= 0 && d < 560) {
          // Marca el círculo donde está Kromi (no lo persigue: se puede esquivar)
          markSlam(e, pl, B.slamTell);
        }
      } else {
        e.cdDash -= dt; e.cdBurst -= dt; e.cdJump2 -= dt; e.cdSpiral -= dt;
        if (e.cdJump2 <= 0 && d < 620) {
          // Doble salto: marca a Kromi, cae, y vuelve a saltar enseguida hacia donde esté
          e.jumps = 2; e.cdJump2 = B.jump2Cd;
          markSlam(e, pl, B.jump2Tell);
        } else if (e.cdSpiral <= 0 && d < 680) {
          e.cdSpiral = B.spiralCd;
          setState(e, 'burstTell', B.spiralTell); e.burstTellDur = B.spiralTell; e.spiral = true;
          burst(e.x, e.y - e.r, '#ffffff', 1, 0, { kind: 2, size: 90, life: 0.35 });
        } else if (e.cdDash <= 0 && d < 700) {
          e.ddx = nx; e.ddy = ny;           // dirección fija desde el aviso
          setState(e, 'dashTell', B.dashTell);
          sfxCharge(false);
        } else if (e.cdBurst <= 0 && d < 640) {
          setState(e, 'burstTell', B.burstTell); e.burstTellDur = B.burstTell; e.spiral = false;
        }
      }
      break;
    }
    case 'rainTell':
      e.hit = Math.max(e.hit, 0.4);
      if (e.bt <= 0) setState(e, 'walk', 0);
      break;
    case 'vacuum': {
      // Succiona los charcos: cada uno le devuelve Postura; también atrae un poco a Kromi
      const got = suckInk(e.x, e.y + e.r * 0.5, dt, B.vacuumSpeed, B.vacuumR);
      e.pst = Math.min(e.pstMax || 0, (e.pst || 0) + got * B.vacuumRegen + 3 * dt);
      e.vacK += dt;
      if (!pl.dead && d < 620) { pl.vx -= nx * 260 * dt; pl.vy -= ny * 260 * dt; }
      if (Math.random() < 0.7) { const a = rand(0, TAU), R = rand(160, 420); emit(e.x + Math.cos(a) * R, e.y + Math.sin(a) * R * 0.6, Math.random() < 0.5 ? COLORS.ink : '#9B5DE5', { vx: -Math.cos(a) * R * 1.6, vy: -Math.sin(a) * R, life: 0.55, size: 4, drag: 0.5 }); }
      // Escudo Prismático pegado a la boca (< 220 px): la cúpula detona su pulso y se gasta para cortar la succión
      if (shieldUp() && d < 220) { burstShield(); cutVacuum(e, pl.x, pl.y); break; }
      if (e.bt <= 0) setState(e, 'recover', 0.5);
      break;
    }
    case 'slamTell':
      if (e.bt <= 0) { e.sx = e.x; e.sy = e.y; setState(e, 'slamAir', B.slamAir); }
      break;
    case 'slamAir': {
      const k = 1 - Math.max(0, e.bt) / B.slamAir;
      e.x = e.sx + (e.tx - e.sx) * k; e.y = e.sy + (e.ty - e.sy) * k;
      e.z = Math.sin(k * Math.PI) * 150;
      e.vx = e.vy = 0;
      if (e.bt <= 0) {
        e.z = 0; e.x = e.tx; e.y = e.ty;
        if (e.jumps > 0) {   // Fase 2: doble salto (anillo más denso; el segundo aviso es más corto)
          e.jumps--;
          landSlam(e, pl, B.jump2Ring);
          e.ring2T = B.ring2Delay; e.ring2X = e.x; e.ring2Y = e.y; e.ring2N = B.jump2Ring;   // 2.º anillo concéntrico
          if (e.jumps > 0) { markSlam(e, pl, B.jump2TellB); break; }
          setState(e, 'recover', B.slamRecover);
        } else { landSlam(e, pl); e.cdSlam = B.slamCd; setState(e, 'recover', B.slamRecover); }
      }
      break;
    }
    case 'recover':
      if (e.bt <= 0) { e.dazed = false; setState(e, 'walk', 0); }
      break;
    case 'burstTell':
      if (e.bt <= 0) {
        if (e.spiral) { e.spiralLeft = B.spiralN; e.spiralA = Math.atan2(ny, nx); e.shotT = 0; setState(e, 'spiral', 3); sfxRoar(); }
        else { e.shots = 3 + (diff.extraShots >> 1); e.shotT = 0; setState(e, 'burst', 1); }
      }
      break;
    case 'spiral':   // Ráfaga en espiral: 2 brazos que giran (huecos regulares para colarse)
      e.shotT -= dt;
      while (e.shotT <= 0 && e.spiralLeft > 0) {
        e.shotT += B.spiralGap; e.spiralLeft--;
        e.spiralA += B.spiralStep;
        for (let k = 0; k < B.spiralArms; k++) {
          const a = e.spiralA + (k / B.spiralArms) * TAU;
          fireInk(e.x + Math.cos(a) * e.r * 0.8, e.y - e.r * 0.2 + Math.sin(a) * e.r * 0.5, Math.cos(a), Math.sin(a), B.spiralSpeed, B.inkDmg);
        }
        e.hit = 0.5;
        if (e.spiralLeft % 4 === 0) sfxBossShot();
      }
      if (e.spiralLeft <= 0) {   // remate: 1 Orbe Dorado parriable (devuélvelo con el Dash: −25 % de Postura)
        fireInk(e.x + nx * e.r * 0.8, e.y - e.r * 0.3 + ny * e.r * 0.5, nx, ny, B.orbSpeed, B.orbDmg, INK_ORB);
        e.burstRec = 0.35; setState(e, 'walk', 0);
      }
      break;
    case 'burst':
      e.shotT -= dt;
      if (e.shotT <= 0 && e.shots > 0) {
        e.shotT = B.burstGap; e.shots--;
        fireInk(e.x + nx * e.r * 0.8, e.y - e.r * 0.3 + ny * e.r * 0.5, nx, ny, B.burstSpeed, B.inkDmg);
        e.hit = 0.7; sfxBossShot();
      }
      if (e.shots === 0 && e.shotT <= 0) { e.cdBurst = B.burstCd; e.burstRec = 0.3; setState(e, 'walk', 0); }
      break;
    case 'dashTell':
      e.lean = Math.min(1, e.lean + dt * 3);
      if (e.bt <= 0) { e.moved = 0; setState(e, 'dash', B.dashTime); sfxCharge(true); }
      break;
    case 'dash': {
      const px = e.x, py = e.y;
      e.vx = e.ddx * B.dashSpeed; e.vy = e.ddy * B.dashSpeed;
      e.x = clamp(e.x + e.vx * dt, area.wall + 40, area.w - area.wall - 40);
      e.y = clamp(e.y + e.vy * dt, area.wall + 40, area.h - area.wall - 40);
      collideWalls(e, 0, e.r * 0.8);
      const step = Math.hypot(e.x - px, e.y - py);
      if (Math.random() < 0.7) splash(e.x - e.ddx * 30 + rand(-20, 20), e.y + e.r * 0.6, rand(12, 22), COLORS.ink);
      if (!pl.dead && d < e.r + pl.r) hurtPlayer(B.dashDmg, e.ddx, e.ddy, 2.5);
      // Choca con un muro o el borde → aturdido
      if (step < B.dashSpeed * dt * 0.4 || e.bt <= 0) {
        e.dazed = e.bt > 0;   // chocó contra un muro: frame de mareo mientras se recupera
        if (e.bt > 0) { addShake(0.6); burst(e.x + e.ddx * e.r, e.y, '#ffffff', 10, 260, { size: 4 }); haptic(30); }
        e.lean = 0; e.cdDash = B.dashCd; e.vx *= 0.2; e.vy *= 0.2;
        setState(e, 'recover', e.bt > 0 ? 1.0 : 0.5);
      }
      return; // movimiento propio
    }
  }

  // Movimiento normal (no durante el salto ni la embestida)
  if (e.bs !== 'slamAir') {
    const k = 1 - Math.exp(-T.accel * dt);
    e.vx += (tx - e.vx) * k; e.vy += (ty - e.vy) * k;
    e.x = clamp(e.x + e.vx * dt, area.wall + 40, area.w - area.wall - 40);
    e.y = clamp(e.y + e.vy * dt, area.wall + 40, area.h - area.wall - 40);
    collideWalls(e, 0, e.r * 0.8);
  }
  // Contacto (no en el aire)
  if (e.z < 20 && e.atkCd <= 0 && !pl.dead && d < e.r + pl.r + 6) {
    if (hurtPlayer(T.dmg, nx, ny, 2)) e.atkCd = 1;
  }
  if (Math.abs(dx) > 16 && e.bs !== 'dash') e.face = dx > 0 ? 1 : -1;
}

// ---------- Dibujo ----------
// Capa de suelo: círculo del aplastón y carril de la embestida.
export function drawBossGround(ctx, e, time) {
  for (const d of drops) {   // sombras de la Lluvia de Goterones (crecen hasta el impacto)
    if (!d.on) continue;
    const k = 1 - Math.max(0, d.t) / d.T, R = BOSS.rainR;
    ctx.save();
    ctx.translate(d.x, d.y); ctx.scale(1, 0.6);
    ctx.fillStyle = `rgba(42,31,61,${0.18 + 0.35 * k})`;
    ctx.beginPath(); ctx.arc(0, 0, R * (0.35 + 0.65 * k), 0, TAU); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = '#FF4D6D'; ctx.setLineDash([10, 8]); ctx.lineDashOffset = -time * 50;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
  }
  if (!e || !e.alive) return;
  const B = bossAi();
  if (e.bs === 'vacuum') {   // remolino de la Aspiradora
    ctx.save();
    ctx.translate(e.x, e.y + e.r * 0.5); ctx.scale(1, 0.6);
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(155,93,229,0.55)';
    for (let i = 0; i < 3; i++) {
      const R = ((time * 260 + i * 150) % 450) + 40;
      ctx.globalAlpha = 1 - R / 490;
      ctx.beginPath(); ctx.arc(0, 0, 490 - R, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }
  if (e.bs === 'slamTell' || e.bs === 'slamAir') {
    const k = e.bs === 'slamTell' ? 1 - e.bt / e.slamTellDur : 1;
    ctx.save();
    ctx.translate(e.tx, e.ty);
    ctx.fillStyle = 'rgba(255,77,109,0.18)';
    ctx.beginPath(); ctx.arc(0, 0, B.slamR, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,77,109,0.35)';
    ctx.beginPath(); ctx.arc(0, 0, B.slamR * k, 0, TAU); ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = '#FF4D6D';
    ctx.setLineDash([18, 12]); ctx.lineDashOffset = -time * 60;
    ctx.beginPath(); ctx.arc(0, 0, B.slamR, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
  if (e.bs === 'dashTell') {
    const L = 560, W = e.r * 1.7, k = 1 - e.bt / B.dashTell;
    ctx.save();
    ctx.translate(e.x, e.y + e.r * 0.5);
    ctx.rotate(Math.atan2(e.ddy, e.ddx));
    ctx.fillStyle = `rgba(255,77,109,${0.15 + 0.2 * k})`;
    ctx.beginPath(); ctx.roundRect(0, -W / 2, L, W, W / 2); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = '#FF4D6D'; ctx.stroke();
    // Chevrons que corren hacia delante
    ctx.fillStyle = '#FF4D6D';
    for (let i = 0; i < 5; i++) {
      const x = ((time * 260 + i * 110) % L);
      ctx.beginPath(); ctx.moveTo(x, -W * 0.28); ctx.lineTo(x + 26, 0); ctx.lineTo(x, W * 0.28); ctx.lineTo(x + 10, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
}

export function drawBossShadow(ctx, e) {
  const g = Math.max(0.01, easeOutBack(e.grow)) * (e.alive ? 1 : e.an.alpha), k = 1 / (1 + e.z / 160);
  floorShadow(ctx, e.x, e.y + e.r * e.T.base, e.r * 1.25 * g * k, e.r * 0.32 * g * k);
}

export function drawBoss(ctx, e, time) {
  const A = atlases.tintero;
  if (A) { drawBossFrame(ctx, e, time, A); return; }
  if (!e.alive) return;
  const spr = sprites.tintero;
  const g = Math.max(0.01, easeOutBack(e.grow));
  const B = bossAi();
  let sx = 1, sy = 1, jx = 0;
  if (e.bs === 'slamTell') { const k = 1 - e.bt / e.slamTellDur; sx = 1 + 0.18 * k; sy = 1 - 0.16 * k; jx = Math.sin(time * 50) * 2 * k; }
  else if (e.bs === 'slamAir') { sx = 0.88; sy = 1.14; }
  else if (e.bs === 'dashTell') { jx = Math.sin(time * 70) * 4; sx = 1.08; sy = 0.94; }
  else if (e.bs === 'burstTell') { const k = 1 - e.bt / e.burstTellDur; sx = sy = 1 + 0.12 * k; }
  else if (e.bs === 'roar' || e.bs === 'intro') { const k = Math.sin(time * 18) * 0.05; sx = 1.1 + k; sy = 1.06 - k; jx = Math.sin(time * 60) * 3; }
  const br = Math.sin(time * 2.2 + e.phase) * 0.03;
  sx *= g * (1 + 0.12 * e.hit + br); sy *= g * (1 - 0.1 * e.hit - br);
  const W = e.r * e.T.sw;
  ctx.save();
  ctx.translate(e.x + jx, e.y + e.r * e.T.base - e.z);
  ctx.scale(e.face * sx, sy);
  if (e.bs === 'dash') ctx.rotate(0.12 * Math.sign(e.ddx || 1) * e.face);
  if (spr) {
    const H = W / spr.aspect;
    ctx.drawImage(spr.cv, -W / 2, -H, W, H);
    // Fase 2: pulso rojizo de furia; telegrafiados en rosa; golpe en blanco
    const tell = e.bs === 'slamTell' || e.bs === 'dashTell' || e.bs === 'burstTell';
    if (e.p2) { ctx.globalAlpha = 0.12 + 0.1 * Math.sin(time * 6); ctx.drawImage(silhouette(spr, '#FF4D6D'), -W / 2, -H, W, H); }
    if (tell) { ctx.globalAlpha = 0.25 + 0.2 * Math.sin(time * 30); ctx.drawImage(silhouette(spr, '#FF4FA3'), -W / 2, -H, W, H); }
    if (e.flash > 0) { ctx.globalAlpha = Math.min(1, e.flash); ctx.drawImage(silhouette(spr, '#ffffff'), -W / 2, -H, W, H); }
    ctx.globalAlpha = 1;
  } else drawBossVector(ctx, e, W, time);
  ctx.restore();
}

// Frame del atlas (move / slam / barrage / hurt / defeat) anclado en su pivote. Los cuadros ya hacen el
// gesto: el squash procedural se reduce a la mitad para no exagerarlo.
function drawBossFrame(ctx, e, time, A) {
  const a = e.an, list = A[a.state] || A.move, fr = list[Math.min(a.f, list.length - 1)];
  const B = bossAi(), live = e.alive;
  const g = live ? Math.max(0.01, easeOutBack(e.grow)) : 1;
  let sx = 1, sy = 1, jx = 0;
  if (live) {
    if (e.bs === 'slamTell') { const k = 1 - e.bt / e.slamTellDur; sx = 1 + 0.08 * k; sy = 1 - 0.07 * k; jx = Math.sin(time * 50) * 2 * k; }
    else if (e.bs === 'slamAir') { sx = 0.95; sy = 1.06; }
    else if (e.bs === 'dashTell') { jx = Math.sin(time * 70) * 4; }
    else if (e.bs === 'roar' || e.bs === 'intro') { const k = Math.sin(time * 18) * 0.03; sx = 1.04 + k; sy = 1.02 - k; jx = Math.sin(time * 60) * 3; }
  }
  const br = live && a.state === 'move' ? Math.sin(time * 2.2 + e.phase) * 0.02 : 0;
  sx *= g * (1 + 0.08 * e.hit + br); sy *= g * (1 - 0.06 * e.hit - br);
  const k = (e.r * e.T.sw) / A.refW;
  const W = fr.w * k, H = fr.h * k, X = -fr.ax * k, Y = -fr.ay * k;
  const A0 = live ? 1 : a.alpha;
  ctx.save();
  ctx.translate(e.x + jx, e.y + e.r * e.T.base - e.z);
  ctx.scale(e.face * sx, sy);
  if (e.bs === 'dash' && live) ctx.rotate(0.12 * Math.sign(e.ddx || 1) * e.face);
  ctx.globalAlpha = A0;
  ctx.drawImage(fr.cv, X, Y, W, H);
  if (live) {
    // Fase 2: pulso rojizo de furia; telegrafiados en rosa; golpe en blanco
    const tell = e.bs === 'slamTell' || e.bs === 'dashTell' || e.bs === 'burstTell';
    if (e.p2) { ctx.globalAlpha = 0.12 + 0.1 * Math.sin(time * 6); ctx.drawImage(silhouette(fr, '#FF4D6D'), X, Y, W, H); }
    if (tell) { ctx.globalAlpha = 0.22 + 0.16 * Math.sin(time * 30); ctx.drawImage(silhouette(fr, '#FF4FA3'), X, Y, W, H); }
  }
  if (e.flash > 0) { ctx.globalAlpha = A0 * Math.min(1, e.flash); ctx.drawImage(silhouette(fr, '#ffffff'), X, Y, W, H); }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawBossVector(ctx, e, W, time) {
  ctx.lineWidth = OUTLINE_W * 1.3; ctx.strokeStyle = OUT; ctx.lineJoin = 'round';
  ctx.fillStyle = e.flash > 0 ? '#ffffff' : COLORS.ink;
  ctx.beginPath(); ctx.ellipse(0, -W * 0.38, W * 0.42, W * 0.4, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0, -6, W * 0.5, 14, 0, 0, TAU); ctx.fill(); ctx.stroke();
  // Corona
  ctx.fillStyle = COLORS.gold;
  ctx.beginPath();
  ctx.moveTo(-34, -W * 0.72); ctx.lineTo(-38, -W * 0.92); ctx.lineTo(-16, -W * 0.8); ctx.lineTo(0, -W * 0.98);
  ctx.lineTo(16, -W * 0.8); ctx.lineTo(38, -W * 0.92); ctx.lineTo(34, -W * 0.72); ctx.closePath(); ctx.fill(); ctx.stroke();
  // Ojos
  for (const s of [-1, 1]) {
    ctx.fillStyle = COLORS.gold; ctx.beginPath(); ctx.ellipse(s * 24, -W * 0.45, 13, 11, 0, 0, TAU); ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = '#1a1326'; ctx.beginPath(); ctx.ellipse(0, -W * 0.27, 30, 14 + Math.sin(time * 4) * 3, 0, 0, Math.PI); ctx.fill();
}
