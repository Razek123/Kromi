// Desbloqueos progresivos (v3.2): tarjetas celebratorias y mini-tutorial de Alquimia.
//  - Una partida nueva empieza solo con ¡VAPOR! (Cian + Rojo).
//  - ¡TORMENTA! (Cian + Oro): al sellar la Grieta 1 o superar una Sala 4 (Élite).
//  - ¡SOLAR! (Rojo + Oro) + Parry «Tragar Tinta»: al vencer al Tintero Mayor.
//  - Cada desbloqueo nuevo muestra una tarjeta que explica qué hace y cómo se forma.
//  - La primera vez que entras a combate (o abres ALQUIMIA) sale un tutorial de 2 pasos con "Entendido".
// Mientras hay una tarjeta en pantalla, main.js congela la simulación (unlockShown).
import { save, writeSave } from './storage.js';
import { ALCH_INFO, reactionUnlocked } from './alchemy.js';
import { REAC_IMG, DASH_IMG, imgOr, spriteThumb } from './assets.js';
import { COLORS } from './config.js';
import { input, releaseAll } from './input.js';
import { sfxFanfare, sfxTap } from './audio.js';
import { haptic } from './fx.js';

const REAC_ICON = { steam: '💨', storm: '⚡', solar: '☀️' };
const dot = (c) => `<i class="udot" style="background:${COLORS[c]}"></i>`;
const queue = [];
let root = null, shown = false, prevInput = true, doneCb = null;

function build() {
  root = document.createElement('div');
  root.id = 'unlock';
  root.className = 'hidden';
  document.body.appendChild(root);
  root.addEventListener('pointerdown', (e) => e.stopPropagation());
}

export const unlockShown = () => shown;

// Tarjeta genérica: { tag, title, img, imgFb, recipe:[c1,c2], txt, extra, btn, onClose }
export function showCard(o) {
  queue.push({ kind: 'card', ...o });
  if (!shown) next();
}

function open() {
  shown = true;
  prevInput = input.enabled;
  input.enabled = false;
  releaseAll();
  root.classList.remove('hidden');
}
function close() {
  root.classList.add('hidden');
  shown = false;
  input.enabled = prevInput;
  const cb = doneCb; doneCb = null; cb?.();
  if (queue.length) next();
}

function next() {
  if (!root) build();
  const o = queue.shift();
  if (!o) return;
  doneCb = o.onClose || null;
  if (o.kind === 'tut') renderTutorial(); else renderCard(o);
  open();
  const panel = root.querySelector('.panel');
  panel.animate([{ transform: 'scale(.5) rotate(-4deg)', opacity: 0 }, { transform: 'scale(1.06)', opacity: 1 }, { transform: 'scale(1)' }],
    { duration: 460, easing: 'cubic-bezier(.3,1.6,.45,1)' });
  root.querySelector('.ok').onclick = () => { sfxTap(); close(); };
}

function renderCard(o) {
  root.className = 'card';
  root.innerHTML = `
    <div class="panel candy">
      <div class="rays"></div>
      <div class="pic">${o.img ? imgOr(o.img, o.imgFb || '✨') : `<span class="emo">${o.imgFb || '✨'}</span>`}</div>
      <div class="t">
        <div class="tag">${o.tag || '¡DESBLOQUEADO!'}</div>
        <div class="ttl toon-text ${o.title.length > 14 ? 'long' : ''}">${o.title}</div>
        ${o.recipe ? `<div class="rec">${dot(o.recipe[0])}<b>+</b>${dot(o.recipe[1])}<span>${o.recipeTxt || ''}</span></div>` : ''}
        <p>${o.txt}</p>
        ${o.extra ? `<p class="ex">${o.extra}</p>` : ''}
        <button class="ok btn-big candy" type="button"><span>${o.btn || '¡GENIAL!'}</span></button>
      </div>
    </div>`;
  sfxFanfare(true);
  haptic([20, 30, 20, 30, 60]);
}

function renderTutorial() {
  root.className = 'tut';
  const enemy = spriteThumb('gotero');
  const foe = enemy ? `<img src="${enemy}" alt="">` : '<span class="blob"></span>';
  root.innerHTML = `
    <div class="panel candy">
      <div class="head"><span class="tag">ALQUIMIA</span><b class="toon-text">¡Combina colores!</b></div>
      <div class="steps">
        <div class="step s1">
          <div class="art"><div class="foe">${foe}<i class="mark" style="--c:${COLORS.red}"></i></div><i class="shot" style="--c:${COLORS.red}"></i></div>
          <p><b>1</b> Marca a un enemigo con un color</p>
        </div>
        <div class="arrow">➜</div>
        <div class="step s2">
          <div class="art">
            <div class="arc"><i style="--c:${COLORS.red}"></i><i class="on" style="--c:${COLORS.cyan}"></i><i style="--c:${COLORS.gold}"></i><em class="finger">👆</em></div>
            <div class="boom">${imgOr(REAC_IMG.steam, '💨')}</div>
          </div>
          <p><b>2</b> Cambia rápido arriba del disparo y pégale con otro color para detonar Alquimia</p>
        </div>
      </div>
      <button class="ok btn-big candy" type="button"><span>ENTENDIDO</span></button>
    </div>`;
}

// ---------- Tutorial ----------
export function maybeTutorial(onClose) {
  if (save.alchTut || queue.some((q) => q.kind === 'tut') || (shown && root.className === 'tut')) return false;
  save.alchTut = true;
  writeSave();
  queue.unshift({ kind: 'tut', onClose });
  if (!shown) next();
  return true;
}

// ---------- Desbloqueos de Alquimia ----------
const UNLOCK_CARDS = {
  storm: () => ({
    title: '¡TORMENTA!', img: REAC_IMG.storm, imgFb: REAC_ICON.storm, recipe: ALCH_INFO.storm.recipe, recipeTxt: 'Cian + Oro',
    txt: ALCH_INFO.storm.txt, extra: 'Marca con Cian y remata con Oro (o al revés). Mejórala en MEJORAS › ALQUIMIA.',
  }),
  solar: () => ({
    title: '¡SOLAR!', img: REAC_IMG.solar, imgFb: REAC_ICON.solar, recipe: ALCH_INFO.solar.recipe, recipeTxt: 'Rojo + Oro',
    txt: ALCH_INFO.solar.txt, extra: `${imgOr(DASH_IMG, '⚡', 'mini')} <b>+ Parry «Tragar Tinta»:</b> dashea contra una bola de tinta para tragártela y cargar el Arcoíris.`,
  }),
};
// Revisa lo recién desbloqueado y encola sus tarjetas. Devuelve cuántas salieron.
export function checkUnlocks() {
  let n = 0;
  for (const k of ['storm', 'solar']) {
    if (!reactionUnlocked(k) || save.seenUnlocks.includes(k)) continue;
    save.seenUnlocks.push(k);
    showCard({ tag: '¡NUEVA ALQUIMIA!', ...UNLOCK_CARDS[k]() });
    n++;
  }
  if (n) writeSave();
  return n;
}
