// Cinemática de entrada de Jefe / Mini-Jefe Élite: la IA queda en pausa (dungeon.cine), la cámara se
// desliza hasta el jefe con zoom 1.22×, entra una banda arcade diagonal (obsidiana + bisel ámbar, sin blur)
// con el ícono de jefe, su nombre y su amenaza. Dura 2,2 s y se puede saltar tocando tras 0,6 s.
// Al terminar la cámara vuelve a Kromi y destella "¡COMBATE!".
import { svgIcon } from './ui/icons.js';
import { setCameraFocus } from './camera.js';
import { ADV_ICON, imgOr } from './assets.js';

export const CINE_DUR = 2.2;
const SKIP_AFTER = 0.6, IMPACT_AT = 0.38, ZOOM = 1.22;

let root = null, flash = null, st = null;

function build() {
  root = document.createElement('div');
  root.id = 'bintro';
  root.className = 'hidden';
  root.innerHTML = `<div class="band"><i class="bev top"></i><i class="bev bot"></i></div>
    <div class="row"><span class="ic">${imgOr(ADV_ICON.boss, svgIcon('skull'), 'bimg')}</span>
    <div class="txt"><div class="k"></div><div class="t"></div><div class="s"></div></div></div>
    <div class="skip">Toca para continuar</div>`;
  document.body.appendChild(root);
  flash = document.createElement('div');
  flash.id = 'fightflash';
  flash.className = 'toon-text';
  flash.textContent = '¡COMBATE!';
  document.body.appendChild(flash);
}

function onSkip(e) {
  if (!st || st.t < SKIP_AFTER) return;
  if (e.type === 'keydown' && !['Space', 'Enter', 'Escape'].includes(e.code)) return;
  e.stopPropagation();
  st.t = Math.max(st.t, CINE_DUR);
}

// o: { x, y, title, sub, color, elite, onImpact(), onDone() }
export function startBossCine(o) {
  if (!root) build();
  endListeners();
  st = { ...o, t: 0, impact: false };
  setCameraFocus(o.x, o.y, ZOOM);
  root.style.setProperty('--bc', o.color || '#FFB82E');
  root.querySelector('.k').innerHTML = o.elite ? svgIcon('skull', null, 'kt') + ' MINI-JEFE ÉLITE' : svgIcon('crown', null, 'kt') + ' JEFE';
  root.querySelector('.t').textContent = o.title;
  root.querySelector('.s').textContent = o.sub || '';
  root.classList.remove('hidden', 'show', 'out', 'skippable');
  void root.offsetWidth;
  root.classList.add('show');
  document.body.classList.add('cine');
  addEventListener('pointerdown', onSkip, true);
  addEventListener('keydown', onSkip, true);
}

// Devuelve true el fotograma en que termina
export function updateBossCine(dt) {
  if (!st) return false;
  st.t += dt;
  if (!st.impact && st.t >= IMPACT_AT) { st.impact = true; st.onImpact?.(); }
  if (st.t >= SKIP_AFTER) root.classList.add('skippable');
  if (st.t < CINE_DUR) return false;
  const done = st.onDone;
  st = null;
  endListeners();
  root.classList.remove('show', 'skippable');
  root.classList.add('out');
  document.body.classList.remove('cine');
  setTimeout(() => { if (!st) root.classList.add('hidden'); }, 260);
  setCameraFocus(null);
  flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go');
  done?.();
  return true;
}

export const bossCineActive = () => !!st;

// Si se sale de la arena a media cinemática (pausa → Santuario, derrota): limpia todo
export function cancelBossCine() {
  if (!root) return;
  st = null;
  endListeners();
  root.classList.add('hidden');
  root.classList.remove('show', 'out', 'skippable');
  document.body.classList.remove('cine');
  setCameraFocus(null);
}

function endListeners() {
  removeEventListener('pointerdown', onSkip, true);
  removeEventListener('keydown', onSkip, true);
}
