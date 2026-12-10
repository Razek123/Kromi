// Códice: Fragmentos de Memoria (historia) + Bestiario (enemigos descubiertos con su sprite y derrotas).
import { FRAGMENTS, FRAGMENT_TOTAL } from './lore.js';
import { save } from './storage.js';
import { sprites } from './assets.js';
import { sfxTap } from './audio.js';

const BEASTS = [
  { id: 'gotero', name: 'Gotero', sprite: 'gotero', txt: 'Gota veloz que persigue sin descanso. Rápido pero frágil.' },
  { id: 'manchador', name: 'Manchador', sprite: 'manchador', txt: 'Guarda distancia, se infla y escupe tinta. ¡Esquiva su aviso!' },
  { id: 'bruto', name: 'Bruto de Tinta', sprite: 'bruto', txt: 'Lento y pesado. Mucha vida: el Rayo Arcoíris lo derrite.' },
  { id: 'tintero', name: 'El Tintero Mayor', sprite: 'tintero', txt: 'Jefe de la Gran Mancha. Golpea el suelo, embiste e invoca Goteros.', boss: true },
];
// Títulos de los fragmentos (el texto vive en lore.js)
const FRAG_TITLES = { totem0: 'Tótem del Rocío', totem1: 'Tótem del Latido', totem2: 'Tótem de la Lluvia', rift0: 'Primera Grieta', rift1: 'Segunda Grieta' };

let root = null, tab = 'frag';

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
}

// Imagen del enemigo: el sprite ya reducido (canvas) → data URL una sola vez
const thumbs = {};
function thumb(key) {
  if (thumbs[key] !== undefined) return thumbs[key];
  const s = sprites[key];
  try { thumbs[key] = s ? s.cv.toDataURL() : null; } catch { thumbs[key] = null; }
  return thumbs[key];
}

function render() {
  root.querySelectorAll('.seg button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
  const body = root.querySelector('.body');
  if (tab === 'frag') {
    const ids = Object.keys(FRAGMENTS);
    body.innerHTML = `<div class="count">Recuperados <b>${save.fragments.length}/${FRAGMENT_TOTAL}</b></div>` + ids.map((id, i) => {
      const got = save.fragments.includes(id);
      return `<div class="frag ${got ? '' : 'lock'}"><div class="n">${i + 1}</div><div class="t"><b>${got ? FRAG_TITLES[id] || 'Fragmento' : '???'}</b>
        <span>${got ? FRAGMENTS[id] : 'Explora la Pradera Prisma: tótems brillantes y Grietas guardan recuerdos.'}</span></div></div>`;
    }).join('');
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

export function openCodex() {
  if (!root) build();
  render();
  root.classList.remove('hidden');
  document.body.classList.add('modal');
}
export function closeCodex() { root?.classList.add('hidden'); document.body.classList.remove('modal'); }
export const codexOpen = () => root && !root.classList.contains('hidden');
