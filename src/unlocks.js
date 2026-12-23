// Desbloqueos progresivos (v3.2): tarjetas celebratorias y mini-tutorial de Alquimia.
//  - Una partida nueva empieza solo con ¡VAPOR! (Cian + Rojo).
//  - ¡TORMENTA! (Cian + Oro): al sellar la Grieta 1 o superar una Sala 4 (Élite).
//  - ¡SOLAR! (Rojo + Oro) + Parry «Tragar Tinta»: al vencer al Tintero Mayor.
//  - Mundo 2: ¡VIOLETA! (Sala 2 del Jardín), ¡ESMERALDA! (Sala 4) y ¡ECLIPSE! (al vencer a la Reina).
//  - Cada desbloqueo nuevo muestra una tarjeta que explica qué hace y cómo se forma.
//  - La primera vez que entras a combate (o abres ALQUIMIA) sale un tutorial de 2 pasos con "Entendido".
// Mientras hay una tarjeta en pantalla, main.js congela la simulación (unlockShown).
import { ic, svgIcon } from './ui/icons.js';
import { save, writeSave } from './storage.js';
import { ALCH_INFO, REAC_ICON, reactionUnlocked } from './alchemy.js';
import { REAC_IMG, DASH_IMG, ADV_ICON, imgOr, spriteThumb } from './assets.js';
import { COLORS } from './config.js';
import { input, releaseAll } from './input.js';
import { sfxFanfare, sfxTap } from './audio.js';
import { haptic } from './fx.js';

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

// Tarjeta genérica: { tag, title, img, imgFb, recipe:[c1,c2], txt, extra, btn, guide, onClose }
// guide: muestra la insignia de la Guía (unlockGuide.js) en la esquina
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
      ${o.guide ? `<span class="gbadge">${imgOr(ADV_ICON.guide, svgIcon('bulb'))}</span>` : ''}
      <div class="pic">${o.img ? imgOr(o.img, ic(o.imgFb || 'sparkle')) : `<span class="emo">${ic(o.imgFb || 'sparkle')}</span>`}</div>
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
        <div class="arrow">${svgIcon('arrowR')}</div>
        <div class="step s2">
          <div class="art">
            <div class="arc"><i style="--c:${COLORS.red}"></i><i class="on" style="--c:${COLORS.cyan}"></i><i style="--c:${COLORS.gold}"></i><em class="finger">${svgIcon('tap')}</em></div>
            <div class="boom">${imgOr(REAC_IMG.steam, svgIcon('cloud'))}</div>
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
    txt: ALCH_INFO.solar.txt, extra: `${imgOr(DASH_IMG, svgIcon('bolt'), 'mini')} <b>+ Parry «Tragar Tinta»:</b> dashea contra una bola de tinta para tragártela y cargar el Arcoíris.`,
  }),
};
// Colores del Mundo 2: su tarjeta presenta también las Alquimias que traen (y las da por vistas)
const COLOR_CARDS = {
  violet: () => ({
    tag: '¡NUEVO COLOR!', title: '¡VIOLETA!', img: 'crystal_violet.webp', imgFb: svgIcon('heart', '#9B5DE5'),
    txt: 'Disparo perforante: atraviesa hasta 3 enemigos en línea.',
    extra: `Nuevas Alquimias: <b>${svgIcon('snow')} Cristalización</b> ${dot('cyan')}+${dot('violet')} y <b>${svgIcon('spiral')} Supernova</b> ${dot('red')}+${dot('violet')}. Equípalo en MEJORAS › PALETA.`,
  }),
  emerald: () => ({
    tag: '¡NUEVO COLOR!', title: '¡ESMERALDA!', img: 'crystal_emerald.webp', imgFb: svgIcon('heart', '#57D9A3'),
    txt: 'Disparo ácido: deja un charco que corroe y derrite los Escudos de Color.',
    extra: `Nueva Alquimia: <b>${svgIcon('acid')} Ácido</b> ${dot('gold')}+${dot('emerald')}. Equípala en MEJORAS › PALETA.`,
  }),
};
UNLOCK_CARDS.eclipse = () => ({
  title: '¡ECLIPSE!', img: REAC_IMG.eclipse, imgFb: REAC_ICON.eclipse, recipe: ALCH_INFO.eclipse.recipe, recipeTxt: 'Violeta + Esmeralda',
  txt: ALCH_INFO.eclipse.txt, extra: 'La Alquimia definitiva: marca con Violeta y remata con Esmeralda (o al revés).',
});
// Datos de tarjeta de un paso (para la Guía de Desbloqueos y su vista previa DEV)
export function unlockCardData(id) {
  if (UNLOCK_CARDS[id]) return { tag: '¡NUEVA ALQUIMIA!', ...UNLOCK_CARDS[id]() };
  if (COLOR_CARDS[id]) return COLOR_CARDS[id]();
  return null;
}
const STEPS = [
  { id: 'storm', ok: () => reactionUnlocked('storm'), card: () => ({ tag: '¡NUEVA ALQUIMIA!', ...UNLOCK_CARDS.storm() }) },
  { id: 'solar', ok: () => reactionUnlocked('solar'), card: () => ({ tag: '¡NUEVA ALQUIMIA!', ...UNLOCK_CARDS.solar() }) },
  { id: 'violet', ok: () => save.violet, card: COLOR_CARDS.violet, also: ['crystal', 'nova'] },
  { id: 'emerald', ok: () => save.emerald, card: COLOR_CARDS.emerald, also: ['acid'] },
  { id: 'eclipse', ok: () => reactionUnlocked('eclipse'), card: () => ({ tag: '¡ALQUIMIA DEFINITIVA!', ...UNLOCK_CARDS.eclipse() }) },
];
// Revisa lo recién desbloqueado y encola sus tarjetas. Devuelve cuántas salieron.
export function checkUnlocks() {
  let n = 0;
  for (const S of STEPS) {
    if (!S.ok() || save.seenUnlocks.includes(S.id)) continue;
    save.seenUnlocks.push(S.id, ...(S.also || []));
    showCard({ guide: true, ...S.card() });
    n++;
  }
  if (n) writeSave();
  return n;
}
