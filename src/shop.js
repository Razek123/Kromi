// MEJORAS (DOM + CSS caramelo), con 4 sub-pestañas arriba:
//  - ESTADÍSTICAS: las 5 mejoras del GDD §8 (se aplican en el acto a Kromi y se guardan).
//  - ALQUIMIA · EVO: todo el sistema en un solo lugar → fórmulas de las Reacciones, Árbol de Maestría
//    (Nv.1 → Nv.2 → ★Nv.3 por detonaciones, antes en el Códice), mejora permanente (Daño/Radio) con
//    Esencia y, debajo, las Evoluciones (Cartas Dúo Doradas) con sus 2 requisitos.
//  - PALETA (3/3): elige los 3 colores que llevas a la partida y mira qué Reacciones forman.
import { ic, svgIcon } from './ui/icons.js';
import { UPGRADES, UPGRADE_IDS, maxLevel, level, nextCost, buyUpgrade, capped, capOf, capHint, workshopWorld } from './upgrades.js';
import { ESSENCE_URL, REAC_IMG, DASH_IMG, ADV_ICON, imgOr } from './assets.js';
import { COLORS } from './config.js';
import { sfxFanfare, sfxDeny, sfxTap } from './audio.js';
import { haptic } from './fx.js';
import { save, PALETTE_ALL } from './storage.js';
import { ALCH_KINDS, ALCH_INFO, REAC_ICON, ALCH_MAX, PARRY_HINT, reactionUnlocked, parryUnlocked, alchLevel, alchCost, statText, buyAlchemy } from './alchemy.js';
import { PAL_INFO, PALETTE_SIZE, colorUnlocked, unlockedColors, equippedColor, toggleColor, activeReactions, applyPalette } from './palette.js';
import { maybeTutorial } from './unlocks.js';
import { EVOS, evoFile } from './evolutions.js';
import { masteryProgress, nextMasteryTxt, MASTERY_GOALS } from './alchemyMastery.js';

const O = COLORS.outline;
const ICON = {
  stomach: `<svg viewBox="-20 -22 40 44"><path d="M0-17C8-6 12 0 12 6A12 12 0 0 1-12 6C-12 0-8-6 0-17Z" fill="#fff" stroke="${O}" stroke-width="3.5" stroke-linejoin="round"/><path d="M-11 2H11" stroke="#FF4D6D" stroke-width="4"/><path d="M-11.6 8H11.6" stroke="#29C5F6" stroke-width="4"/><path d="M-9 14H9" stroke="#FFD23F" stroke-width="4"/><path d="M0-17C8-6 12 0 12 6A12 12 0 0 1-12 6C-12 0-8-6 0-17Z" fill="none" stroke="${O}" stroke-width="3.5" stroke-linejoin="round"/></svg>`,
  magnet: `<svg viewBox="-20 -20 40 40"><path d="M-12 10V-2A12 12 0 0 1 12-2V10H4V-2A4 4 0 0 0-4-2V10Z" fill="#FF4D6D" stroke="${O}" stroke-width="3.5" stroke-linejoin="round"/><path d="M-12 4H-4V10H-12ZM4 4H12V10H4Z" fill="#fff" stroke="${O}" stroke-width="3" stroke-linejoin="round"/><path d="M-16-12L-12-8M16-12L12-8M0-18V-14" stroke="#29C5F6" stroke-width="3" stroke-linecap="round"/></svg>`,
  rainbow: `<svg viewBox="-24 -22 48 36"><g fill="none" stroke-linecap="round"><path d="M-18 8A18 18 0 0 1 18 8" stroke="${O}" stroke-width="16"/><path d="M-18 8A18 18 0 0 1 18 8" stroke="#FF4D6D" stroke-width="4.5"/><path d="M-13.5 8A13.5 13.5 0 0 1 13.5 8" stroke="#FFD23F" stroke-width="4.5"/><path d="M-9 8A9 9 0 0 1 9 8" stroke="#29C5F6" stroke-width="4.5"/></g></svg>`,
  heart: `<svg viewBox="-20 -20 40 40"><path d="M0 15C-20 2-16-14-6-14C-2-14 0-10 0-8C0-10 2-14 6-14C16-14 20 2 0 15Z" fill="#FF7AA8" stroke="${O}" stroke-width="3.5" stroke-linejoin="round"/><path d="M-3 0H3M0-3V3" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/><ellipse cx="-8" cy="-7" rx="3.5" ry="2" fill="#fff" transform="rotate(-30 -8 -7)"/></svg>`,
  shield: imgOr(ADV_ICON.shield, svgIcon('shield')),
  speed: `<svg viewBox="-22 -20 44 40"><path d="M4-14C11-4 14 1 14 6A10 10 0 0 1-6 6C-6 1-3-4 4-14Z" fill="#57D9A3" stroke="${O}" stroke-width="3.5" stroke-linejoin="round"/><path d="M-19-4H-9M-21 3H-10M-18 10H-8" stroke="${O}" stroke-width="3.2" stroke-linecap="round"/><ellipse cx="1" cy="0" rx="2" ry="3.5" fill="#fff"/></svg>`,
};

let root = null, closeCb = null, getPlayer = null, sub = 'stats', inLobby = false;
const cards = {};
const dot = (c) => `<i class="cdot" style="background:${PAL_INFO[c]?.color || COLORS[c]}"></i>`;

export function initShop(playerRef) {
  getPlayer = () => playerRef;
  root = document.createElement('div');
  root.id = 'shop';
  root.className = 'hidden';
  root.innerHTML = `
    <div class="panel candy">
      <div class="head">
        <div class="ttl toon-text">MEJORAS</div>
        <div class="seg candy">
          <button type="button" data-s="stats">TALLER</button>
          <button type="button" data-s="alch">ALQUIMIA · EVO <span class="ec">(0/4)</span></button>
          <button type="button" data-s="pal">PALETA <span class="pc">(3/3)</span></button>
        </div>
        <div class="bal candy"><img src="${ESSENCE_URL}" alt=""><b>0</b></div>
        <button class="x candy" type="button" aria-label="Cerrar">✕</button>
      </div>
      <div class="list scroll view-stats">
        ${UPGRADE_IDS.map((id) => `
          <div class="up candy" data-id="${id}" style="--c:${UPGRADES[id].color}">
            <div class="ico">${ICON[id]}</div>
            <div class="info">
              <div class="nm">${UPGRADES[id].name}</div>
              <div class="fx"></div>
              <div class="lv"><span class="segs">${'<i></i>'.repeat(maxLevel(id))}</span><b></b></div>
            </div>
            <button class="buy candy" type="button"><img src="${ESSENCE_URL}" alt=""><b></b></button>
          </div>`).join('')}
      </div>
      <div class="list scroll view-alch hidden"></div>
      <div class="view-pal hidden"></div>
    </div>`;
  document.body.appendChild(root);
  root.querySelector('.x').onclick = () => { sfxTap(); closeShop(); };
  root.addEventListener('pointerdown', (e) => e.stopPropagation());
  for (const b of root.querySelectorAll('.seg button')) b.onclick = () => { sfxTap(); setSub(b.dataset.s); };
  for (const id of UPGRADE_IDS) {
    const c = root.querySelector(`[data-id="${id}"]`);
    cards[id] = { el: c, fx: c.querySelector('.fx'), segs: [...c.querySelectorAll('.segs i')], lv: c.querySelector('.lv b'), buy: c.querySelector('.buy'), cost: c.querySelector('.buy b') };
    cards[id].buy.onclick = () => tryBuy(id);
  }
  // Compras de Alquimia (delegado: la vista se vuelve a dibujar tras cada compra)
  root.querySelector('.view-alch').addEventListener('click', (e) => {
    const b = e.target.closest('.abuy');
    if (!b) return;
    const { k, s } = b.dataset;
    if (buyAlchemy(k, s, getPlayer())) {
      sfxFanfare(); haptic([15, 30, 15]);
      renderAlch(true);
      root.querySelector('.bal b').textContent = getPlayer().essence;
      const row = root.querySelector(`.arow[data-k="${k}"][data-s="${s}"]`);
      row?.querySelectorAll('.segs i.on')[alchLevel(k, s) - 1]?.animate([{ transform: 'scale(.2)' }, { transform: 'scale(1.5)' }, { transform: 'scale(1)' }], { duration: 420, easing: 'cubic-bezier(.3,1.9,.45,1)' });
    } else {
      sfxDeny();
      b.classList.remove('no'); void b.offsetWidth; b.classList.add('no');
    }
  });
  // Paleta: tocar un color lo equipa o lo quita
  root.querySelector('.view-pal').addEventListener('click', (e) => {
    const b = e.target.closest('.pcol');
    if (!b) return;
    if (!inLobby) { sfxDeny(); flashNote(); return; }
    const r = toggleColor(b.dataset.c);
    if (r === 'on' || r === 'off') { sfxTap(); haptic(10); renderPal(); }
    else { sfxDeny(); b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); flashNote(r); }
  });
}

function setSub(s) {
  const toEvo = s === 'evo';   // compatibilidad: «evo» ahora es la sección baja de ALQUIMIA · EVO
  if (toEvo) s = 'alch';
  sub = s;
  root.querySelectorAll('.seg button').forEach((b) => b.classList.toggle('on', b.dataset.s === s));
  for (const v of ['stats', 'alch', 'pal']) root.querySelector('.view-' + v).classList.toggle('hidden', v !== s);
  if (s === 'stats') render();
  else if (s === 'alch') { renderAlch(); maybeTutorial(); }
  else renderPal();
  const v = root.querySelector('.view-' + s);
  if (v) v.scrollTop = toEvo ? (v.querySelector('.evohead')?.offsetTop || 0) - 8 : 0;
}
function tryBuy(id) {
  const p = getPlayer(), c = cards[id];
  if (buyUpgrade(id, p)) {
    sfxFanfare();
    render();
    c.el.classList.remove('bought'); void c.el.offsetWidth; c.el.classList.add('bought');
    const seg = c.segs[level(id) - 1];
    seg?.animate([{ transform: 'scale(.2)' }, { transform: 'scale(1.5)' }, { transform: 'scale(1)' }], { duration: 420, easing: 'cubic-bezier(.3,1.9,.45,1)' });
    haptic([15, 30, 15]);
  } else {
    sfxDeny();
    c.buy.classList.remove('no'); void c.buy.offsetWidth; c.buy.classList.add('no');
  }
}

function render() {
  const p = getPlayer();
  root.querySelector('.bal b').textContent = p.essence;
  for (const id of UPGRADE_IDS) {
    const c = cards[id], l = level(id), cost = nextCost(id), U = UPGRADES[id], lock = !!U.locked?.();
    c.fx.textContent = lock ? U.lockTxt : capped(id) ? `Tope del Taller · Mundo ${workshopWorld()} (Nv. ${capOf(id)}). ${capHint()}` : cost === null ? `¡Al máximo! ${U.fx(l)}` : `→ ${U.fx(l + 1)}`;
    c.segs.forEach((s, i) => s.classList.toggle('on', i < l));
    c.lv.textContent = `NV ${l}/${maxLevel(id)}`;
    c.el.classList.toggle('max', cost === null && !lock);
    c.el.classList.toggle('lock', lock);
    c.buy.classList.toggle('poor', cost !== null && p.essence < cost);
    if (lock) c.cost.innerHTML = svgIcon('lock'); else c.cost.textContent = cost === null ? 'MÁX' : cost;
  }
}

// ---------- ALQUIMIA ----------
function renderAlch(keepScroll = false) {
  const v = root.querySelector('.view-alch'), y = v.scrollTop;
  const ess = getPlayer().essence;
  const parry = parryUnlocked();
  let h = MAST_NOTE() + `<div class="alc dash"><div class="pic">${imgOr(DASH_IMG, svgIcon('bolt'))}</div><div class="t"><b>Dash Cromático</b>
    <span>Libre desde el inicio · recarga 1,5 s. Rompe barriles y te hace invulnerable un instante.</span>
    <div class="sub ${parry ? '' : 'locked'}"><b>${parry ? '✓' : svgIcon('lock')} Parry «Tragar Tinta»</b>
    <span>${parry ? 'Dashea contra una bola de tinta: te la tragas y cargas el Arcoíris.' : PARRY_HINT}</span></div></div></div>`;
  for (const k of ALCH_KINDS) {
    const I = ALCH_INFO[k], on = reactionUnlocked(k);
    h += `<div class="alc ${on ? '' : 'lock'}"><div class="pic">${imgOr(REAC_IMG[k], ic(REAC_ICON[k]))}${on ? '' : `<em class="pad">${svgIcon('lock')}</em>`}</div><div class="t">
      <b>¡${I.name.toUpperCase()}! <span class="rec">${dot(I.recipe[0])}+${dot(I.recipe[1])}</span></b>
      <span>${on ? I.txt : svgIcon('lock') + ' ' + I.hint}</span>${on ? masteryTree(k) : ''}`;
    if (on) for (const st of ['dmg', 'r']) {
      const l = alchLevel(k, st), cost = alchCost(k, st);
      h += `<div class="arow" data-k="${k}" data-s="${st}"><div class="lv"><em>${statText(st, l)}</em>
        <span class="segs">${Array.from({ length: ALCH_MAX }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</span></div>
        <button class="abuy candy ${cost !== null && ess < cost ? 'poor' : ''}" type="button" data-k="${k}" data-s="${st}" ${cost === null ? 'disabled' : ''}>
        ${cost === null ? 'MÁX' : `<img src="${ESSENCE_URL}" alt=""><b>${cost}</b>`}</button></div>`;
    }
    h += `</div></div>`;
  }
  h += evoSection();
  v.innerHTML = h;
  paintSeg();
  if (keepScroll) v.scrollTop = y;
}

// ---------- PALETA (3/3) ----------
let noteT = 0;
function flashNote(r) {
  const n = root.querySelector('.view-pal .note');
  if (!n) return;
  n.textContent = !inLobby ? 'Cambia tu paleta en el Santuario, antes de jugar'
    : r === 'full' ? (unlockedColors().length <= PALETTE_SIZE ? 'Con 3 colores, los 3 van equipados · Violeta (Nodo 2-1) y Esmeralda (Nodo 2-2) se ganan en el Jardín de Cristal'
      : save.palette.length >= PALETTE_SIZE ? 'Paleta llena: quita un color para cambiarlo' : 'Necesitas 3 colores equipados')
    : r === 'locked' ? 'Ese color se gana en el Jardín de Cristal (Nodos 2-1 y 2-2)' : n.textContent;
  n.classList.remove('flash'); void n.offsetWidth; n.classList.add('flash');
  clearTimeout(noteT);
  noteT = setTimeout(() => renderPal(), 2200);
}
function renderPal() {
  const v = root.querySelector('.view-pal');
  const pal = save.palette, n = pal.length;
  const slots = Array.from({ length: PALETTE_SIZE }, (_, i) => pal[i]
    ? `<i class="slot" style="--c:${PAL_INFO[pal[i]].color}"></i>` : '<i class="slot empty">?</i>').join('');
  const cols = PALETTE_ALL.map((k) => {
    const P = PAL_INFO[k], un = colorUnlocked(k), eq = equippedColor(k);
    return `<button class="pcol candy ${eq ? 'eq' : ''} ${un ? '' : 'lk'}" type="button" data-c="${k}" style="--c:${P.color}">
      <span class="orbc">${un ? (eq ? '✓' : '') : svgIcon('lock')}</span><b>${P.name}</b><span class="d">${un ? P.txt : P.hint}</span></button>`;
  }).join('');
  const reacs = activeReactions();
  const rx = reacs.length ? reacs.map(({ kind, on }) => {
    const I = ALCH_INFO[kind];
    return `<div class="rx ${on ? '' : 'lock'}"><div class="pic">${imgOr(REAC_IMG[kind], ic(REAC_ICON[kind]))}</div>
      <div class="t"><b>¡${I.name.toUpperCase()}! <span class="rec">${dot(I.recipe[0])}+${dot(I.recipe[1])}</span></b><span>${on ? I.txt : svgIcon('lock') + ' ' + I.hint}</span></div></div>`;
  }).join('') : '<div class="none">Ninguna combinación con estos colores</div>';
  v.innerHTML = `
    <div class="pleft">
      <div class="slots"><span>EQUIPADOS</span>${slots}<b>${n}/${PALETTE_SIZE}</b></div>
      <div class="cols scroll">${cols}</div>
      <div class="note">${inLobby ? 'Toca un color para quitarlo o equiparlo' : 'Cambia tu paleta en el Santuario, antes de jugar'}</div>
    </div>
    <div class="pright"><div class="rh">REACCIONES ACTIVAS</div><div class="rlist scroll">${rx}</div></div>`;
  paintSeg();
}
function paintSeg() {
  root.querySelector('.seg .pc').textContent = `(${save.palette.length}/${PALETTE_SIZE})`;
  root.querySelector('.seg .ec').textContent = `(${save.evos.length}/${EVOS.length})`;
}

// Árbol de Maestría (Nv.1 → Nv.2 → ★Nv.3) con la barra de detonaciones y el siguiente premio
function masteryTree(k) {
  const P = masteryProgress(k);
  const tiers = [1, 2, 3].map((l) => `<span class="tier ${P.lvl >= l ? 'on' : ''}">${l === 3 ? '★' : ''}Nv.${l}</span>`).join('<i class="lnk"></i>');
  const pct = P.need ? Math.min(100, (P.have / P.need) * 100) : 100;
  const bar = P.need ? `<div class="mbar"><i style="width:${pct}%"></i><small>${P.have} / ${P.need} detonaciones</small></div>`
    : `<div class="mbar max"><i style="width:100%"></i><small>★ ${P.have} detonaciones</small></div>`;
  return `<div class="mast"><div class="tree">${tiers}</div>${bar}<em class="nx">${nextMasteryTxt(k)}</em></div>`;
}
// EVOLUCIONES (sección baja de ALQUIMIA · EVO): Cartas Dúo Doradas; bloqueadas muestran solo sus requisitos
function evoSection() {
  return `<div class="evohead"><b>✦ EVOLUCIONES ${save.evos.length}/${EVOS.length}</b><span>Máx. 3 por partida · reúne sus 2 requisitos en la misma run</span></div>` + EVOS.map((E) => {
    const got = save.evos.includes(E.id);
    return `<div class="evo ${got ? '' : 'lock'}" style="--c:${E.c}"><div class="pic">${imgOr(evoFile(E.id), ic(E.icon))}</div><div class="t"><b>${got ? '★ ' + E.name : '??? · Carta Dúo Dorada'}</b>
      ${got ? `<span>${E.desc()}</span>` : ''}<i>Requisitos: ${E.req}</i></div></div>`;
  }).join('');
}
const MAST_NOTE = () => `<div class="count">Maestría: <b>Nv. 2</b> a las ${MASTERY_GOALS[0]} detonaciones · <b>★Nv. 3</b> a las ${MASTERY_GOALS[1]}</div>`;

// o.sub: sub-pestaña inicial · o.lobby: desde el Santuario (la Paleta solo se cambia ahí)
export function openShop(onClose, o = {}) {
  closeCb = onClose || null;
  inLobby = !!o.lobby;
  if (o.sub) sub = o.sub;
  render();
  setSub(sub);
  paintSeg();
  root.classList.remove('hidden');
  document.body.classList.add('modal');   // el toast baja para no tapar la cabecera
  root.querySelector('.panel').animate([{ transform: 'scale(.6)', opacity: 0 }, { transform: 'scale(1.04)', opacity: 1 }, { transform: 'scale(1)' }],
    { duration: 380, easing: 'cubic-bezier(.3,1.6,.45,1)' });
}

export function closeShop() {
  if (root.classList.contains('hidden')) return;
  applyPalette();
  root.classList.add('hidden');
  document.body.classList.remove('modal');
  const cb = closeCb; closeCb = null;
  cb?.();
}

export const shopOpen = () => root && !root.classList.contains('hidden');
