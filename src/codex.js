// Códice: Fragmentos de Memoria (historia) + Bestiario (enemigos descubiertos con su sprite y derrotas)
// + (v3.2) Epílogos: los 3 finales coleccionables de las Rutas de portal (1/3, 2/3, 3/3)
// + (v3.5) Evoluciones de carta descubiertas (0/4 → 4/4).
// La Alquimia vive ahora en MEJORAS › ALQUIMIA.
import { FRAGMENTS, FRAGMENT_TOTAL } from './lore.js';
import { save } from './storage.js';
import { spriteThumb, imgOr } from './assets.js';
import { sfxTap } from './audio.js';
import { ROUTES, ROUTE_IDS, ENDINGS } from './data/routes.js';
import { FORT_REWARDS } from './data/fortress.js';
import { ALCH_KINDS, ALCH_INFO, REAC_ICON, reactionUnlocked } from './alchemy.js';
import { masteryProgress, nextMasteryTxt, MASTERY_GOALS } from './alchemyMastery.js';
import { PIGMENTS } from './config.js';
import { BEAST_GOALS, goalReward, killsOf, goalDone } from './bestiary.js';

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
  { id: 'centinela', name: 'Centinela de Cuarzo Negro', sprite: 'escudero_bisel', txt: 'Mini-jefe de la Fortaleza. Escudo gigante, embestidas y ondas sísmicas de cuarzo.', boss: true },
  { id: 'lord_monocromo', name: 'Lord Monocromo', sprite: 'lord_monocromo', txt: 'Señor de la Fortaleza. Martillo Bisel, Lanzas del Vacío, Robo de Paleta y el temible Colapso de Color.', boss: true },
];
export const beastName = (id) => BEASTS.find((b) => b.id === id)?.name || id;
let beastFilter = 'all';   // 'all' | 'done' (solo con Logro cumplido)

// v1.0 — Final Verdadero (Fortaleza de Obsidiana)
function trueEnding() {
  const got = save.trueEnding, E = FORT_REWARDS.ending;
  const title = save.titles.includes('arquitecto') ? `<i>Título: ${FORT_REWARDS.title}</i>` : '';
  return `<div class="frag end ${got ? '' : 'lock'}" style="--c:#FFB82E"><div class="pic">🌈</div><div class="t"><b>${got ? '★ FINAL VERDADERO · ' + E.title : '??? · Final Verdadero'}</b>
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
}

// Imagen del enemigo: el sprite ya reducido (canvas) → data URL una sola vez
const thumb = spriteThumb;

function render() {
  root.querySelectorAll('.seg button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
  root.querySelector('.seg [data-t="end"]').textContent = `Epílogos ${save.endings.length}/${ROUTE_IDS.length}`;
  const body = root.querySelector('.body');
  if (tab === 'frag') {
    const ids = Object.keys(FRAGMENTS);
    body.innerHTML = `<div class="count">Recuperados <b>${save.fragments.length}/${FRAGMENT_TOTAL}</b></div>` + ids.map((id, i) => {
      const got = save.fragments.includes(id);
      return `<div class="frag ${got ? '' : 'lock'}"><div class="n">${i + 1}</div><div class="t"><b>${got ? FRAG_TITLES[id] || 'Fragmento' : '???'}</b>
        <span>${got ? FRAGMENTS[id] : 'Explora la Pradera Prisma: tótems brillantes y Grietas guardan recuerdos.'}</span></div></div>`;
    }).join('');
  } else if (tab === 'alch') {
    body.innerHTML = `<div class="count">Maestría de Alquimia · <b>Nv. 2</b> a las ${MASTERY_GOALS[0]} detonaciones · <b>Nv. 3</b> a las ${MASTERY_GOALS[1]}</div>` + ALCH_KINDS.map((k) => {
      const I = ALCH_INFO[k], open = reactionUnlocked(k), P = masteryProgress(k);
      const dots = I.recipe.map((c) => `<span class="dot" style="--c:${PIGMENTS[c].color}"></span>`).join('<em>+</em>');
      const tiers = [1, 2, 3].map((l) => `<span class="tier ${P.lvl >= l ? 'on' : ''}">${l === 3 ? '★' : ''}Nv.${l}</span>`).join('<i class="lnk"></i>');
      const pct = P.need ? Math.min(100, (P.have / P.need) * 100) : 100;
      const bar = P.need ? `<div class="mbar"><i style="width:${pct}%"></i><small>${P.have} / ${P.need}</small></div>` : `<div class="mbar max"><i style="width:100%"></i><small>★ ${P.have} detonaciones</small></div>`;
      return `<div class="alch ${open ? '' : 'lock'}"><div class="rec"><span class="ic">${REAC_ICON[k]}</span>${dots}</div>
        <div class="t"><b>${open ? I.name : '??? · ' + I.name}</b><div class="tree">${tiers}</div>${open ? bar : ''}
        <span>${open ? nextMasteryTxt(k) : I.hint}</span></div></div>`;
    }).join('');
  } else if (tab === 'end') {
    body.innerHTML = `<div class="count">Epílogos <b>${save.endings.length}/${ROUTE_IDS.length}</b> · completa una Grieta o un Asalto eligiendo una Ruta tras la Sala 2</div>` + ROUTE_IDS.map((id) => {
      const got = save.endings.includes(id), R = ROUTES[id], E = ENDINGS[id];
      return `<div class="frag end ${got ? '' : 'lock'}" style="--c:${R.color}"><div class="pic">${imgOr(R.img, R.icon)}</div><div class="t"><b>${got ? E.title : '??? · ' + R.name}</b>
        <span>${got ? E.txt : `Termina una run habiendo elegido la ${R.name} tras la Sala 2.`}</span></div></div>`;
    }).join('') + trueEnding();
  } else {
    const done = BEASTS.filter((B) => goalDone(B.id)).length;
    const list = beastFilter === 'done' ? BEASTS.filter((B) => goalDone(B.id)) : BEASTS;
    body.innerHTML = `<div class="bfilter"><button type="button" data-f="all" class="${beastFilter === 'all' ? 'on' : ''}">Todos</button><button type="button" data-f="done" class="${beastFilter === 'done' ? 'on' : ''}">Con Logros ${done}/${BEASTS.length}</button></div>` + (list.map((B) => {
      const n = Math.max(killsOf(B.id), save.kills[B.id] || 0), seen = n > 0, src = thumb(B.sprite), G = BEAST_GOALS[B.id];
      const pic = src ? `<img src="${src}" alt="">` : `<span class="blob"></span>`;
      const ok = goalDone(B.id), verb = B.boss ? 'Vence' : 'Derrota';
      const goal = G ? `<div class="goal ${ok ? 'ok' : ''}"><em>${ok ? '🏆' : '🎯'} ${verb} ${G.n} ${G.n === 1 ? 'vez' : B.boss ? 'veces' : ''} → ${goalReward(G)}</em>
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
