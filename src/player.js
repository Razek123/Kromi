// Kromi: movimiento, física gelatinosa, estómago de pigmentos, disparo y Rayo Arcoíris.
import { cosPerk } from './customization.js';
import { save } from './storage.js';
import { diff, abyssK } from './difficulty.js';
import { TUNING, PIGMENTS, PIGMENT_KEYS, COLORS, RAINBOW, DASH } from './config.js';
import { input, isHeld, keyHeld, consumePress } from './input.js';
import { enemies as targets, nearestEnemy as nearestTarget, damageEnemy as damageTarget } from './enemies.js';
import { area } from './world.js';
import { collideWalls } from './walls.js';
import { fireShot, SHOT, beam, startBeam, updateBeam, blast, launchComet } from './projectiles.js';
import { freshPaintAt } from './world.js';
import { inkAt, INK_SLOW } from './inkpools.js';
import { run, perk } from './blessings.js';
import { pas } from './passives.js';
import { shoutText } from './reactions.js';
import { burst, stamp, emit, haptic, sparkles, damageNumber, hitStop } from './fx.js';
import { addShake, toWorldX, toWorldY } from './camera.js';
import { clamp, damp, rand, pick } from './utils/math.js';
import { makeKromiState, kromiMouth, tiltFor } from './render/kromi.js';
import { animate, makeAnim, FLUID } from './animator.js';
import { hasFluid } from './assets.js';
import { collideProps } from './props.js';
import { makeTrail, updateTrail, trailBurst, clearTrail, trailColors, trailReact } from './trails.js';
import { mythicShotFx, mythicAmbient, founderDashFx } from './aspectFx.js';
import { sfxCrystal, sfxShot, sfxHurt, sfxDeath, sfxDash, sfxSwallow, sfxRam } from './audio.js';
import { buddyFireMul } from './companions.js';

export const player = makeKromiState({
  vx: 0, vy: 0, speed: 0, aimX: 0, aimY: 1, aimManual: false,   // aimManual: stick derecho arrastrado o mouse
  squashV: 0, blinkT: 2, cd: 0, trailAcc: 0, t: 0,
  stomach: { red: 0, cyan: 0, gold: 0, violet: 0, emerald: 0 },
  rainbowReady: false,
  prism: 0, rbCd: 0,   // v3.8: medidor del Rayo (0..1, aparte de la munición) y enfriamiento tras disparar
  hp: TUNING.maxHp, maxHp: TUNING.maxHp, invuln: 0, hurtT: 0, sinceHurt: 99, dead: false, deadT: 0,
  essence: 0, regen: true, absorbs: 0,
  // Dash Cromático (libre desde v3)
  canDash: true, autoFire: false, dashT: 0, dashCd: 0, dashCdMax: DASH.cd, dashX: 0, dashY: 1,
  // Estadísticas que modifican las mejoras de la tienda (upgrades.js → applyUpgrades)
  capMul: 1, stomachMax: 100, magnetMul: 1, beamDur: TUNING.rainbowDur, beamDpsMul: 1, speedMul: 1,
  // v2.2: masa dinámica (0..1 → hasta +20% de tamaño), Deslizamiento sobre pintura fresca, tinta pegajosa
  mass: 0, chargeMul: 1, drainSlow: 1, slide: false, onInk: false, slideT: 0, dashId: 0,
  cshield: 0,   // Escudo de Cristal (Evolución Corazón Inmortal)
});
export const CSHIELD_MAX = 40;
const CSHIELD_GAIN = 8;
// Corazón Inmortal: cada Reacción o Parry suma escudo (main.js / swallowInk lo llaman)
export function addCrystalShield() {
  const p = player;
  if (!run.evo_immortal_heart || p.dead) return;
  const before = p.cshield;
  p.cshield = Math.min(CSHIELD_MAX, p.cshield + CSHIELD_GAIN);
  if (p.cshield > before) burst(p.x, p.y - p.r, '#BDEFFF', 4, 130, { size: 4, up: 50 });
}
const SLIDE = { speed: 1.1, dashRecharge: 1.5 };   // Deslizamiento en Pintura Propia: +10 % de velocidad
// v1.0 · Estela de Luz equipada (trails.js, dibujada en main.js antes de las entidades) y su aura mítica
export const playerTrail = makeTrail();
const ambient = { acc: 0 };
const RAM = { fill: 0.6, stun: 1.2, dmg: 10, knock: 520 };
const MASS_GROW = 0.2;
// v3.8 — Medidor Prisma: el Rayo ya no depende de tener los 3 colores llenos (eso es munición).
// Carga ~38 % más lenta que antes: un cristal valía 1/9 del Rayo (3 por color) y ahora vale 1/14,5;
// limpiar tinta y el Parry rinden ×0,62. Las bajas suman un poco. Tras el Rayo: 7 s de enfriamiento.
export const RAINBOW_CD = 7;
const PRISM_RATE = 0.62;
const PRISM = { crystal: 1 / 14.5, kill: 0.012, elite: 0.04, refill: 0.06 };
const RAINBOW_ON_CLEAN = 0.02 * PRISM_RATE, RAINBOW_ON_SWALLOW = 0.35 * PRISM_RATE;

export function resetPlayer(x, y) {
  Object.assign(player, { x, y, vx: 0, vy: 0, squash: 0, squashV: 0, stretch: 1, cd: 0, current: null, rainbowReady: false, prism: 0, rbCd: 0, beamWas: false, mass: 0, r: TUNING.kromiR });
  emptyStomach();
  clearTrail(playerTrail);
  revivePlayer(x, y);
}

// Coloca a Kromi con la vida llena (reintento, regreso al mapa, reaparición).
export function revivePlayer(x, y) {
  Object.assign(player, { x, y, vx: 0, vy: 0, hp: player.maxHp, dead: false, deadT: 0, inhaleT: 0, invuln: 1.2, hurtT: 0, sinceHurt: 99, dashT: 0, dashCd: 0, cshield: 0, anim: makeAnim() });
}

// Daño a Kromi. Devuelve true si el golpe se aplicó (no estaba invulnerable).
export function hurtPlayer(dmg, dx, dy, force = 1) {
  const p = player;
  if (p.dead || p.invuln > 0) return false;
  if (diff.dmg !== 1) dmg = Math.round(dmg * diff.dmg);   // Maestría: todo golpe enemigo pega más
  if (abyssK.dmg !== 1) dmg = Math.round(dmg * abyssK.dmg);   // Abismo: +14 % cada 5 oleadas (enemigos, proyectiles y jefes)
  // Escudo Prismático (shield.js): la cúpula bloquea el golpe entero y estalla en un pulso
  if (shieldHook?.(dmg, dx, dy)) return true;
  // Escudo de Cristal: absorbe primero; si se traga el golpe entero el Combo no se rompe
  if (p.cshield > 0) {
    const a = Math.min(p.cshield, dmg);
    p.cshield -= a; dmg -= a;
    burst(p.x, p.y, '#BDEFFF', 8, 220, { size: 4.5, life: 0.4 });
    burst(p.x, p.y, '#ffffff', 1, 0, { kind: 2, size: 54, life: 0.25 });
    if (dmg <= 0) {
      p.invuln = TUNING.invuln * 0.6;
      p.vx += dx * 140 * force; p.vy += dy * 140 * force;
      p.squashV += 5;
      damageNumber(p.x, p.y - p.r * 1.6, a, '#BDEFFF', false);
      addShake(0.15);
      haptic(12);
      return true;
    }
  }
  p.hp = Math.max(0, p.hp - dmg);
  p.invuln = TUNING.invuln;
  p.hurtT = 1;
  p.anim.hurtQ = true;
  p.sinceHurt = 0;
  hurtHook?.();
  p.vx += dx * 260 * force; p.vy += dy * 260 * force;
  p.squashV += 9;
  damageNumber(p.x, p.y - p.r * 1.6, dmg, '#FF4D6D', dmg >= 15);
  burst(p.x, p.y, COLORS.mint, 8, 200, { size: 4 });
  burst(p.x, p.y, '#ffffff', 1, 0, { kind: 2, size: 46, life: 0.3 });
  addShake(0.35);
  haptic(dmg >= 15 ? [30, 30, 30] : 25);
  if (p.hp > 0) sfxHurt();
  if (p.hp <= 0) {
    sfxDeath();
    p.dead = true;
    p.deadT = 0;
    p.inhaleT = 0;
    beam.active = false;
    // Kromi "se derrama": estallido de gelatina
    for (const col of [COLORS.mint, COLORS.mintLight, ...RAINBOW]) burst(p.x, p.y, col, 5, 320, { size: 5.5, life: 0.8 });
    burst(p.x, p.y, '#ffffff', 1, 0, { kind: 2, size: 110, life: 0.5 });
    stamp(p.x, p.y + p.r * 0.5, 18, COLORS.mint);
    addShake(0.7);
    haptic([60, 40, 120]);
  }
  return true;
}

// Astillas de pintura (barriles): un color se llena al instante
export function refillPigment(type) {
  const p = player;
  p.stomach[type] = p.stomachMax;
  if (!p.current) p.current = type;   // nunca cambia el color equipado: solo carga
  p.squashV += 6; p.coreFlash = 1;
  addRainbowCharge(PRISM.refill);
}

export function absorb(type, x, y) {
  const p = player, s = p.stomach;
  const cap = p.stomachMax;  // Estómago Prisma: cada cristal llena lo mismo del medidor, pero rinde más disparos
  s[type] = Math.min(cap, s[type] + TUNING.nodeCharge * p.capMul * pas.rainbowCharge() * perk.rainbowRate());
  sfxCrystal();
  p.absorbs++;
  // Recoger cristales JAMÁS cambia el color activo: solo da carga (o lo arma si no había ninguno)
  if (!p.current) p.current = type;
  p.squashV += 7;             // "gulp"
  p.coreFlash = 1;
  const c = PIGMENTS[type].color;
  burst(x, y, c, 10, 190, { size: 4.5 });
  burst(p.x, p.y, '#ffffff', 1, 0, { kind: 2, size: 40, life: 0.35 });
  sparkles(x, y, 3, 160);
  haptic(8);
  addRainbowCharge(PRISM.crystal);
  // Polvo Estelar (Ámbar): destellos dorados y +1% extra de Rayo al absorber
  if (trailReact(playerTrail, save.cos.trail, 'absorb', p.x, p.y)) addRainbowCharge(0.01);
  if (run.volatile) blast(p.x, p.y, 135, perk.volatileDmg(), c);   // Cristales Volátiles
}

function checkRainbow() {
  const p = player;
  if (!p.rainbowReady && p.prism >= 1 - 1e-6) {
    p.prism = 1;
    p.rainbowReady = true;    // se queda cargado hasta usarlo
    haptic([20, 40, 20]);
    for (const col of RAINBOW) burst(p.x, p.y, col, 3, 260, { size: 4.5 });
    sparkles(p.x, p.y, 6, 260);
  }
}

// Carga del Medidor Prisma (fracción del Rayo): cristales, bajas, limpiar tinta, tragar tinta, eventos.
// No carga mientras el Rayo está activo ni durante su enfriamiento. frac ≥ 1 (evento Recarga) lo llena.
export function addRainbowCharge(frac) {
  const p = player;
  if (p.rainbowReady || beam.active || p.dead) return;
  if (frac >= 1) { p.rbCd = 0; p.prism = 1; checkRainbow(); return; }
  if (p.rbCd > 0) return;
  p.prism = Math.min(1, p.prism + frac * pas.rainbowCharge() * perk.rainbowRate() * p.chargeMul);   // chargeMul: Sifones del Vacío (Mundo 3)
  checkRainbow();
}
export const rainbowOnKill = (e) => addRainbowCharge(e?.elite || e?.king ? PRISM.elite : PRISM.kill);
export const rainbowOnClean = (n) => addRainbowCharge(RAINBOW_ON_CLEAN * n);   // main.js lo conecta a inkpools

// Parry "Tragar Tinta": el Dash intercepta una bola de tinta enemiga
export function swallowInk(x, y, kind = 0) {
  const p = player;
  shoutText(p.x, p.y - p.r * 2.2, '¡TRAGADO!', '#FFFFFF', '#9B5DE5');
  addRainbowCharge(RAINBOW_ON_SWALLOW);
  p.coreFlash = 1; p.squashV += 10; p.swallowT = 1;
  p.invuln = Math.max(p.invuln, 0.3);
  burst(x, y, '#9B5DE5', 8, 200, { size: 4, life: 0.35 });
  burst(p.x, p.y, '#ffffff', 1, 0, { kind: 2, size: 70, life: 0.3 });
  for (const col of RAINBOW) burst(p.x, p.y, col, 2, 240, { size: 4 });
  sparkles(p.x, p.y, 5, 220);
  hitStop(0.06);
  addShake(0.2);
  haptic([10, 20, 30]);
  sfxSwallow();
  addCrystalShield();
  trailReact(playerTrail, save.cos.trail, 'parry', p.x, p.y);   // Cristal Neón: destello prismático
  swallowHook?.(x, y, kind);
}
let shieldHook = null;         // shield.js: la cúpula del Escudo Prismático bloquea el golpe
export function setShieldHook(fn) { shieldHook = fn; }
let hurtHook = null;           // main.js: corta el Combo
export function setHurtHook(fn) { hurtHook = fn; }
let swallowHook = null;
export function setSwallowHook(fn) { swallowHook = fn; }
// Llenado de la panza: solo cuentan los 3 colores equipados (PALETA)
function stomachFill(p) { let s = 0; for (const k of PIGMENT_KEYS) s += p.stomach[k]; return s / (PIGMENT_KEYS.length * p.stomachMax); }
function emptyStomach() { const s = player.stomach; for (const k in s) s[k] = 0; }

function selectPigment(type) {
  if (player.stomach[type] > 0) { player.current = type; player.squashV += 3; player.coreFlash = 1; }
}

// Lluvia Eléctrica: cada gota del abanico hace ~62 % del disparo base (premia acercarse y cubrir área sin derretir jefes)
export const FAN_DMG = 0.62;
const FAN = { zap: true, mul: FAN_DMG };

function shoot() {
  const p = player, cm = perk.shotCost();
  let type = p.current;
  if (type && p.stomach[type] < SHOT[type].cost * cm) {
    type = PIGMENT_KEYS.find((k) => p.stomach[k] >= SHOT[k].cost * cm) || null;
    p.current = type;
  }
  const shot = type || 'mint';
  const d = SHOT[shot];
  if (type) p.stomach[type] -= d.cost * cm;
  let ax = p.aimX, ay = p.aimY;
  if (d.spread) {
    const a = Math.atan2(ay, ax) + rand(-d.spread, d.spread);
    ax = Math.cos(a); ay = Math.sin(a);
  }
  if (run.evo_electric_rain) {   // Lluvia Eléctrica: abanico de 5 gotas del color ACTIVO (player.current) que encadenan rayos
    const a = Math.atan2(ay, ax);
    for (let k = 0; k < 5; k++) {
      const o = (k - 2) * 0.19, c = Math.cos(a + o), sn = Math.sin(a + o);
      fireShot(shot, p.x + c * p.r * 0.9, p.y + MOUTH_Y * p.r + sn * p.r * 0.75, c, sn, FAN);
    }
  } else fireShot(shot, p.x + ax * p.r * 0.9, p.y + MOUTH_Y * p.r + ay * p.r * 0.75, ax, ay);
  if (run.triple && !run.evo_electric_rain) {   // Escupitajo Triple: abanico
    const a = Math.atan2(ay, ax);
    for (const o of [-0.24, 0.24]) fireShot(shot, p.x + Math.cos(a + o) * p.r * 0.9, p.y + MOUTH_Y * p.r + Math.sin(a + o) * p.r * 0.75, Math.cos(a + o), Math.sin(a + o));
  }
  // v1.0 · Opción A: Kromi se voltea hacia el disparo (el proyectil real nace limpio frente a su boca, en 360°)
  if (Math.abs(ax) > 0.05) p.facing = ax < 0 ? -1 : 1;
  mythicShotFx(p, ax, ay);
  sfxShot(shot);
  p.cd = d.cd * perk.shotCd() * buddyFireMul();   // Maestro Pincel: zona de pintura
  p.vx -= ax * d.recoil; p.vy -= ay * d.recoil;
  p.squashV -= d.kick;        // se estira al escupir
  p.shootFlash = 1;
  p.attackT = 0.18;
  p.anim.atkQ = true;         // cuadro limpio de cachetes inflados + micro-squash (render/kromi.js)
}

function startDash(mx, my, mag) {
  const p = player;
  let dx = p.aimX, dy = p.aimY;
  if (mag > 0.1) { dx = mx / mag; dy = my / mag; }
  else if (p.speed > 30) { dx = p.vx / p.speed; dy = p.vy / p.speed; }
  p.dashX = dx; p.dashY = dy;
  p.dashT = DASH.time;
  p.anim.dashQ = true;
  p.dashCd = p.dashCdMax = Math.max(0.4, DASH.cd * perk.dashCd() - pas.dashCut());
  p.dashId++;
  p.ram = stomachFill(p) >= RAM.fill;   // panza llena: embestida que aturde Goteros
  p.invuln = Math.max(p.invuln, DASH.invuln);
  p.squashV -= 9;
  sfxDash();
  haptic(12);
  if (run.evo_solar_comet) launchComet(p.x + dx * p.r, p.y + dy * p.r, dx, dy);   // Cometa Solar
  for (const c of RAINBOW) burst(p.x, p.y, c, 2, 180, { size: 4 });
  burst(p.x, p.y, '#ffffff', 1, 0, { kind: 2, size: 50, life: 0.25 });
  trailBurst(playerTrail, save.cos.trail, p.x, p.y + p.r * 0.35);
  trailReact(playerTrail, save.cos.trail, 'dash', p.x, p.y);   // Fuego Solar: micro-chispas   // destello de la Estela de Luz
}

// v1.0 — Ulti en 2 tiempos: Kromi inhala 140 ms (anticipación, cuadro inhale) y el Rayo sale al terminar,
// ya con la boca abierta. El medidor se gasta al pulsar (no se puede pulsar dos veces).
function fireRainbow() {
  const p = player;
  p.rainbowReady = false;
  p.prism = 0;          // la munición se conserva: el Rayo solo gasta el Medidor Prisma
  if (hasFluid()) { p.inhaleT = FLUID.inhale; p.squashV -= 6; sfxSwallow(); haptic(12); return; }
  releaseRainbow();
}
function releaseRainbow() {
  const p = player;
  p.inhaleT = 0;
  startBeam(Math.atan2(p.aimY, p.aimX));
  addShake(0.55);
  haptic([30, 20, 60]);
  p.squashV += 10;
  for (const col of RAINBOW) burst(p.x, p.y, col, 4, 320, { size: 5 });
  sparkles(p.x, p.y, 6, 300);
}

const MOUTH_PT = { x: 0, y: 0 };
// Altura de la boca sobre el centro de Kromi (× radio): el disparo sale a la altura de la cara, no del vientre
const MOUTH_Y = -0.28;
const ANIM_IN = { beam: false, moving: false, slide: false, speedK: 1, fluid: false };

export function updatePlayer(dt, active, time) {
  const p = player;
  p.t += dt;
  if (p.cshield && !run.evo_immortal_heart) p.cshield = 0;   // la run terminó: el escudo se va con ella
  // Vida: invulnerabilidad, regeneración fuera de combate (solo si está permitida) y muerte
  p.invuln = Math.max(0, p.invuln - dt);
  p.hurtT = Math.max(0, p.hurtT - dt * 3);
  p.sinceHurt += dt;
  // Enfriamiento del Rayo: arranca cuando el Rayo termina
  if (p.beamWas && !beam.active) p.rbCd = RAINBOW_CD;
  p.beamWas = beam.active;
  if (p.rbCd > 0 && !beam.active) p.rbCd = Math.max(0, p.rbCd - dt);
  if (p.dead) { p.deadT += dt; return; }
  if (p.regen && p.sinceHurt > TUNING.regenDelay && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + TUNING.regenRate * abyssK.heal * dt);   // Abismo profundo: 75 % / 60 %
  const mx = active ? input.move.x : 0, my = active ? input.move.y : 0;
  const mag = Math.hypot(mx, my);

  // Masa dinámica: crece suave con el pigmento acumulado (radio de colisión incluido)
  p.mass = damp(p.mass, stomachFill(p), 4, dt);
  p.r = TUNING.kromiR * (1 + MASS_GROW * p.mass);
  // Guerra de Pintura: pintura propia reciente = Deslizamiento; tinta enemiga = pegajosa
  const fx = p.x, fy = p.y + p.r * 0.6;
  p.onInk = inkAt(fx, fy);
  p.slide = !p.onInk && freshPaintAt(fx, fy);
  p.swallowT = Math.max(0, (p.swallowT || 0) - dt * 3);

  // Movimiento con aceleración suave
  const sp = TUNING.speed * p.speedMul * (beam.active ? 0.6 : 1) * (p.slide ? SLIDE.speed * pas.slideMul() : p.onInk ? INK_SLOW * p.drainSlow : 1);
  p.dashCd = Math.max(0, p.dashCd - dt * (p.slide ? SLIDE.dashRecharge : 1) * cosPerk.dashRate());   // + Serafín Prisma
  if (active && consumePress('dash') && p.canDash && p.dashCd <= 0 && !beam.active) startDash(mx, my, mag);
  if (p.dashT > 0) {
    // Impulso fijo + estela arcoíris
    p.dashT -= dt;
    p.vx = p.dashX * DASH.speed; p.vy = p.dashY * DASH.speed;
    // v1.0: los sellos y partículas del Dash toman la paleta de la Estela de Luz equipada (arcoíris sin estela)
    const TR = trailColors(save.cos.trail) || RAINBOW;
    stamp(p.x + rand(-6, 6), p.y + p.r * 0.4 + rand(-4, 4), rand(6, 10), TR[(p.t * 30 | 0) % TR.length]);
    emit(p.x, p.y, pick(TR), { vx: -p.dashX * 120 + rand(-40, 40), vy: -p.dashY * 120 + rand(-40, 40), life: 0.35, size: 4, kind: save.cos.trail && (p.t * 60 | 0) % 3 === 0 ? 1 : 0 });
    founderDashFx(p, dt, save.cos.set);   // Fundadores: líneas de lápiz o estela real azul-oro
    if (p.ram) ramGoteros(p);
    if (p.dashT <= 0) {
      p.vx *= 0.45; p.vy *= 0.45;
      if (run.dashBoom) blast(p.x, p.y, 100, perk.dashBoomDmg(), COLORS.orange);   // Dash Explosivo
    }
  } else {
    p.vx = damp(p.vx, mx * sp, TUNING.accel, dt);
    p.vy = damp(p.vy, my * sp, TUNING.accel, dt);
  }
  const m = area.wall + p.r * 0.8;
  p.x = clamp(p.x + p.vx * dt, m, area.w - m);
  p.y = clamp(p.y + p.vy * dt, m, area.h - m);
  for (const t of targets) {
    if (!t.alive || t.grow < 1) continue;
    const dx = p.x - t.x, dy = p.y - t.y, d = Math.hypot(dx, dy), m = p.r + t.r * t.grow;
    if (d < m && d > 0.001) { p.x += (dx / d) * (m - d); p.y += (dy / d) * (m - d); }
  }
  collideProps(p, p.r * 0.45, p.r * 0.6);
  collideWalls(p, p.r * 0.45, p.r * 0.6);

  // Squash & stretch
  p.speed = Math.hypot(p.vx, p.vy);
  if (p.speed > 20) p.moveAngle = Math.atan2(p.vy, p.vx);
  p.stretch = damp(p.stretch, 1 + 0.28 * Math.min(1, p.speed / TUNING.speed), 10, dt);
  p.squashV += (-TUNING.squashK * p.squash - TUNING.squashC * p.squashV) * dt;
  p.squash = clamp(p.squash + p.squashV * dt, -TUNING.squashMax, TUNING.squashMax);

  // v1.0 · Estela de Luz (cinta + partículas en pool) y aura de los Aspectos Míticos
  updateTrail(playerTrail, dt, save.cos.trail, p.x - p.vx * 0.012, p.y + p.r * 0.35 - p.vy * 0.012, p.speed, p.dashT > 0);
  mythicAmbient(ambient, dt, p.x, p.y - p.r * 0.2, p.r, save.cos.set);

  // Deslizamiento: rastro brillante
  if (p.slide && p.speed > 60) {
    p.slideT -= dt;
    if (p.slideT <= 0) {
      p.slideT = 0.05;
      emit(p.x + rand(-p.r, p.r) * 0.5, p.y + p.r * 0.5, '#ffffff', { kind: 1, life: 0.35, size: rand(5, 8), vx: -p.vx * 0.15, vy: -p.vy * 0.15 });
      emit(p.x, p.y + p.r * 0.55, pick(RAINBOW), { vx: -p.vx * 0.3 + rand(-30, 30), vy: -p.vy * 0.3 + rand(-30, 30), life: 0.3, size: 3.5 });
    }
  } else if (p.onInk && p.speed > 40 && Math.random() < 0.2) {
    emit(p.x + rand(-p.r, p.r) * 0.5, p.y + p.r * 0.6, COLORS.ink, { vx: rand(-20, 20), vy: rand(-50, -10), grav: 200, life: 0.4, size: 3 });
  }

  // Apuntado twin-stick: el stick derecho arrastrado (o el mouse en PC) manda; si no, auto-apuntado
  // a la diana más cercana y, sin dianas, hacia donde camina.
  const A = input.aim, M = input.mouse;
  let manual = false, fireHeld = false;
  // Retardo de puntería: al mantener el stick, la guía aparece al instante y el primer disparo sale
  // tras aimDelay (apuntado preciso en 360° mientras se arrastra; sin arrastrar, auto-apuntado).
  const held = active && A.active, ready = held && performance.now() - A.t0 >= TUNING.aimDelay * 1000;
  p.aimHold = held;
  if (held && A.manual) {
    p.aimX = A.x; p.aimY = A.y; manual = true; fireHeld = ready;
  } else if (held) {
    fireHeld = ready;
  } else if (active && M.on && !input.usingTouch && !(p.autoFire && !M.down)) {   // con [AUTO], el mouse apunta solo al hacer clic
    const wx = toWorldX(M.x), wy = toWorldY(M.y);
    const dx = wx - p.x, dy = wy - p.y, d = Math.hypot(dx, dy);
    if (d > 8) { p.aimX = dx / d; p.aimY = dy / d; manual = true; }
    fireHeld = M.down;
  }
  p.aimManual = manual;
  const tgt = active && !manual ? nearestTarget(p.x, p.y, TUNING.aimRange) : null;
  if (tgt) {
    const dx = tgt.x - p.x, dy = tgt.y - p.y, d = Math.hypot(dx, dy) || 1;
    p.aimX = dx / d; p.aimY = dy / d;
  } else if (!manual && mag > 0.1) {
    p.aimX = mx / mag; p.aimY = my / mag;
  }

  // Timers de expresión
  p.cd -= dt;
  p.attackT = Math.max(0, p.attackT - dt);
  p.shootFlash = Math.max(0, p.shootFlash - dt * 4);
  p.coreFlash = Math.max(0, p.coreFlash - dt * 2.5);
  p.blinkT -= dt;
  if (p.blinkT <= 0) { p.blink = 1; p.blinkT = rand(2, 5); }
  p.blink = Math.max(0, p.blink - dt * 7);

  if (active) {
    for (const k of PIGMENT_KEYS) if (consumePress('pig-' + k)) selectPigment(k);

    // Toque rápido en el stick derecho (o Espacio): disparo con auto-apuntado.
    // Mantener y arrastrar (o clic sostenido): disparo continuo hacia donde apuntas.
    if (consumePress('fire')) p.fireQ = 0.35;     // el toque espera al enfriamiento del disparo
    p.fireQ = Math.max(0, (p.fireQ || 0) - dt);
    // [AUTO]: con un enemigo a tiro y sin apuntado manual, Kromi dispara solo
    const autoShot = p.autoFire && !manual && !!tgt;
    const wantFire = p.fireQ > 0 || fireHeld || keyHeld('Space') || autoShot;
    if (!beam.active && !(p.inhaleT > 0) && p.cd <= 0 && wantFire) { shoot(); p.fireQ = 0; }

    if (consumePress('rainbow')) {
      if (p.rainbowReady && !beam.active && !(p.inhaleT > 0) && p.rbCd <= 0) fireRainbow();
      else if (!beam.active && !(p.inhaleT > 0)) p.squashV -= 2; // "aún no"
    }
    if (p.inhaleT > 0) {                       // anticipación: mira hacia donde saldrá el Rayo
      const a = Math.atan2(p.aimY, p.aimX);
      p.facing = Math.cos(a) < 0 ? -1 : 1;
      p.tilt = damp(p.tilt || 0, tiltFor(a), 14, dt);
      if ((p.inhaleT -= dt) <= 0) releaseRainbow();
    }

    if (beam.active) {
      const bt = nearestTarget(p.x, p.y, TUNING.beamLen * 0.9);
      let desired = beam.angle;
      if (manual) desired = Math.atan2(p.aimY, p.aimX);          // el stick derecho guía el rayo
      else if (bt) desired = Math.atan2(bt.y - p.y, bt.x - p.x);
      else if (mag > 0.1) desired = Math.atan2(my, mx);
      // Kromi mira hacia el Rayo (volteo por el signo del coseno) y se inclina hasta ±30°; el Rayo nace en su boca
      p.facing = Math.cos(beam.angle) < 0 ? -1 : 1;
      p.tilt = damp(p.tilt || 0, tiltFor(beam.angle), 10, dt);
      kromiMouth(p, MOUTH_PT, time);
      updateBeam(dt, MOUTH_PT.x, MOUTH_PT.y, desired, time);
      p.aimX = Math.cos(beam.angle); p.aimY = Math.sin(beam.angle);
      p.shootFlash = 1;
    }

    // Rastro de pintura viva
    p.trailAcc += p.speed * dt;
    if (p.trailAcc > 14) {
      p.trailAcc = 0;
      const charged = p.current && p.stomach[p.current] > 0;
      if (charged || beam.active) { // rastro vivo solo con carga
        const c = beam.active ? pick(RAINBOW) : PIGMENTS[p.current].color;
        stamp(p.x + rand(-7, 7), p.y + p.r * 0.55 + rand(-4, 4), rand(4, 7), c);
        if (Math.random() < 0.3) emit(p.x + rand(-p.r, p.r) * 0.6, p.y + p.r * 0.4, c, { vx: rand(-30, 30), vy: rand(-60, -10), grav: 300, life: 0.45, size: 3.5 });
      }
    }
  }

  // Ojos: siguen el apuntado con suavizado
  if (beam.active) p.attackT = Math.max(p.attackT, 0.05); // boca abierta mientras dura el rayo
  if (beam.active || p.inhaleT > 0) { /* el volteo lo fija el Rayo (o su anticipación) */ } else {
    if (p.aimX > 0.2) p.facing = 1; else if (p.aimX < -0.2) p.facing = -1;
    if (p.tilt) p.tilt = Math.abs(p.tilt) < 0.005 ? 0 : damp(p.tilt, 0, 9, dt);
  }
  // En el Dash mira hacia donde embiste (la estela del frame queda siempre detrás)
  if (p.dashT > 0 && Math.abs(p.dashX) > 0.15) p.facing = p.dashX > 0 ? 1 : -1;
  // Máquina de estados de animación (atlas frame-by-frame)
  ANIM_IN.fluid = hasFluid();
  ANIM_IN.beam = beam.active || p.inhaleT > 0;
  ANIM_IN.moving = p.speed > 45 && p.dashT <= 0;
  ANIM_IN.slide = p.slide;
  ANIM_IN.speedK = clamp(p.speed / (TUNING.speed * p.speedMul || 1), 0.75, 1.3);
  animate(p.anim, dt, ANIM_IN);
  // El Rayo nace en el centro exacto de la boca abierta del cuadro que se va a dibujar este frame
  if (beam.active) { kromiMouth(p, MOUTH_PT, time); beam.x = MOUTH_PT.x; beam.y = MOUTH_PT.y; }
  p.lookX = damp(p.lookX, p.aimX, 12, dt);
  p.lookY = damp(p.lookY, p.aimY, 12, dt);
}

// Embestida: con el estómago ≥ 60%, el Dash atropella y aturde Goteros (uno por Dash cada vez)
function ramGoteros(p) {
  for (const t of targets) {
    if (!t.alive || t.type !== 'gotero' || t.rammed === p.dashId || t.grow < 1) continue;
    const dx = t.x - p.x, dy = t.y - p.y, d = Math.hypot(dx, dy) || 1;
    if (d > p.r + t.r + 10) continue;
    t.rammed = p.dashId;
    t.stun = RAM.stun;
    damageTarget(t, RAM.dmg, dx / d, dy / d, { knock: RAM.knock, color: COLORS.mint, numColor: '#FFFFFF' });
    burst(t.x, t.y, '#ffffff', 1, 0, { kind: 2, size: 60, life: 0.3 });
    sparkles(t.x, t.y - t.r, 4, 200);
    addShake(0.2);
    sfxRam();
  }
}
