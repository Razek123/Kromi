// Controles twin-stick a dos manos (horizontal), multitáctil real por pointerId:
//  - Mitad izquierda: control de movimiento según Ajustes (setMoveControl):
//      'floating' Semi-flotante: el joystick nace bajo el pulgar (cuadrante inferior izquierdo) y al soltar
//                 regresa suave a su esquina, tenue. (por defecto)
//      'fixed'    Fijo: el joystick siempre anclado abajo a la izquierda; cualquier toque se mide desde ahí.
//      'dpad'     Cruceta: 8 direcciones a velocidad plena, al tocar y al deslizar el pulgar.
//  - Abajo a la derecha: stick de disparo. Toque rápido = disparo con auto-apuntado;
//    mantener y arrastrar = apuntado manual con línea guía y disparo continuo.
//    Tocar en cualquier otro punto de la mitad derecha también sirve (el stick nace ahí).
//  - Botones DOM (Rayo, Dash, pigmentos, pausa) con su propio pointerId.
//  - PC: WASD/flechas mueven, el mouse apunta (línea guía) y el clic dispara.
// Las posiciones de los sticks se guardan en px CSS (la interfaz usa la unidad --u = view.ui).
import { view } from './canvas.js';
import { TUNING } from './config.js';

const keys = new Set();

export const input = {
  move: { x: 0, y: 0 },
  mag: 0,
  // Joystick de movimiento (px CSS)
  joy: { active: false, id: -1, bx: 0, by: 0, kx: 0, ky: 0 },
  // Stick de disparo (px CSS). x/y: dirección normalizada; mag 0..1; manual: apuntado por arrastre
  aim: { active: false, id: -1, bx: 0, by: 0, kx: 0, ky: 0, t0: 0, x: 0, y: 0, mag: 0, manual: false, dragged: false },
  // Mouse (PC): posición en px CSS y botón izquierdo
  mouse: { on: false, x: 0, y: 0, down: false },
  buttons: new Map(),
  usingTouch: false,
  enabled: false,
  pad: 'joy',      // 'joy' | 'dpad'
  moveMode: 'floating',   // 'floating' | 'fixed' | 'dpad'
  dir8: -1,        // cruceta: dirección activa 0..7 (0 = derecha, sentido horario) o -1
};

// Cruceta fija: su centro (px CSS) lo fija el HUD; cualquier toque en la mitad izquierda la maneja
const dpadHome = { x: 0, y: 0, r: 1 };
export function setDpadHome(x, y, r) { dpadHome.x = x; dpadHome.y = y; dpadHome.r = r; }
// Joystick fijo: su centro de reposo (px CSS) lo fija el HUD; la base nunca sigue al dedo
const joyHome = { x: 0, y: 0 };
export function setJoyHome(x, y) { joyHome.x = x; joyHome.y = y; }
export const MOVE_MODES = ['floating', 'fixed', 'dpad'];
export function setMoveControl(mode) {
  input.moveMode = MOVE_MODES.includes(mode) ? mode : 'floating';
  input.pad = input.moveMode === 'dpad' ? 'dpad' : 'joy';
  input.joy.active = false; input.joy.id = -1; input.dir8 = -1;
  document.body.classList.toggle('pad-dpad', input.pad === 'dpad');
  document.body.classList.toggle('mv-floating', input.moveMode === 'floating');
}
// (legado) 'joy' | 'dpad'
export const setMovePad = (m) => setMoveControl(m === 'dpad' ? 'dpad' : m === 'joy' ? 'fixed' : m);

// PC (mouse/teclado) vs táctil: con mouse se ocultan los sticks en pantalla (clase body.kbm)
let kbm = null;
function setKbm(on) {
  if (kbm === on) return;
  kbm = on;
  document.body.classList.toggle('kbm', on);
}

// Centro de reposo del stick de disparo (px CSS); lo fija el HUD según su layout
const aimHome = { x: 0, y: 0, r: 0 };
export function setAimHome(x, y, r) { aimHome.x = x; aimHome.y = y; aimHome.r = r; }

// Botón del HUD (elemento DOM). Teclado y toque comparten el mismo estado.
// o.circle: solo cuenta un pointerdown que NACE dentro del círculo del botón (no en las esquinas de su caja)
// y con un pointerId libre (ni el del joystick, ni el del stick de disparo, ni el de otro botón).
const ptrBusy = (id) => input.joy.id === id || (input.aim.active && input.aim.id === id) || [...input.buttons.values()].some((q) => q.ptr === id);
export function addButton(id, el, o = {}) {
  const b = { el, ptr: -1, held: false, pressed: false };
  input.buttons.set(id, b);
  el.dataset.hold = '1';   // tap.js no lo trata como botón de menú
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!input.enabled || b.ptr !== -1) return;
    if (o.circle) {
      if (ptrBusy(e.pointerId)) return;
      const r = el.getBoundingClientRect(), R = r.width / 2;
      if (Math.hypot(e.clientX - (r.left + R), e.clientY - (r.top + r.height / 2)) > R) return;
    }
    input.usingTouch = e.pointerType !== 'mouse';
    setKbm(!input.usingTouch);
    try { el.setPointerCapture?.(e.pointerId); } catch { /* puntero ya liberado: igual cuenta el toque */ }
    b.ptr = e.pointerId; b.held = true; b.pressed = true;
    el.classList.add('pressed');
  });
}
// Paleta de colores (contenedor con hijos [data-pig]): el color cambia en el mismo pointerdown (sin esperar a
// click/touchend: cero retraso de 300 ms) y, sin despegar el dedo, al deslizar el pulgar sobre otro orbe
// (document.elementFromPoint). Cada orbe es un botón virtual 'pig-<color>' que player.js consume.
export function addPalette(root) {
  let ptr = -1, cur = '', cap = null;
  const pick = (x, y) => {
    const h = document.elementFromPoint(x, y)?.closest?.('[data-pig]');
    if (!h || !root.contains(h)) return;
    const id = 'pig-' + h.dataset.pig;
    if (id === cur) return;
    cur = id;
    const b = input.buttons.get(id);
    if (b) b.pressed = true;
  };
  root.addEventListener('pointerdown', (e) => {
    const h = e.target.closest?.('[data-pig]');
    if (!h) return;
    e.preventDefault();
    e.stopPropagation();
    if (!input.enabled || ptr !== -1) return;
    input.usingTouch = e.pointerType !== 'mouse';
    setKbm(!input.usingTouch);
    ptr = e.pointerId; cur = ''; cap = h;
    try { h.setPointerCapture?.(e.pointerId); } catch { /* sin captura: igual llegan los move al contenedor */ }
    pick(e.clientX, e.clientY);
  });
  root.addEventListener('pointermove', (e) => { if (e.pointerId === ptr) { e.preventDefault(); pick(e.clientX, e.clientY); } });
  const end = (e) => { if (e.pointerId !== ptr) return; ptr = -1; cur = ''; try { cap?.releasePointerCapture?.(e.pointerId); } catch { /* ya liberado */ } cap = null; };
  root.addEventListener('pointerup', end);
  root.addEventListener('pointercancel', end);
  root.addEventListener('lostpointercapture', end);
}
// Botón sin toque propio (p.ej. 'fire', que lo dispara el stick derecho o el teclado)
export function addVirtualButton(id, el) {
  input.buttons.set(id, { el, ptr: -1, held: false, pressed: false });
}
export const isHeld = (id) => input.buttons.get(id)?.held || false;
export const keyHeld = (code) => keys.has(code);

export function consumePress(id) {
  const b = input.buttons.get(id);
  if (b && b.pressed) { b.pressed = false; return true; }
  return false;
}
function press(id) {
  const b = input.buttons.get(id);
  if (!b) return;
  b.pressed = true;
  b.el.classList.add('pressed'); // feedback visual también con teclado
  setTimeout(() => { if (!b.held) b.el.classList.remove('pressed'); }, 110);
}

const KEY_PRESS = { Space: 'fire', KeyE: 'rainbow', Digit1: 'pig-red', Digit2: 'pig-cyan', Digit3: 'pig-gold', KeyF: 'enter', Enter: 'enter', ShiftLeft: 'dash', ShiftRight: 'dash' };
const BLOCK = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
export const isTyping = (e) => !!e.target?.closest?.('input, textarea, select, [contenteditable="true"]');

export function initInput(canvas) {
  setKbm(!matchMedia('(pointer: coarse)').matches);
  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);

  window.addEventListener('keydown', (e) => {
    if (isTyping(e)) return;   // escribiendo en un campo (beta, feedback, respaldo): las teclas no van al juego
    if (BLOCK.has(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (KEY_PRESS[e.code]) press(KEY_PRESS[e.code]);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => { keys.clear(); releaseAll(); });
  document.documentElement.addEventListener('mouseleave', () => { input.mouse.on = false; input.mouse.down = false; });

  // Bloqueos móviles: pull-to-refresh, zoom con gesto, menú contextual, doble tap.
  // Las listas marcadas con .scroll sí se pueden deslizar.
  document.addEventListener('touchmove', (e) => { if (e.cancelable && !e.target.closest?.('.scroll')) e.preventDefault(); }, { passive: false });
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('dblclick', (e) => e.preventDefault());
}

// El stick de disparo también puede tomarse directamente desde su elemento del HUD
export function bindAimStick(el) {
  el.dataset.hold = '1';
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!input.enabled) return;
    startAim(e, true);
  });
}

function startAim(e, fromHome) {
  const a = input.aim;
  if (a.active) return;
  input.usingTouch = e.pointerType !== 'mouse';
  if (input.usingTouch) setKbm(false);
  e.target.setPointerCapture?.(e.pointerId);
  const near = Math.hypot(e.clientX - aimHome.x, e.clientY - aimHome.y) < aimHome.r * 1.5;
  Object.assign(a, {
    active: true, id: e.pointerId, t0: performance.now(), dragged: false, manual: false, x: 0, y: 0, mag: 0,
    bx: fromHome || near ? aimHome.x : e.clientX, by: fromHome || near ? aimHome.y : e.clientY,
  });
  a.kx = e.clientX; a.ky = e.clientY;
  trackAim(e.clientX, e.clientY);
}

function trackAim(px, py) {
  const a = input.aim, R = TUNING.aimRadius * view.ui;
  let dx = px - a.bx, dy = py - a.by;
  const d = Math.hypot(dx, dy);
  if (d > R) { dx *= R / d; dy *= R / d; }
  a.kx = a.bx + dx; a.ky = a.by + dy;
  a.mag = Math.min(1, d / R);
  if (d > 0.001) { a.x = dx / Math.hypot(dx, dy); a.y = dy / Math.hypot(dx, dy); }
  if (a.mag > TUNING.aimDead) { a.dragged = true; a.manual = true; } else a.manual = false;
}

function onDown(e) {
  if (!input.enabled) return;
  e.preventDefault();
  // PC: el mouse apunta y dispara; el movimiento es con el teclado
  if (e.pointerType === 'mouse') {
    input.usingTouch = false;
    setKbm(true);
    input.mouse.on = true; input.mouse.x = e.clientX; input.mouse.y = e.clientY;
    if (e.button === 0) input.mouse.down = true;
    return;
  }
  input.usingTouch = true;
  setKbm(false);
  const left = e.clientX < view.cssW * 0.5;
  const j = input.joy;
  if (left) {
    // Joystick fijo (y cruceta): la base se queda en su sitio; el toque se mide desde ahí
    if (j.active) return;
    e.target.setPointerCapture?.(e.pointerId);
    j.active = true; j.id = e.pointerId;
    const home = input.pad === 'dpad' ? dpadHome : joyHome;
    j.bx = home.x; j.by = home.y; j.kx = e.clientX; j.ky = e.clientY;
    if (input.moveMode === 'floating') {
      // Semi-flotante: la base nace bajo el pulgar, sin salirse del cuadrante inferior izquierdo
      const R = TUNING.joyRadius * view.ui * 1.05, sl = view.safe.l * view.scale, sb = view.safe.b * view.scale;
      j.bx = Math.min(Math.max(e.clientX, sl + R + 6), view.cssW * 0.5 - R);
      j.by = Math.min(Math.max(e.clientY, view.cssH * 0.42), view.cssH - sb - R - 6);
    }
  } else {
    startAim(e, false);
  }
}

function onMove(e) {
  if (e.pointerType === 'mouse') { input.mouse.x = e.clientX; input.mouse.y = e.clientY; input.mouse.on = true; }
  const j = input.joy;
  if (j.active && e.pointerId === j.id) {   // la base no se mueve: solo la perilla sigue al dedo
    j.kx = e.clientX; j.ky = e.clientY;
    return;
  }
  const a = input.aim;
  if (a.active && e.pointerId === a.id) trackAim(e.clientX, e.clientY);
}

function onUp(e) {
  if (e.pointerType === 'mouse' && e.button === 0) input.mouse.down = false;
  if (input.joy.id === e.pointerId) { input.joy.active = false; input.joy.id = -1; }
  const a = input.aim;
  if (a.active && a.id === e.pointerId) {
    // Toque rápido (< aimDelay) sin arrastrar → disparo inmediato con auto-apuntado. Si se mantuvo
    // más, el disparo sostenido ya empezó (player.js) y no se suma otro.
    if (!a.dragged && performance.now() - a.t0 < TUNING.aimDelay * 1000) press('fire');
    a.active = false; a.id = -1; a.manual = false; a.mag = 0;
  }
  for (const b of input.buttons.values()) {
    if (b.ptr === e.pointerId) { b.ptr = -1; b.held = false; b.el.classList.remove('pressed'); }
  }
}

export function releaseAll() {
  input.joy.active = false; input.joy.id = -1;
  Object.assign(input.aim, { active: false, id: -1, manual: false, mag: 0, dragged: false });
  input.mouse.down = false;
  for (const b of input.buttons.values()) { b.ptr = -1; b.held = false; b.pressed = false; b.el.classList.remove('pressed'); }
}

export function updateInput() {
  let x = 0, y = 0;
  const j = input.joy;
  input.dir8 = -1;
  if (j.active && input.pad === 'dpad') {
    // Cruceta: 8 direcciones a velocidad plena; el centro (25 % del radio) es zona muerta
    const dx = j.kx - j.bx, dy = j.ky - j.by;
    if (Math.hypot(dx, dy) > dpadHome.r * 0.25) {
      const k = ((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8;
      input.dir8 = k;
      x = Math.cos(k * Math.PI / 4); y = Math.sin(k * Math.PI / 4);
      if (Math.abs(x) < 1e-6) x = 0; if (Math.abs(y) < 1e-6) y = 0;
    }
  } else if (j.active) {
    const R = TUNING.joyRadius * view.ui;
    const dx = (j.kx - j.bx) / R, dy = (j.ky - j.by) / R;
    const len = Math.hypot(dx, dy);
    if (len > TUNING.joyDead) {
      const mag = Math.min(1, (len - TUNING.joyDead) / (1 - TUNING.joyDead));
      x = (dx / len) * mag; y = (dy / len) * mag;
    }
  }
  const kx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
  const ky = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
  if (kx || ky) { const l = Math.hypot(kx, ky); x = kx / l; y = ky / l; }
  input.move.x = x; input.move.y = y;
  input.mag = Math.hypot(x, y);
}
