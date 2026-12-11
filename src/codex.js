// Códice: Fragmentos de Memoria (historia) + Bestiario (enemigos descubiertos con su sprite y derrotas)
// + (v3) Alquimia: las 3 Reacciones y el Dash con Parry, con candados y mejoras pagadas con Esencia.
import { FRAGMENTS, FRAGMENT_TOTAL } from './lore.js';
import { save } from './storage.js';
import { sprites, REAC_IMG, DASH_IMG, ESSENCE_URL, imgOr } from './assets.js';
import { sfxTap, sfxDeny, sfxFanfare } from './audio.js';
import { haptic } from './fx.js';
import { player } from './player.js';
import { COLORS } from './config.js';
import { ALCH_KINDS, ALCH_INFO, ALCH_MAX, PARRY_HINT, reactionUnlocked, parryUnlocked, alchLevel, alchCost, statText, buyAlchemy } from './alchemy.js';

const BEASTS = [
  { id: 'gotero', name: 'Gotero', sprite: 'gotero', txt: 'Gota veloz que persigue sin descanso. Rápido pero frágil.' },
  { id: 'manchador', name: 'Manchador', sprite: 'manchador', txt: 'Guarda distancia, se infla y escupe tinta. ¡Esquiva su aviso!' },
  { id: 'bruto', name: 'Bruto de Tinta', sprite: 'bruto', txt: 'Lento y pesado. Mucha vida: el Rayo Arcoíris lo derrite.' },
  { id: 'tintero', name: 'El Tintero Mayor', sprite: 'tintero', txt: 'Jefe de la Gran Mancha. Golpea el suelo, embiste e invoca Goteros.', boss: true },
];
// Títulos de los fragmentos (el texto vive en lore.js)
const FRAG_TITLES = { totem0: 'Tótem del Rocío', totem1: 'Tótem del Latido', totem2: 'Tótem de la Lluvia', rift0: 'Primera Grieta', rift1: 'Segunda Grieta' };

let root = null, tab = 'frag', closeCb = null;
const REAC_ICON = { steam: '💨', storm: '⚡', solar: '☀️' };

function build() {
  root = document.createElement('div');
  root.id = 'codex';
  root.className = 'lb-modal hidden';
  root.innerHTML = `
    <div class="panel candy">
      <div class="head">
        <div class="ttl toon-text">CÓDICE</div>
        <div class="seg candy">
          <button type="button" data-t="frag">Fragmentos</button>
          <button type="button" data-t="beast">Bestiario</button>
          <button type="button" data-t="alch">Alquimia</button>
        </div>
        <button class="x candy" type="button" aria-label="Cerrar">✕</button>
      </div>
      <div class="body scroll"></div>
    </div>`;
  document.body.appendChild(root);
  root.addEventListener('pointerdown', (e) => e.stopPropagation());
  root.querySelector('.x').onclick = () => { sfxTap(); closeCodex(); };
  root.addEventListener('click', (e) => { if (e.target === root) closeCodex(); });
  for (const b of root.querySelectorAll('.seg button')) b.onclick = () => { sfxTap(); tab = b.dataset.t; render(); };
  // Compras de Alquimia (delegado: la pestaña se vuelve a dibujar tras cada compra)
  root.querySelector('.body').addEventListener('click', (e) => {
    const b = e.target.closest('.abuy');
    if (!b) return;
    const { k, s } = b.dataset;
    if (buyAlchemy(k, s, player)) {
      sfxFanfare(); haptic([15, 30, 15]);
      render(true);
      const row = root.querySelector(`.arow[data-k="${k}"][data-s="${s}"]`);
      row?.querySelectorAll('.segs i.on')[alchLevel(k, s) - 1]?.animate([{ transform: 'scale(.2)' }, { transform: 'scale(1.5)' }, { transform: 'scale(1)' }], { duration: 420, easing: 'cubic-bezier(.3,1.9,.45,1)' });
    } else {
      sfxDeny();
      b.classList.remove('no'); void b.offsetWidth; b.classList.add('no');
    }
  });
}

const dot = (c) => `<i class="cdot" style="background:${COLORS[c]}"></i>`;
function alchemyHtml() {
  const ess = player.essence;
  const parry = parryUnlocked();
  let h = `<div class="count alc-bal"><img src="${ESSENCE_URL}" alt=""> Esencia <b>${ess}</b></div>`;
  h += `<div class="alc"><div class="pic">${imgOr(DASH_IMG, '⚡')}</div><div class="t"><b>Dash Cromático</b>
    <span>Libre desde el inicio · recarga 1,5 s. Rompe barriles y te hace invulnerable un instante.</span>
    <div class="sub ${parry ? '' : 'locked'}"><b>${parry ? '✓' : '🔒'} Parry «Tragar Tinta»</b>
    <span>${parry ? 'Dashea contra una bola de tinta: te la tragas y cargas el Arcoíris.' : PARRY_HINT}</span></div></div></div>`;
  for (const k of ALCH_KINDS) {
    const I = ALCH_INFO[k], on = reactionUnlocked(k);
    h += `<div class="alc ${on ? '' : 'lock'}"><div class="pic">${imgOr(REAC_IMG[k], REAC_ICON[k])}${on ? '' : '<em class="pad">🔒</em>'}</div><div class="t">
      <b>${I.name} <span class="rec">${dot(I.recipe[0])}+${dot(I.recipe[1])}</span></b>
      <span>${on ? I.txt : '🔒 ' + I.hint}</span>`;
    if (on) for (const st of ['dmg', 'r']) {
      const l = alchLevel(k, st), cost = alchCost(k, st);
      h += `<div class="arow" data-k="${k}" data-s="${st}"><div class="lv"><em>${statText(st, l)}</em>
        <span class="segs">${Array.from({ length: ALCH_MAX }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</span></div>
        <button class="abuy candy ${cost !== null && ess < cost ? 'poor' : ''}" type="button" data-k="${k}" data-s="${st}" ${cost === null ? 'disabled' : ''}>
        ${cost === null ? 'MÁX' : `<img src="${ESSENCE_URL}" alt=""><b>${cost}</b>`}</button></div>`;
    }
    h += `</div></div>`;
  }
  return h;
}

// Imagen del enemigo: el sprite ya reducido (canvas) → data URL una sola vez
const thumbs = {};
function thumb(key) {
  if (thumbs[key] !== undefined) return thumbs[key];
  const s = sprites[key];
  try { thumbs[key] = s ? s.cv.toDataURL() : null; } catch { thumbs[key] = null; }
  return thumbs[key];
}

function render(keepScroll = false) {
  root.querySelectorAll('.seg button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
  const body = root.querySelector('.body');
  if (tab === 'frag') {
    const ids = Object.keys(FRAGMENTS);
    body.innerHTML = `<div class="count">Recuperados <b>${save.fragments.length}/${FRAGMENT_TOTAL}</b></div>` + ids.map((id, i) => {
      const got = save.fragments.includes(id);
      return `<div class="frag ${got ? '' : 'lock'}"><div class="n">${i + 1}</div><div class="t"><b>${got ? FRAG_TITLES[id] || 'Fragmento' : '???'}</b>
        <span>${got ? FRAGMENTS[id] : 'Explora la Pradera Prisma: tótems brillantes y Grietas guardan recuerdos.'}</span></div></div>`;
    }).join('');
  } else if (tab === 'alch') {
    const y = body.scrollTop;
    body.innerHTML = alchemyHtml();
    if (keepScroll) { body.scrollTop = y; return; }
  } else {
    body.innerHTML = BEASTS.map((B) => {
      const n = save.kills[B.id] || 0, seen = n > 0, src = thumb(B.sprite);
      const pic = src ? `<img src="${src}" alt="">` : `<span class="blob"></span>`;
      return `<div class="beast ${seen ? '' : 'lock'} ${B.boss ? 'boss' : ''}"><div class="pic">${pic}</div>
        <div class="t"><b>${seen ? B.name : '???'}</b><span>${seen ? B.txt : 'Aún no lo has derrotado.'}</span>
        ${seen ? `<i>Derrotados: ${n}</i>` : ''}</div></div>`;
    }).join('');
  }
  body.scrollTop = 0;
}

export function openCodex(onClose, startTab) {
  if (!root) build();
  closeCb = onClose || null;
  if (startTab) tab = startTab;
  render();
  root.classList.remove('hidden');
  document.body.classList.add('modal');
}
export function closeCodex() {
  if (!root || root.classList.contains('hidden')) return;
  root.classList.add('hidden'); document.body.classList.remove('modal');
  const cb = closeCb; closeCb = null; cb?.();
}
export const codexOpen = () => root && !root.classList.contains('hidden');
