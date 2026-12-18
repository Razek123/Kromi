// Tutorial para principiantes (Campaña v1.0 · Parte 1)
//  A) Sala de Práctica: arena luminosa y segura con 4 objetivos en vivo. Cada paso resalta su control
//     (flecha + pulso) y solo avanza al cumplirse. Al final: confeti, +30 Esencia y al Santuario.
//     Sale sola en la primera partida (tras el prólogo) o desde Ajustes → "Repetir Tutorial".
//  B) Primera visita al Santuario: 4 avisos cortos y secuenciales con la Guía y "Entendido".
// Solo DOM ligero (sin blur): el arte de la arena y los muñecos es el de siempre.
import { svgIcon } from './ui/icons.js';
import { save, writeSave } from './storage.js';
import { player } from './player.js';
import { input } from './input.js';
import { PIGMENT_KEYS, RAINBOW } from './config.js';
import { area } from './world.js';
import { dungeon, setPracticeHook, leavePractice, spawnArenaEnemy, spawnArenaCrystal } from './dungeon.js';
import { burst, sparkles, haptic } from './fx.js';
import { ADV_ICON, imgOr } from './assets.js';
import { showBanner } from './hud.js';
import { unlockShown } from './unlocks.js';
import { sfxTap, sfxPick, sfxFanfare } from './audio.js';

const REWARD = 30;
const STEPS = [
  { t: 'Desliza para mover a Kromi', s: () => `Lado izquierdo de la pantalla · ${input.pad === 'dpad' ? 'usas la Cruceta' : 'usas el Joystick'} (cámbialo en Ajustes)`,
    focus: () => (input.pad === 'dpad' ? ['#dpad'] : ['#joy']) },
  { t: 'Dispara al muñeco de tinta y cambia de color en el arco', s: () => 'Arrastra el stick derecho para apuntar · toca un orbe de color',
    focus: (S) => (S.hit ? ['#pigs'] : ['#aim']) },
  { t: 'Combina 2 colores en el mismo enemigo para detonar una Reacción', s: () => 'Ej.: pégale con Cian y remátalo con Rojo = ¡VAPOR!',
    focus: () => ['#pigs', '#aim'] },
  { t: 'Usa Dash para esquivar y absorber orbes brillantes o limpiar tinta', s: () => 'Toca DASH mientras te mueves hacia los orbes',
    focus: () => ['#btn-dash'] },
];

let ui = null, S = null;

function buildUi() {
  ui = {};
  const card = document.createElement('div');
  card.id = 'tutcard';
  card.className = 'hidden';
  card.innerHTML = `<span class="gi">${imgOr(ADV_ICON.guide, svgIcon('bulb'))}</span>
    <div class="tx"><div class="k"></div><div class="t"></div><div class="s"></div></div>
    <div class="dots">${STEPS.map(() => '<i></i>').join('')}</div><span class="ok">✓</span>
    ${Array.from({ length: 10 }, (_, i) => `<i class="cf" style="--i:${i};--c:${RAINBOW[i % RAINBOW.length]}"></i>`).join('')}`;
  const skip = document.createElement('button');
  skip.id = 'tutskip';
  skip.type = 'button';
  skip.className = 'hidden';
  skip.textContent = 'Saltar tutorial ›';
  skip.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (S && !S.done) { sfxTap(); finish(true); } });
  const arrow = document.createElement('div');
  arrow.id = 'tutarrow';
  arrow.className = 'hidden';
  arrow.innerHTML = '<i></i>';
  document.body.append(card, skip, arrow);
  ui.card = card; ui.skip = skip; ui.arrow = arrow;
  ui.k = card.querySelector('.k'); ui.t = card.querySelector('.t'); ui.s = card.querySelector('.s');
  ui.dots = [...card.querySelectorAll('.dots i')];
}

// Muñecos a la vista de Kromi (arriba a izquierda y derecha de donde aparece)
const DUMMIES = [[-190, -230], [190, -230]];
let home = { x: 0, y: 0 };
function spawnDummy(i) {
  const [dx, dy] = DUMMIES[i];
  const e = spawnArenaEnemy('gotero', home.x + dx, Math.max(area.wall + 90, home.y + dy), { dummy: true });
  if (!e) return null;
  e.hp = e.max = 260;
  burst(e.x, e.y, '#ffffff', 1, 0, { kind: 2, size: 70, life: 0.35 });
  return e;
}

function begin() {
  if (!ui) buildUi();
  save.alchTut = true;   // este tutorial ya enseña la Alquimia
  writeSave();
  home = { x: player.x, y: player.y };
  S = { step: -1, t: 0, dist: 0, lx: player.x, ly: player.y, hit: false, c0: player.current, r0: 0, d0: 0, a0: 0,
    dummies: [spawnDummy(0), spawnDummy(1)], respawn: [0, 0], okT: 0, done: false, endT: 0, focusEls: [], arrowT: 0 };
  ui.card.classList.remove('hidden', 'win', 'good');
  ui.skip.classList.remove('hidden');
  next();
}

function next() {
  S.step++;
  S.okT = 0;
  if (S.step >= STEPS.length) { finish(false); return; }
  const St = STEPS[S.step];
  S.dist = 0; S.hit = false; S.c0 = player.current;
  S.r0 = save.reacts; S.d0 = player.dashId; S.a0 = player.absorbs;
  if (S.step === 3) { S.orbT = 0; spawnOrbs(); }
  ui.k.textContent = `PASO ${S.step + 1}/${STEPS.length}`;
  ui.t.textContent = St.t;
  ui.s.textContent = St.s();
  ui.dots.forEach((d, i) => { d.classList.toggle('on', i < S.step); d.classList.toggle('cur', i === S.step); });
  ui.card.classList.remove('good');
  ui.card.animate([{ transform: 'scale(.85)', opacity: 0.4 }, { transform: 'scale(1)', opacity: 1 }], { duration: 280, easing: 'cubic-bezier(.3,1.6,.45,1)' });
  setFocus(St.focus(S));
}

function setFocus(sels) {
  const key = sels.join();
  if (S.focusKey === key) return;
  S.focusKey = key;
  for (const n of S.focusEls) n.classList.remove('tut-focus');
  S.focusEls = sels.map((q) => document.querySelector(q)).filter(Boolean);
  for (const n of S.focusEls) n.classList.add('tut-focus');
  S.arrowT = 0;
}
function clearFocus() {
  if (!S) return;
  for (const n of S.focusEls) n.classList.remove('tut-focus');
  S.focusEls = []; S.focusKey = '';
  ui.arrow.classList.add('hidden');
}

// Flecha sobre el control resaltado (se recoloca 4 veces por segundo: barato)
function placeArrow(dt) {
  if ((S.arrowT -= dt) > 0) return;
  S.arrowT = 0.25;
  const n = S.focusEls[0];
  if (!n) { ui.arrow.classList.add('hidden'); return; }
  let r = n.getBoundingClientRect();
  if (r.width < 4) {   // #pigs es un ancla sin tamaño: usa sus orbes
    const kids = [...n.children].map((c) => c.getBoundingClientRect());
    if (kids.length) r = { left: Math.min(...kids.map((k) => k.left)), right: Math.max(...kids.map((k) => k.right)), top: Math.min(...kids.map((k) => k.top)) };
  }
  const x = (r.left + r.right) / 2, y = r.top;
  ui.arrow.style.transform = `translate(${x.toFixed(0)}px,${y.toFixed(0)}px)`;
  ui.arrow.classList.remove('hidden');
}

// Orbes brillantes repartidos alrededor de Kromi (paso 4)
function spawnOrbs() {
  for (let i = 0; i < 4; i++) {
    const a = -Math.PI / 2 + (i - 1.5) * 0.75, k = PIGMENT_KEYS[i % PIGMENT_KEYS.length];
    const x = Math.max(area.wall + 80, Math.min(area.w - area.wall - 80, player.x + Math.cos(a) * 260));
    spawnArenaCrystal(k, x, Math.max(area.wall + 80, player.y + Math.sin(a) * 200));
  }
}

function stepDone() {
  switch (S.step) {
    case 0: return S.dist >= 240;
    case 1: return S.hit && player.current !== S.c0 && !!player.current;
    case 2: return save.reacts > S.r0;
    case 3: return player.dashId > S.d0 && player.absorbs > S.a0;
    default: return false;
  }
}

function tick(dt) {
  if (!S) begin();
  if (S.done) {
    if ((S.endT -= dt) <= 0 && !S.left) { S.left = true; leavePractice(); }
    return;
  }
  S.t += dt;
  // Medidores llenos: en la práctica siempre hay color para disparar
  for (const k of PIGMENT_KEYS) player.stomach[k] = Math.max(player.stomach[k], player.stomachMax * 0.7);
  player.hp = player.maxHp;
  // Distancia recorrida (paso 1)
  S.dist += Math.hypot(player.x - S.lx, player.y - S.ly);
  S.lx = player.x; S.ly = player.y;
  // Muñecos: ¿golpeados? y reaparición si caen
  for (let i = 0; i < S.dummies.length; i++) {
    const e = S.dummies[i];
    if (e && e.alive && e.hp < e.max) S.hit = true;
    if (!e || !e.alive) {
      if (e && !e.alive) S.hit = true;
      S.respawn[i] += dt;
      if (S.respawn[i] > 1.2) { S.respawn[i] = 0; S.dummies[i] = spawnDummy(i); }
    }
  }
  // Paso 4: si se acabaron los orbes sin conseguirlo, salen más
  if (S.step === 3 && (S.orbT = (S.orbT || 0) + dt) > 7) { S.orbT = 0; spawnOrbs(); }
  if (S.step === 1) setFocus(STEPS[1].focus(S));
  placeArrow(dt);
  if (S.okT > 0) { if ((S.okT -= dt) <= 0) next(); return; }
  if (stepDone()) {
    S.okT = 0.75;
    ui.card.classList.add('good');
    ui.dots[S.step]?.classList.add('on');
    clearFocus();
    sfxPick();
    haptic(25);
    sparkles(player.x, player.y - 30, 5, 220);
  }
}

function finish(skipped) {
  S.done = true;
  clearFocus();
  save.tutorialDone = true;
  if (!skipped) {
    player.essence += REWARD;
    for (const c of RAINBOW) burst(player.x, player.y - 20, c, 8, 380, { size: 5.5, up: 160 });
    sparkles(player.x, player.y - 40, 14, 340);
    showBanner('¡TUTORIAL COMPLETADO!', `+${REWARD} Esencia · ¡Bienvenido al Santuario!`, 2.2);
    sfxFanfare(true);
    haptic([20, 30, 20, 30, 60]);
    ui.k.textContent = '¡LISTO!';
    ui.t.textContent = '¡Ya sabes lo básico!';
    ui.s.textContent = `+${REWARD} Esencia`;
    ui.card.classList.add('win');
  }
  writeSave();
  ui.skip.classList.add('hidden');
  S.endT = skipped ? 0 : 2.4;
}

// Al volver al Santuario (también si se sale por la Pausa): limpia la interfaz del tutorial
export function tutorialCleanup() {
  if (!S) return;
  clearFocus();
  if (!save.tutorialDone) { save.tutorialDone = true; writeSave(); }   // salir por la Pausa = omitirlo
  S = null;
  ui.card.classList.add('hidden');
  ui.skip.classList.add('hidden');
  ui.arrow.classList.add('hidden');
}

export const tutorialActive = () => !!S && dungeon.mode === 'practice';

setPracticeHook(tick);

// ---------- B) Recorrido del Santuario (primera visita) ----------
const TOUR = [
  { q: '.lb-home .play', t: 'Toca JUGAR para salir a la Aventura y purificar Cromalia.' },
  { q: '.lb-side [data-tab="upgrades"]', t: 'En MEJORAS gastas Esencia en vida, daño y nuevas Alquimias.' },
  { q: '.lb-side [data-tab="wardrobe"]', t: 'El VESTIDOR guarda tus Aspectos y tus Estelas de Luz.' },
  { q: '.lb-side [data-tab="season"]', also: '.lb-side [data-tab="missions"]', t: 'Cumple MISIONES y sube la TEMPORADA para ganar premios.' },
];
let tour = null;

// Arranca el recorrido si toca (Sala de Práctica hecha y recorrido no visto). force: desde DEV.
export function maybeLobbyTour(force = false) {
  if (tour || (!force && (save.lobbyTour || !save.tutorialDone))) return;
  tour = { i: -1, el: null, hl: [] };
  const wait = () => {
    if (!tour) return;
    if (unlockShown() || !document.body.classList.contains('lobby')) { setTimeout(wait, 500); return; }
    tourNext();
  };
  setTimeout(wait, 650);
}

function tourNext() {
  for (const n of tour.hl) n.classList.remove('tour-hl');
  tour.i++;
  if (tour.i >= TOUR.length || !document.body.classList.contains('lobby')) { endTour(); return; }
  const T = TOUR[tour.i];
  const tgt = document.querySelector(T.q);
  if (!tgt) { tourNext(); return; }
  tour.hl = [tgt, T.also && document.querySelector(T.also)].filter(Boolean);
  for (const n of tour.hl) n.classList.add('tour-hl');
  if (!tour.el) {
    tour.el = document.createElement('div');
    tour.el.id = 'tourtip';
    tour.el.innerHTML = `<div class="box candy"><span class="gi">${imgOr(ADV_ICON.guide, svgIcon('bulb'))}</span><div class="tx"><small></small><p></p></div><button class="ok btn-big candy" type="button"><span>ENTENDIDO</span></button></div><i class="pt"></i>`;
    tour.el.addEventListener('pointerdown', (e) => e.stopPropagation());
    tour.el.querySelector('.ok').onclick = () => { sfxTap(); tourNext(); };
    document.body.appendChild(tour.el);
  }
  tour.el.querySelector('small').textContent = `GUÍA ${tour.i + 1}/${TOUR.length}`;
  tour.el.querySelector('p').textContent = T.t;
  // Junto al objetivo: a su derecha si está en la mitad izquierda, si no a su izquierda
  const r = tgt.getBoundingClientRect(), box = tour.el.querySelector('.box');
  const right = (r.left + r.right) / 2 < innerWidth / 2;
  tour.el.classList.toggle('r', right);
  tour.el.classList.toggle('l', !right);
  const bw = Math.min(innerWidth * 0.46, box.offsetWidth || 320), bh = box.offsetHeight || 110;
  const x = right ? r.right + 14 : r.left - 14 - bw;
  const y = Math.max(8, Math.min(innerHeight - bh - 8, (r.top + r.bottom) / 2 - bh / 2));
  tour.el.style.left = `${Math.max(8, x).toFixed(0)}px`;
  tour.el.style.top = `${y.toFixed(0)}px`;
  tour.el.style.setProperty('--py', `${((r.top + r.bottom) / 2 - y).toFixed(0)}px`);
  tour.el.classList.remove('show'); void tour.el.offsetWidth; tour.el.classList.add('show');
}

function endTour() {
  if (!tour) return;
  for (const n of tour.hl) n.classList.remove('tour-hl');
  tour.el?.remove();
  tour = null;
  save.lobbyTour = true;
  writeSave();
}
export function cancelLobbyTour() { if (tour) { for (const n of tour.hl) n.classList.remove('tour-hl'); tour.el?.remove(); tour = null; } }
