// Códice: Fragmentos de Memoria (historia) + Bestiario (enemigos descubiertos con su sprite y derrotas)
// + (v3.2) Epílogos: los 3 finales coleccionables de las Rutas de portal (1/3, 2/3, 3/3)
// + (v3.5) Evoluciones de carta descubiertas (0/4 → 4/4).
// La Alquimia vive ahora en MEJORAS › ALQUIMIA.
import { FRAGMENTS, FRAGMENT_TOTAL } from './lore.js';
import { save } from './storage.js';
import { spriteThumb, imgOr } from './assets.js';
import { sfxTap } from './audio.js';
import { ROUTES, ROUTE_IDS, ENDINGS } from './data/routes.js';
import { EVOS, evoFile } from './evolutions.js';

const BEASTS = [
  { id: 'gotero', name: 'Gotero', sprite: 'gotero', txt: 'Gota veloz que persigue sin descanso. Rápido pero frágil.' },
  { id: 'manchador', name: 'Manchador', sprite: 'manchador', txt: 'Guarda distancia, se infla y escupe tinta. ¡Esquiva su aviso!' },
  { id: 'bruto', name: 'Bruto de Tinta', sprite: 'bruto', txt: 'Lento y pesado. Mucha vida: el Rayo Arcoíris lo derrite.' },
  { id: 'tintero', name: 'El Tintero Mayor', sprite: 'tintero', txt: 'Jefe de la Gran Mancha. Golpea el suelo, embiste e invoca Goteros.', boss: true },
  { id: 'prismato', name: 'Prismato', sprite: 'prismato', txt: 'Mundo 2. Tinta cristalizada: guarda distancia y dispara ráfagas de 2 esquirlas.' },
  { id: 'reina', name: 'La Reina de Cristal', sprite: 'reina', txt: 'Jefa del Jardín. Rayo Prisma con carril de aviso y, furiosa, una Nova de esquirlas.', boss: true },
];
// Títulos de los fragmentos (el texto vive en lore.js)
const FRAG_TITLES = { totem0: 'Tótem del Rocío', totem1: 'Tótem del Latido', totem2: 'Tótem de la Lluvia', rift0: 'Primera Grieta', rift1: 'Segunda Grieta' };

let root = null, tab = 'frag', closeCb = null;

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
          <button type="button" data-t="end">Epílogos</button>
          <button type="button" data-t="evo">Evoluciones</button>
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
const thumb = spriteThumb;

function render() {
  root.querySelectorAll('.seg button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
  root.querySelector('.seg [data-t="end"]').textContent = `Epílogos ${save.endings.length}/${ROUTE_IDS.length}`;
  root.querySelector('.seg [data-t="evo"]').textContent = `Evoluciones ${save.evos.length}/${EVOS.length}`;
  const body = root.querySelector('.body');
  if (tab === 'frag') {
    const ids = Object.keys(FRAGMENTS);
    body.innerHTML = `<div class="count">Recuperados <b>${save.fragments.length}/${FRAGMENT_TOTAL}</b></div>` + ids.map((id, i) => {
      const got = save.fragments.includes(id);
      return `<div class="frag ${got ? '' : 'lock'}"><div class="n">${i + 1}</div><div class="t"><b>${got ? FRAG_TITLES[id] || 'Fragmento' : '???'}</b>
        <span>${got ? FRAGMENTS[id] : 'Explora la Pradera Prisma: tótems brillantes y Grietas guardan recuerdos.'}</span></div></div>`;
    }).join('');
  } else if (tab === 'end') {
    body.innerHTML = `<div class="count">Epílogos <b>${save.endings.length}/${ROUTE_IDS.length}</b> · completa una Grieta o un Asalto eligiendo una Ruta tras la Sala 2</div>` + ROUTE_IDS.map((id) => {
      const got = save.endings.includes(id), R = ROUTES[id], E = ENDINGS[id];
      return `<div class="frag end ${got ? '' : 'lock'}" style="--c:${R.color}"><div class="pic">${imgOr(R.img, R.icon)}</div><div class="t"><b>${got ? E.title : '??? · ' + R.name}</b>
        <span>${got ? E.txt : `Termina una run habiendo elegido la ${R.name} tras la Sala 2.`}</span></div></div>`;
    }).join('');
  } else if (tab === 'evo') {
    body.innerHTML = `<div class="count">Evoluciones <b>${save.evos.length}/${EVOS.length}</b> · reúne sus 2 requisitos en una Grieta, Asalto o el Abismo</div>` + EVOS.map((E) => {
      const got = save.evos.includes(E.id);
      return `<div class="frag end evo ${got ? '' : 'lock'}" style="--c:${E.c}"><div class="pic">${imgOr(evoFile(E.id), E.icon)}</div><div class="t"><b>${got ? '★ ' + E.name : '??? · Carta Dúo Dorada'}</b>
        <span>${got ? E.desc() : ''}</span><i>Requisitos: ${E.req}</i></div></div>`;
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
