// Códice: Fragmentos de Memoria (historia) + Bestiario (enemigos descubiertos con su sprite y derrotas)
// + (v3.2) Epílogos: los 3 finales coleccionables de las Rutas de portal (1/3, 2/3, 3/3)
// El Códice es solo enciclopedia (Fragmentos · Bestiario · Epílogos). La Alquimia (fórmulas, Árbol de
// Maestría por detonaciones y mejoras con Esencia) y las Evoluciones viven juntas en MEJORAS › ALQUIMIA.
import { ic, svgIcon } from './ui/icons.js';
import { FRAGMENTS, FRAGMENT_TOTAL } from './lore.js';
import { save } from './storage.js';
import { spriteThumb, imgOr, spriteUrl, EPILOGUE_TRUE, LIENZO_PORTRAIT } from './assets.js';
import { sfxTap } from './audio.js';
import { ROUTES, ROUTE_IDS, ENDINGS } from './data/routes.js';
import { FORT_REWARDS } from './data/fortress.js';
import { BEAST_GOALS, goalReward, killsOf, goalDone } from './bestiary.js';
import { ESPECTRO_PORTRAIT } from './assets.js';
import { achievementsHtml, achievementsClick } from './ui/achievementsUI.js';
import { achCount, achClaimable, ACH_TOTAL } from './achievements.js';
import { player } from './player.js';
import { sfxFanfare } from './audio.js';

const BEASTS = [
  { id: 'gotero', name: 'Gotero', sprite: 'gotero', txt: 'Gota veloz que persigue sin descanso. Rápido pero frágil.' },
  { id: 'manchador', name: 'Manchador', sprite: 'manchador', txt: 'Guarda distancia, se infla y escupe tinta. ¡Esquiva su aviso!' },
  { id: 'bruto', name: 'Bruto de Tinta', sprite: 'bruto', txt: 'Lento y pesado. Mucha vida: el Rayo Arcoíris lo derrite.' },
  { id: 'tintero', name: 'El Tintero Mayor', sprite: 'tintero', txt: 'Jefe de la Gran Mancha. Golpea el suelo, embiste e invoca Goteros.', boss: true },
  { id: 'prismato', name: 'Prismato', sprite: 'prismato', txt: 'Mundo 2. Tinta cristalizada: guarda distancia y dispara ráfagas de 2 esquirlas.' },
  { id: 'reina', name: 'La Reina de Cristal', sprite: 'reina', txt: 'Jefa del Jardín. Rayo Prisma con carril de aviso y, furiosa, una Nova de esquirlas.', boss: true },
  // v1.0 — Mundo 3: Fortaleza de Obsidiana
  { id: 'escudero_bisel', name: 'Escudero Bisel', sprite: 'escudero_bisel', txt: 'Mundo 3. Su escudo frontal bloquea tus disparos. Atácalo por la espalda o rómpelo con una Reacción.' },
  { id: 'tejedor_cromatico', name: 'Tejedor Cromático', sprite: 'tejedor_cromatico', txt: 'Mundo 3. Teje orbes doradas (¡trágatelas con el Dash!) y protege a sus vecinos del color de su núcleo.' },
  { id: 'cazador_relampago', name: 'Cazador Relámpago', sprite: 'cazador_relampago', txt: 'Mundo 3. Marca una X ámbar, aparece encima y dispara un abanico de 3 agujas.' },
  // v1.0 FASE 2 — Mini-jefe del Abismo (oleadas 3, 8, 13, 18…) y de las salas Élite desde el Mundo 2
  { id: 'espectro_espejismo', name: 'Espectro Espejismo', img: ESPECTRO_PORTRAIT, txt: 'Mini-jefe. Se desvanece y reaparece tras una grieta de espejo para cortar en X, crea clones falsos (el real brilla esmeralda) y estalla en esquirlas.', boss: true },
  { id: 'centinela', name: 'Centinela de Cuarzo Negro', sprite: 'escudero_bisel', txt: 'Mini-jefe de la Fortaleza. Escudo gigante, embestidas y ondas sísmicas de cuarzo.', boss: true },
  { id: 'lord_monocromo', name: 'Lord Monocromo', sprite: 'lord_monocromo', txt: 'Señor de la Fortaleza. Martillo Bisel, Lanzas del Vacío, Robo de Paleta y el temible Colapso de Color.', boss: true },
  // v1.0 — Jefe Secreto (Asalto de Jefes y Abismo cada 20 oleadas)
  { id: 'lienzo_cero', name: 'Lienzo Cero', img: LIENZO_PORTRAIT, txt: 'Jefe secreto. Absorbe tu color más usado, barre con un rayo prismático, te enjaula con escudos y borra el suelo. Pinta para sobrevivir.', boss: true },
];
export const beastName = (id) => BEASTS.find((b) => b.id === id)?.name || id;
let beastFilter = 'all';   // 'all' | 'done' (solo con Logro cumplido)

// v1.0 — Final Verdadero (Fortaleza de Obsidiana). El contador suma los 3 Epílogos de Ruta + el Final Verdadero
// v1.0 — + el Final Secreto «El Lienzo en Blanco» (primera victoria contra Lienzo Cero)
export const ENDING_TOTAL = ROUTE_IDS.length + 2;
export const endingCount = () => save.endings.filter((k) => ROUTE_IDS.includes(k)).length + (save.trueEnding ? 1 : 0) + (save.endings.includes('lienzo') ? 1 : 0);
function secretEnding() {
  const got = save.endings.includes('lienzo');
  return `<div class="frag end te ${got ? '' : 'lock'}" style="--c:#E9E4FF"><div class="pic">${imgOr(LIENZO_PORTRAIT, svgIcon('rainbow'))}${got ? '' : `<i class="lk">${svgIcon('lock')}</i>`}</div><div class="t"><b>${got ? '★ FINAL SECRETO · El Lienzo en Blanco' : '??? · Final Secreto'}</b>
    <span>${got ? 'Cuando el último color volvió a Cromalia, quedó un lienzo en blanco esperando. Kromi lo miró… y pintó la primera línea.' : 'Vence al jefe secreto en el Asalto de Jefes o en lo profundo del Abismo.'}</span></div></div>`;
}
function trueEnding() {
  const got = save.trueEnding, E = FORT_REWARDS.ending;
  const title = save.titles.includes('arquitecto') ? `<i>Título: ${FORT_REWARDS.title}</i>` : '';
  // Ícono ilustrado del Renacer de Cromalia: silueta con candado mientras está bloqueado, a todo color al conseguirlo
  return `<div class="frag end te ${got ? '' : 'lock'}" style="--c:#FFB82E"><div class="pic">${imgOr(EPILOGUE_TRUE, svgIcon('rainbow'))}${got ? '' : `<i class="lk">${svgIcon('lock')}</i>`}</div><div class="t"><b>${got ? '★ FINAL VERDADERO · ' + E.title : '??? · Final Verdadero'}</b>
    <span>${got ? E.txt : 'Vence a Lord Monocromo en la Fortaleza de Obsidiana.'}</span>${title}</div></div>`;
}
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
          <button type="button" data-t="ach">Logros</button>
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
  // Pestaña LOGROS: filtros y reclamos (delegado)
  root.querySelector('.body').addEventListener('click', (e) => {
    if (tab !== 'ach') return;
    const top = root.querySelector('.body').scrollTop;
    if (achievementsClick(e, player, () => sfxFanfare(true))) { sfxTap(); render(); root.querySelector('.body').scrollTop = top; }
  });
}

// Imagen del enemigo: el sprite ya reducido (canvas) → data URL una sola vez
const thumb = spriteThumb;

function render() {
  root.querySelectorAll('.seg button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
  root.querySelector('.seg [data-t="end"]').textContent = `Epílogos ${endingCount()}/${ENDING_TOTAL}`;
  const ab = root.querySelector('.seg [data-t="ach"]');
  ab.textContent = `Logros ${achCount()}/${ACH_TOTAL}`;
  ab.classList.toggle('notify', achClaimable() > 0);
  const body = root.querySelector('.body');
  if (tab === 'ach') { body.innerHTML = achievementsHtml(); return; }
  if (tab === 'frag') {
    const ids = Object.keys(FRAGMENTS);
    body.innerHTML = `<div class="count">Recuperados <b>${save.fragments.length}/${FRAGMENT_TOTAL}</b></div>` + ids.map((id, i) => {
      const got = save.fragments.includes(id);
      return `<div class="frag ${got ? '' : 'lock'}"><div class="n">${i + 1}</div><div class="t"><b>${got ? FRAG_TITLES[id] || 'Fragmento' : '???'}</b>
        <span>${got ? FRAGMENTS[id] : 'Explora la Pradera Prisma: tótems brillantes y Grietas guardan recuerdos.'}</span></div></div>`;
    }).join('');
  } else if (tab === 'end') {
    body.innerHTML = `<div class="count">Epílogos <b>${endingCount()}/${ENDING_TOTAL}</b> · completa una Grieta o un Asalto eligiendo una Ruta tras la Sala 2</div>` + ROUTE_IDS.map((id) => {
      const got = save.endings.includes(id), R = ROUTES[id], E = ENDINGS[id];
      return `<div class="frag end ${got ? '' : 'lock'}" style="--c:${R.color}"><div class="pic">${imgOr(R.img, ic(R.icon))}</div><div class="t"><b>${got ? E.title : '??? · ' + R.name}</b>
        <span>${got ? E.txt : `Termina una run habiendo elegido la ${R.name} tras la Sala 2.`}</span></div></div>`;
    }).join('') + trueEnding() + secretEnding();
  } else {
    const done = BEASTS.filter((B) => goalDone(B.id)).length;
    const list = beastFilter === 'done' ? BEASTS.filter((B) => goalDone(B.id)) : BEASTS;
    body.innerHTML = `<div class="bfilter"><button type="button" data-f="all" class="${beastFilter === 'all' ? 'on' : ''}">Todos</button><button type="button" data-f="done" class="${beastFilter === 'done' ? 'on' : ''}">Con Logros ${done}/${BEASTS.length}</button></div>` + (list.map((B) => {
      const n = Math.max(killsOf(B.id), save.kills[B.id] || 0, B.id === 'lienzo_cero' && save.lienzo ? 1 : 0), seen = n > 0, src = B.img ? spriteUrl(B.img) : thumb(B.sprite), G = BEAST_GOALS[B.id];
      const pic = src ? `<img src="${src}" alt="">` : `<span class="blob"></span>`;
      const ok = goalDone(B.id), verb = B.boss ? 'Vence' : 'Derrota';
      const goal = G ? `<div class="goal ${ok ? 'ok' : ''}"><em>${svgIcon(ok ? 'trophy' : 'target')} ${verb} ${G.n} ${G.n === 1 ? 'vez' : B.boss ? 'veces' : ''} → ${goalReward(G)}</em>
        <div class="mbar"><i style="width:${Math.min(100, (n / G.n) * 100)}%"></i><small>${ok ? '✓ LOGRADO' : `${Math.min(n, G.n)} / ${G.n}`}</small></div></div>` : '';
      return `<div class="beast ${seen ? '' : 'lock'} ${B.boss ? 'boss' : ''}"><div class="pic">${pic}</div>
        <div class="t"><b>${seen ? B.name : '???'}</b><span>${seen ? B.txt : 'Aún no lo has derrotado.'}</span>
        ${seen ? `<i>Derrotados: ${n}</i>` : ''}${goal}</div></div>`;
    }).join('') || '<div class="count">Aún no cumples ningún Logro del Bestiario. ¡A combatir!</div>');
    for (const b of body.querySelectorAll('.bfilter button')) b.onclick = () => { sfxTap(); beastFilter = b.dataset.f; render(); };
  }
  body.scrollTop = 0;
}

export function openCodex(onClose, startTab) {
  if (!root) build();
  closeCb = onClose || null;
  if (startTab && startTab !== 'alch') tab = startTab;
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
