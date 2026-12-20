// Lord Monocromo — jefe final de la Fortaleza de Obsidiana (Sala 7 del Mundo 3). Enemigo de enemies.js
// con IA de 3 fases (poses de world3-atlas):
//  Fase 1 (100–66 %): Martillo Bisel (salto → 2 anillos de tinta) y Lanzas del Vacío (4; la 4.ª, dorada,
//                     se puede tragar con el Dash). Al 80 % invoca 2 Sifones del Vacío.
//  Fase 2 (65–31 %):  Grietas de Ámbar en cruz giratoria, Robo de Paleta (escudo que resiste 1 de tus 3
//                     colores: se rompe al detonar una Reacción con los otros 2), doble embestida y
//                     refuerzos de Cazadores.
//  Fase 3 (30–0 %):   arena a oscuras, pose phase3_cracked, espiral de orbes doradas (parry) y, al 15 %,
//                     el Colapso de Color: se interrumpe con Alquimia o con el Rayo Arcoíris → aturdido 4 s.
import { ENEMY, COLORS, PIGMENT_KEYS, RAINBOW, OUTLINE_W } from './config.js';
import { LORD } from './data/fortress.js';
import { scaledAi, tellK } from './difficulty.js';
import { TAU, rand, clamp } from './utils/math.js';
import { area } from './world.js';
import { collideWalls } from './walls.js';
import { fireInk, INK_SPEAR, INK_SPEAR_GOLD, INK_ORB } from './projectiles.js';
import { hurtPlayer } from './player.js';
import { postureHit, breakPosture } from './posture.js';
import { enemies, spawnEnemy } from './enemies.js';
import { burst, haptic, emit } from './fx.js';
import { addShake } from './camera.js';
import { showBanner } from './hud.js';
import { shoutText, REACTIONS } from './reactions.js';
import { crackLine, spawnSiphons, setDarkness } from './hazards.js';
import { OTHER_PAIR } from './fortressFoes.js';
import { OUT } from './render/toon.js';
import { sfxRoar, sfxCharge, sfxBossShot, sfxShieldBreak, sfxShieldTink, sfxSlam, sfxDash } from './audio.js';

// Lord Monocromo escalado por Maestría (difficulty.js): ritmo, avisos, embestidas, anillos/espiral y Cazadores
const A_SPEC = {
  cd: ['hammer.cd', 'spears.cd', 'cross.cd', 'dash.cd', 'adds.cd', 'spiral.cd'],
  tell: ['hammer.tell', 'spears.tell', 'dash.tell'],
  dashSpeed: ['dash.speed'], dashTime: ['dash.time'],
  shots: ['hammer.ringN', 'spiral.n'], adds: ['adds.n', 'adds.max'],
};
let A = scaledAi(LORD.ai, A_SPEC);
const AMBER = '#FFB82E', VOID = '#2A2342';
const ELEM = { red: COLORS.red, cyan: COLORS.cyan, gold: COLORS.gold };
const ELEM_NAME = { red: 'ROJO', cyan: 'CIAN', gold: 'ORO' };

export function initLord(e) {
  A = scaledAi(LORD.ai, A_SPEC);
  Object.assign(e, {
    bs: 'intro', bt: 1.3, tellDur: 1.3, phase: 1, p2: false, invul: true, z: 0, zv: 0,
    cdHammer: 2.2, cdSpears: 3.5, cdCross: 2, cdDash: 3, cdAdds: 6, cdSpiral: 2, cdTheft: 1.5,
    siphons: false, theft: null, tshield: 0, tshieldMax: 0, tshieldHit: 0, crossA: 0,
    tx: 0, ty: 0, ddx: 0, ddy: 1, dashN: 0, ringsLeft: 0, ringT: 0, spearsLeft: 0, spearT: 0,
    spiralLeft: 0, spiralT: 0, spiralA: 0, collapseDone: false, interrupt: 0, slamHit: false, drift: 1, dashHit: false,
  });
}
function setSt(e, s, t) { e.bs = s; e.bt = t; e.tellDur = t; }
// Panel DEV: Lord aparece ya en la fase de esa fracción de vida
export function devLordPhase(e, frac) {
  e.hp = Math.max(1, Math.round(e.max * frac));
  e.siphons = frac <= A.siphonAt;
  if (frac <= A.p3) { e.phase = 3; e.p2 = true; setDarkness(true); }
  else if (frac <= A.p2) { e.phase = 2; e.p2 = true; }
}
const huntersAlive = () => { let n = 0; for (const q of enemies) if (q.alive && q.type === 'cazador_relampago') n++; return n; };

function phaseShift(e, n, pl) {
  e.phase = n; e.p2 = true; e.invul = true;
  setSt(e, 'roar', 1.3);
  e.z = 0; e.zv = 0;
  sfxRoar(); addShake(1); haptic([60, 40, 60]);
  burst(e.x, e.y - e.r, AMBER, 26, 440, { size: 6, life: 0.7 });
  burst(e.x, e.y - e.r, '#ffffff', 1, 0, { kind: 2, size: 320, life: 0.45 });
  const dx = pl.x - e.x, dy = pl.y - e.y, d = Math.hypot(dx, dy) || 1;
  if (d < 320 && !pl.dead) { pl.vx += (dx / d) * 560; pl.vy += (dy / d) * 560; }
  if (n === 2) showBanner('¡FASE 2!', 'Lord Monocromo roba tu paleta', 1.8);
  else { showBanner('¡FASE 3!', 'La Fortaleza se apaga…', 1.8); setDarkness(true); }
}

function slam(e, pl) {
  const H = A.hammer, dx = pl.x - e.x, dy = pl.y - e.y, d = Math.hypot(dx, dy) || 1;
  if (!pl.dead && d < H.slamR + pl.r * 0.5) hurtPlayer(H.slamDmg, dx / d, dy / d, 2.4);
  burst(e.x, e.y + e.r * 0.4, VOID, 24, 380, { size: 6, life: 0.6 });
  burst(e.x, e.y + e.r * 0.4, AMBER, 10, 300, { size: 5, life: 0.5 });
  burst(e.x, e.y, '#ffffff', 1, 0, { kind: 2, size: H.slamR * 2, life: 0.35 });
  addShake(0.9); haptic([40, 30, 60]); sfxSlam();
  e.ringsLeft = H.rings; e.ringT = 0;
}
function ring(e) {
  const H = A.hammer, a0 = rand(0, TAU) + e.ringsLeft * 0.2;
  for (let i = 0; i < H.ringN; i++) { const a = a0 + (i / H.ringN) * TAU; fireInk(e.x + Math.cos(a) * e.r, e.y + Math.sin(a) * e.r * 0.6, Math.cos(a), Math.sin(a), H.ringSpeed, H.dmg, 0); }
}
function spear(e, pl, last) {
  const S = A.spears, ox = e.x + e.face * e.r * 0.4, oy = e.y - e.r * 1.4;
  const dx = pl.x - ox, dy = pl.y - oy, d = Math.hypot(dx, dy) || 1;
  fireInk(ox, oy, dx / d, dy / d, S.speed, S.dmg, last ? INK_SPEAR_GOLD : INK_SPEAR);
  sfxBossShot();
}
function cross(e) {
  e.crossA += A.cross.spin;
  for (let i = 0; i < A.cross.arms; i++) crackLine(e.x, e.y + e.r * 0.5, e.crossA + (i / A.cross.arms) * TAU, A.cross.len);
}
function startTheft(e) {
  const c = PIGMENT_KEYS[(Math.random() * PIGMENT_KEYS.length) | 0];
  e.theft = c;
  e.tshield = e.tshieldMax = Math.round(e.max * A.theft.frac);
  const R = REACTIONS[OTHER_PAIR[c]];
  shoutText(e.x, e.y - e.r * 3, `¡ROBO DE PALETA: ${ELEM_NAME[c]}!`, '#FFFFFF', ELEM[c]);
  showBanner(`¡ROBÓ EL ${ELEM_NAME[c]}!`, `Rómpelo con ${R ? R.text : 'una Reacción'}`, 1.8);
  burst(e.x, e.y - e.r, ELEM[c], 20, 340, { size: 5.5 });
  sfxShieldTink();
}
function breakTheft(e, crit) {
  const c = e.theft;
  e.theft = null; e.tshield = 0;
  shoutText(e.x, e.y - e.r * 3, '¡PALETA RECUPERADA!', '#FFFFFF', ELEM[c] || AMBER);
  for (const col of RAINBOW) burst(e.x, e.y - e.r, col, 4, 360, { size: 5 });
  burst(e.x, e.y - e.r, '#ffffff', 1, 0, { kind: 2, size: e.r * 4, life: 0.4 });
  sfxShieldBreak(); addShake(0.6); haptic([30, 20, 40]);
  if (crit) postureHit(e, e.pstMax * 0.4);   // la Reacción de los otros 2 colores le arranca 40 % de Postura
  e.cdTheft = A.theft.every;
}

export function updateLord(e, dt, pl) {
  const T = ENEMY.lord_monocromo;
  A = scaledAi(LORD.ai, A_SPEC);
  e.bt -= dt;
  e.tshieldHit = Math.max(0, e.tshieldHit - dt * 4);
  const dx = pl.x - e.x, dy = pl.y - e.y, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d;
  const slowK = e.frozen > 0 ? 0.35 : e.slow > 0 ? 0.6 : 1;
  const speed = (e.phase === 3 ? A.speed3 : e.phase === 2 ? A.speed2 : T.speed) * slowK;
  const frac = e.hp / e.max;
  let tx = 0, ty = 0;
  const busy = e.bs === 'hammerAir' || e.bs === 'collapse' || e.bs === 'roar';   // el muro de fase dispara al instante salvo en el aire
  // Cambios de fase (nunca en medio del salto ni del Colapso)
  if (e.phase === 1 && frac <= A.p2 && !busy) phaseShift(e, 2, pl);
  else if (e.phase === 2 && frac <= A.p3 && !busy) { phaseShift(e, 3, pl); if (e.theft) breakTheft(e, false); }
  if (!e.siphons && frac <= A.siphonAt) { e.siphons = true; spawnSiphons(2); shoutText(e.x, e.y - e.r * 3, '¡SIFONES DEL VACÍO!', '#FFFFFF', '#6B3FA8'); }

  switch (e.bs) {
    case 'intro': case 'roar':
      e.hit = Math.max(e.hit, 0.4 + 0.4 * Math.sin(e.bt * 30));
      if (e.bt <= 0) { e.invul = false; setSt(e, 'walk', 0); }
      break;
    case 'walk': {
      const want = d > 400 ? 1 : d < 260 ? -1 : 0;
      tx = (nx * want - ny * e.drift * 0.6) * speed; ty = (ny * want + nx * e.drift * 0.6) * speed;
      if (Math.random() < dt * 0.3) e.drift = -e.drift;
      e.cdHammer -= dt; e.cdSpears -= dt;
      if (e.phase >= 2) { e.cdCross -= dt; e.cdDash -= dt; e.cdAdds -= dt; if (!e.theft && e.phase === 2) e.cdTheft -= dt; }
      if (e.phase === 3) e.cdSpiral -= dt;
      if (e.phase === 3 && !e.collapseDone && frac <= A.collapseAt) {
        e.collapseDone = true; e.interrupt = 0;
        setSt(e, 'collapse', A.collapse.time);
        showBanner('¡COLAPSO DE COLOR!', '¡Interrúmpelo con Alquimia o el Rayo!', 2.2);
        sfxCharge(true); addShake(0.6);
      } else if (e.phase === 2 && !e.theft && e.cdTheft <= 0) { setSt(e, 'theftTell', tellK(0.8)); sfxCharge(false); }
      else if (e.phase >= 2 && e.cdAdds <= 0 && huntersAlive() < A.adds.max) {
        e.cdAdds = A.adds.cd;
        for (let i = 0; i < A.adds.n; i++) {   // Maestría: Cazadores extra (adds.n escalado)
          const s = i % 2 ? 1 : -1, row = i >> 1;
          const x = clamp(e.x + s * (160 + row * 60), area.wall + 60, area.w - area.wall - 60), y = clamp(e.y + 90 + row * 60, area.wall + 80, area.h - area.wall - 60);
          if (spawnEnemy('cazador_relampago', x, y)) burst(x, y, AMBER, 12, 220, { size: 4.5, up: 90 });
        }
        setSt(e, 'summon', 0.6);
      } else if (e.phase === 3 && e.cdSpiral <= 0) { setSt(e, 'spiral', A.spiral.n * A.spiral.rate + 0.2); e.spiralLeft = A.spiral.n; e.spiralT = 0; e.spiralA = Math.atan2(ny, nx); sfxCharge(false); }
      else if (e.phase >= 2 && e.cdCross <= 0) { setSt(e, 'forge', 0.7); sfxCharge(false); }
      else if (e.phase >= 2 && e.cdDash <= 0 && d < 760) { e.dashN = 2; e.ddx = nx; e.ddy = ny; setSt(e, 'dashTell', A.dash.tell); sfxCharge(false); }
      else if (e.cdHammer <= 0 && d < 620) { e.tx = pl.x; e.ty = pl.y; setSt(e, 'hammerTell', A.hammer.tell); sfxCharge(false); }
      else if (e.cdSpears <= 0 && d < 820) { setSt(e, 'spearTell', A.spears.tell); }
      break;
    }
    case 'hammerTell':
      e.tx = pl.x; e.ty = pl.y;
      if (e.bt <= 0) { setSt(e, 'hammerAir', A.hammer.air); e.zv = 900; e.slamHit = false; sfxDash(); }
      break;
    case 'hammerAir': {
      const k = 1 - Math.exp(-6 * dt);
      e.x += (e.tx - e.x) * k; e.y += (e.ty - e.y) * k;
      e.zv -= 3400 * dt; e.z = Math.max(0, e.z + e.zv * dt);
      if (e.bt <= 0) { e.z = 0; slam(e, pl); setSt(e, 'hammerSlam', 0.6); e.cdHammer = A.hammer.cd; }
      break;
    }
    case 'hammerSlam':
      if (e.ringsLeft > 0 && (e.ringT -= dt) <= 0) { ring(e); e.ringsLeft--; e.ringT = A.hammer.ringGap; }
      if (e.bt <= 0 && e.ringsLeft <= 0) setSt(e, 'walk', 0);
      break;
    case 'spearTell':
      if (e.bt <= 0) { e.spearsLeft = A.spears.n; e.spearT = 0; setSt(e, 'spears', A.spears.n * A.spears.gap + 0.3); }
      break;
    case 'spears':
      if (e.spearsLeft > 0 && (e.spearT -= dt) <= 0) { e.spearsLeft--; spear(e, pl, e.spearsLeft === 0); e.spearT = A.spears.gap; e.hit = 0.5; }
      if (e.bt <= 0) { e.cdSpears = A.spears.cd * (e.phase === 3 ? 0.8 : 1); setSt(e, 'walk', 0); }
      break;
    case 'forge':
      if (e.bt <= 0) { cross(e); e.cdCross = A.cross.cd * (e.phase === 3 ? 0.8 : 1); setSt(e, 'recover', 0.4); }
      break;
    case 'theftTell':
      if (e.bt <= 0) { startTheft(e); setSt(e, 'recover', 0.5); }
      break;
    case 'dashTell':
      if (Math.random() < 0.5) emit(e.x - e.ddx * e.r, e.y + e.r * 0.5, AMBER, { vx: rand(-60, 60), vy: -rand(30, 90), life: 0.3, size: 4, drag: 3 });
      if (e.bt <= 0) { setSt(e, 'dash', A.dash.time); e.dashHit = false; sfxDash(); addShake(0.3); }
      break;
    case 'dash':
      e.vx = e.ddx * A.dash.speed * slowK; e.vy = e.ddy * A.dash.speed * slowK;
      if (!e.dashHit && !pl.dead && d < e.r + pl.r + 10 && hurtPlayer(A.dash.dmg, e.ddx, e.ddy, 2.4)) e.dashHit = true;
      if (Math.random() < 0.7) emit(e.x, e.y + e.r * 0.4, AMBER, { vx: -e.vx * 0.1, vy: -e.vy * 0.1, life: 0.3, size: 5, drag: 4 });
      if (e.bt <= 0) {
        e.vx *= 0.2; e.vy *= 0.2;
        if (--e.dashN > 0) { e.ddx = nx; e.ddy = ny; setSt(e, 'dashTell', A.dash.gap); }
        else { e.cdDash = A.dash.cd; setSt(e, 'recover', 0.6); }
      }
      break;
    case 'spiral':
      if (e.spiralLeft > 0 && (e.spiralT -= dt) <= 0) {
        e.spiralT = A.spiral.rate; e.spiralLeft--;
        e.spiralA += A.spiral.turn;
        for (const off of [0, Math.PI]) { const a = e.spiralA + off; fireInk(e.x + Math.cos(a) * e.r, e.y - e.r * 0.8 + Math.sin(a) * e.r * 0.5, Math.cos(a), Math.sin(a), A.spiral.speed, A.spiral.dmg, INK_ORB); }
      }
      if (e.bt <= 0) { e.cdSpiral = A.spiral.cd; setSt(e, 'walk', 0); }
      break;
    case 'collapse': {
      // Canaliza: absorbe el color de la arena. Si termina, estalla en toda la arena.
      if (Math.random() < 0.8) { const a = rand(0, TAU), R = rand(200, 520); emit(e.x + Math.cos(a) * R, e.y + Math.sin(a) * R * 0.7, RAINBOW[(Math.random() * 6) | 0], { vx: -Math.cos(a) * R * 1.4, vy: -Math.sin(a) * R, life: 0.6, size: 4, drag: 0.5 }); }
      if (e.interrupt >= A.collapse.interrupt) {
        // Interrumpir el Colapso quiebra la Postura al instante: breakPosture ya pone el cartel, el sonido de
        // quiebre, la sacudida y la vibración (un solo efecto de cada uno); aquí solo el estallido de color
        breakPosture(e, Math.max(4, A.collapse.stun || 0), '¡COLAPSO INTERRUMPIDO!');
        for (const c of RAINBOW) burst(e.x, e.y - e.r, c, 6, 420, { size: 6 });
        break;
      }
      if (e.bt <= 0) {
        if (!pl.dead) hurtPlayer(A.collapse.dmg, nx, ny, 2.6);
        burst(e.x, e.y - e.r, '#120E1E', 40, 700, { size: 8, life: 0.9 });
        burst(e.x, e.y, '#ffffff', 1, 0, { kind: 2, size: 1400, life: 0.6 });
        addShake(1.2); haptic([80, 40, 120]); sfxSlam();
        setSt(e, 'recover', 1);
      }
      break;
    }
    case 'stunned':
      if (e.bt <= 0) { e.stun = 0; setSt(e, 'walk', 0); }
      break;
    case 'summon': case 'recover':
      if (e.bt <= 0) setSt(e, 'walk', 0);
      break;
  }
  if (e.bs !== 'hammerAir' && e.bs !== 'dash') {
    if (e.bs === 'stunned' || e.bs === 'collapse') tx = ty = 0;
    const k = 1 - Math.exp(-T.accel * dt);
    e.vx += (tx - e.vx) * k; e.vy += (ty - e.vy) * k;
    e.x += e.vx * dt; e.y += e.vy * dt;
  } else if (e.bs === 'dash') { e.x += e.vx * dt; e.y += e.vy * dt; }
  e.x = clamp(e.x, area.wall + 60, area.w - area.wall - 60);
  e.y = clamp(e.y, area.wall + 100, area.h - area.wall - 50);
  if (e.bs !== 'hammerAir') collideWalls(e, 0, e.r * 0.8);
  if (e.atkCd <= 0 && !pl.dead && e.z < 10 && d < e.r + pl.r + 6) { if (hurtPlayer(T.dmg, nx, ny, 2)) e.atkCd = 1; }
  if (e.bs === 'dash' || e.bs === 'dashTell') e.face = e.ddx >= 0 ? 1 : -1;
  else if (Math.abs(dx) > 16) e.face = dx > 0 ? 1 : -1;
}

// Daño (enemies.js → damageEnemy): Robo de Paleta y la interrupción del Colapso
export function lordAbsorb(e, amt, o) {
  if (e.bs === 'collapse' && (o.reaction || o.beam)) e.interrupt += amt * (o.beam ? 1 : 1.6);
  if (!e.theft) return amt;
  if (o.elem === e.theft) {   // resiste el color robado por completo
    e.tshieldHit = 1;
    if (!o.quiet) sfxShieldTink();
    o.numColor = '#8A84A0';
    return 0;
  }
  const take = Math.min(e.tshield, amt * 0.6);   // los demás golpes desgastan el escudo
  e.tshield -= take; e.tshieldHit = 1;
  if (e.tshield <= 0) breakTheft(e, false);
  return amt - take / 0.6;
}
// Reacción sobre Lord: la de los otros 2 colores rompe el robo con crítico y aturde
export function lordReaction(kind, e) {
  if (e?.alive && e.theft && OTHER_PAIR[e.theft] === kind) breakTheft(e, true);
}


// ---------- Dibujo ----------
export function drawLordGround(ctx, e, time) {
  if (!e?.alive) return;
  if (e.bs === 'hammerTell' || e.bs === 'hammerAir') {
    const R = A.hammer.slamR, k = e.bs === 'hammerAir' ? 1 - e.bt / e.tellDur : 0;
    ctx.save();
    ctx.translate(e.tx, e.ty + e.r * 0.5); ctx.scale(1, 0.55);
    ctx.fillStyle = `rgba(42,35,66,${0.25 + 0.3 * k})`;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = AMBER; ctx.setLineDash([18, 12]); ctx.lineDashOffset = -time * 60;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
  }
  if (e.bs === 'dashTell') {
    const L = A.dash.speed * A.dash.time, W = e.r * 1.6, k = 1 - e.bt / e.tellDur;
    ctx.save();
    ctx.translate(e.x, e.y + e.r * 0.5); ctx.rotate(Math.atan2(e.ddy, e.ddx));
    ctx.fillStyle = `rgba(255,184,46,${0.14 + 0.24 * k})`;
    ctx.beginPath(); ctx.roundRect(0, -W / 2, L, W, W / 2); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = AMBER; ctx.setLineDash([16, 10]); ctx.lineDashOffset = -time * 80; ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
  }
  if (e.bs === 'collapse') {   // el círculo se cierra: cuando llega al centro, estalla
    const k = Math.max(0, e.bt / e.tellDur), R = 120 + 700 * k;
    ctx.save();
    ctx.translate(e.x, e.y + e.r * 0.5); ctx.scale(1, 0.6);
    ctx.lineWidth = 8; ctx.strokeStyle = Math.sin(time * 20) > 0 ? '#ffffff' : AMBER;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
    ctx.restore();
  }
}

// Sobre las entidades: escudo del Robo de Paleta y barra de interrupción del Colapso
export function drawLordFx(ctx, e, time) {
  if (!e?.alive) return;
  const top = e.y - e.r * 4.2 - e.z;
  if (e.theft) {
    const R = e.r * 1.6, col = ELEM[e.theft];
    ctx.save();
    ctx.translate(e.x, e.y - e.r * 1.4 - e.z);
    ctx.rotate(time * 0.5);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R * 1.1); }
    ctx.closePath();
    ctx.globalAlpha = 0.16 + 0.2 * e.tshieldHit; ctx.fillStyle = col; ctx.fill();
    ctx.globalAlpha = 0.85; ctx.lineWidth = 5; ctx.strokeStyle = col; ctx.stroke();
    ctx.restore();
    // icono del color robado
    ctx.beginPath(); ctx.arc(e.x, top, 14, 0, TAU);
    ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = OUTLINE_W; ctx.strokeStyle = OUT; ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(e.x - 8, top - 8); ctx.lineTo(e.x + 8, top + 8); ctx.stroke();
  }
  if (e.bs === 'collapse') {
    const w = 140, h = 12, k = Math.min(1, e.interrupt / A.collapse.interrupt), x = e.x - w / 2;
    ctx.fillStyle = OUT; ctx.beginPath(); ctx.roundRect(x - 3, top - 3, w + 6, h + 6, 8); ctx.fill();
    ctx.fillStyle = '#4A496A'; ctx.beginPath(); ctx.roundRect(x, top, w, h, 6); ctx.fill();
    ctx.fillStyle = AMBER; ctx.beginPath(); ctx.roundRect(x, top, Math.max(4, w * k), h, 6); ctx.fill();
  }
}
