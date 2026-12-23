// v1.0 Campaña Parte 2 — Mapa Vivo de Cromalia (AVENTURA).
// Panorámica a pantalla completa (cover real, sin franjas; paneo con el dedo solo si los 9 nodos no caben) con las
// 9 etapas sobre sus plataformas, el camino entre nodos (dorado = conquistado · punteado oscuro con candado =
// bloqueado), Kromi con su Aspecto y su Estela de pie en el nodo elegido (camina dando saltitos hasta el que
// toques) y la tarjeta de etapa como modal bajo demanda: cerrada al entrar (los 9 nodos libres), se abre centrada
// sobre un fondo tenue al tocar un nodo y se cierra con ✕ o tocando solo el fondo.
// Toques: nodos, ✕ y ¡EXPLORAR! escuchan 'click' — en pantallas táctiles tap.js atrapa el pointerdown de los
// <button> en captura y dispara click() al instante, así que un listener de pointerdown en un botón nunca llega.
// Kromi se dibuja en un canvas fijo del tamaño de la pantalla (no del mapa entero): poca memoria y 60 FPS.
import { STAGES, STAGE_IDS, NODE_POS, PATH_BEND, PATH_VIA, LANDMARKS, MAP_ASPECT, WORLDS, stageById, stageIndex } from './data/stages.js';
import { WORLD_MAP_URL, ADV_ICON, imgOr, hasFluid, PROP_IMG } from './assets.js';
import { rushButtonHtml, rushUnlocked, rushBestTxt } from './bossRush.js';
import { openLeaderboard } from './leaderboard.js';
import { drawKromi, makeKromiState } from './render/kromi.js';
import { animate } from './animator.js';
import { makeTrail, updateTrail, drawTrail, clearTrail } from './trails.js';
import { floorShadow } from './render/toon.js';
import { save, writeSave } from './storage.js';
import { MASTERY_LV, stars, maxLevel, selLevel, setLevel, nightmareOpen } from './mastery.js';
import { sfxTap, sfxDeny, sfxJoy, sfxFanfare } from './audio.js';
import { showToast } from './hud.js';
import { haptic } from './fx.js';
import { unlockGuide } from './unlockGuide.js';
import { RAINBOW } from './config.js';
import { equipped as buddyEquipped } from './companions.js';
import { openBuddyPicker, closeBuddyPicker, slotHTML } from './ui/buddyPicker.js';
import { VORTEX, PORTAL_BACK, LOCK } from './ui/matIcons.js';
import { svgIcon } from './ui/icons.js';
import { reactionsAtLeast } from './alchemyMastery.js';
import { parryUnlocked } from './alchemy.js';
import { TAU, clamp } from './utils/math.js';

// ---------- Progreso ----------
export const stageCleared = (id) => save.stages.includes(id);
export function stageOpen(id) {
  const i = stageIndex(id);
  return i === 0 || save.mapAll || stageCleared(id) || stageCleared(STAGE_IDS[i - 1]);
}
const lockWhy = (id) => { const p = STAGES[stageIndex(id) - 1]; return p ? `Completa ${p.id} · ${p.name}` : ''; };

// ---------- Camino (curvas cuadráticas entre nodos consecutivos, en % del mapa) ----------
const SEG_N = 18;
const segs = [];   // segs[k]: puntos de STAGES[k] → STAGES[k+1]
for (let k = 0; k < STAGES.length - 1; k++) {
  const [ax, ay] = NODE_POS[STAGES[k].id], [bx, by] = NODE_POS[STAGES[k + 1].id], [ox, oy] = PATH_BEND[STAGES[k + 1].id] || [0, 0];
  const via = PATH_VIA[STAGES[k + 1].id];
  if (via) { segs.push(viaSeg([[ax, ay], ...via, [bx, by]])); continue; }
  const cx = (ax + bx) / 2 + ox, cy = (ay + by) / 2 + oy, pts = [];
  for (let i = 0; i <= SEG_N; i++) {
    const t = i / SEG_N, u = 1 - t;
    pts.push([u * u * ax + 2 * u * t * cx + t * t * bx, u * u * ay + 2 * u * t * cy + t * t * by]);
  }
  segs.push({ pts, d: `M${ax} ${ay}Q${cx} ${cy} ${bx} ${by}`, mid: pts[SEG_N >> 1] });
}

// Tramo largo por puntos de paso: Catmull-Rom muestreado (la línea SVG es la polilínea de esas muestras)
function viaSeg(P) {
  const pts = [];
  for (let s = 0; s < P.length - 1; s++) {
    const p0 = P[Math.max(0, s - 1)], p1 = P[s], p2 = P[s + 1], p3 = P[Math.min(P.length - 1, s + 2)];
    for (let i = s ? 1 : 0; i <= 8; i++) {
      const t = i / 8, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
      pts.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  const d = 'M' + pts.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join('L');
  return { pts, d, mid: pts[pts.length >> 1] };
}

// ---------- Estado ----------
const M = {
  open: false, sel: '1-1', hooks: {}, raf: 0, last: 0, t: 0,
  kromi: makeKromiState({ r: 30, lookY: 0.25, facing: 1 }),
  kx: 0, ky: 0, lift: 0,                    // posición de Kromi en % del mapa
  walk: null,                      // { pts: [[x%, y%]], i, f, to } camino en curso
  z: 0, vz: 0, hopT: 0, follow: false, trail: makeTrail(), sparks: [],
};
for (let i = 0; i < 18; i++) M.sparks.push({ on: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, c: '#fff' });
const ANIM_IN = { beam: false, moving: false, slide: false, speedK: 1, fluid: false };
let root = null, el = {};

function build() {
  root = document.createElement('div');
  root.id = 'worldmap';
  root.className = 'hidden';
  const nodes = STAGES.map((S) => {
    const [x, y] = NODE_POS[S.id], boss = S.plan[S.plan.length - 1] === 'boss';
    return `<button class="wm-node${boss ? ' boss' : ''}" type="button" data-id="${S.id}" style="left:${x}%;top:${y}%;--wc:${WORLDS[S.world].color}">
      ${imgOr(boss ? ADV_ICON.boss : ADV_ICON.stage, boss ? svgIcon('crown') : '◆', 'nimg')}
      <b class="nid">${S.id}</b><i class="nst"></i></button>`;
  }).join('');
  const paths = segs.map((g, k) => `<path class="seg" data-k="${k}" d="${g.d}"/>`).join('');
  const locks = segs.map((g, k) => `<span class="wm-lock" data-k="${k}" style="left:${g.mid[0]}%;top:${g.mid[1]}%">${LOCK}</span>`).join('');
  const marks = LANDMARKS.map((L) => `<span class="wm-mark" style="left:${L.x}%;top:${L.y}%;--wc:${L.c}">${L.name}</span>`).join('');
  const labels = marks + Object.entries(WORLDS).map(([n, W]) => `<span class="wm-world" data-x="${W.labelX}" style="left:${W.labelX}%;--wc:${W.color}"><small>MUNDO ${n}</small>${W.name}</span>`).join('');
  root.innerHTML = `
    <div class="wm-scroll"><img class="wm-bg" src="${WORLD_MAP_URL}" alt="" draggable="false"><div class="wm-map">
      <img class="wm-img" src="${WORLD_MAP_URL}" alt="" draggable="false">
      <svg class="wm-path" viewBox="0 0 100 100" preserveAspectRatio="none">
        <g class="base">${paths}</g><g class="flow">${paths}</g>
      </svg>
      ${labels}${locks}${nodes}
    </div></div>
    <canvas class="wm-kromi"></canvas>
    <div class="wm-top">
      <button class="wm-btn home" type="button"><span class="wb-pic">${imgOr(PROP_IMG.waystone, PORTAL_BACK)}</span><b>SANTUARIO</b></button>
      <b class="wm-title toon-text">MAPA DE CROMALIA</b>
      <span class="wm-right">${rushButtonHtml('wm-btn')}<button class="wm-btn lbk" type="button" aria-label="Ranking semanal del Abismo">${imgOr(PROP_IMG.trophy, svgIcon('trophy'))}</button>
      <button class="wm-btn abyss" type="button"><span class="wb-vx wb-pic">${imgOr(PROP_IMG.portal, VORTEX)}</span><span class="wb-t"><b>ABISMO INFINITO</b><small class="wb-rec"></small></span></button></span>
    </div>
    <div class="wm-modal hidden"><div class="wm-card" role="dialog" aria-modal="true">
      <button class="wc-x" type="button" aria-label="Cerrar">${svgIcon('close')}</button>
      <div class="wc-main">
        <span class="wc-ic"></span>
        <div class="wc-txt"><small class="wc-w"></small><b class="wc-n"></b><span class="wc-i"></span></div>
      </div>
      <div class="wc-mast mast">${[1, 2, 3, 4].map((l) => `<button class="mst" type="button" data-l="${l}">${MASTERY_LV[l].stars}</button>`).join('')}<span class="wc-st"></span></div>
      <span class="wc-mods"></span>
      <div class="wc-prep"><button class="companion-slot-btn" type="button" aria-label="Elegir compañero"></button><span class="wc-pills"></span></div>
      <button class="wc-go btn-big candy" type="button"><span>¡EXPLORAR!</span></button>
    </div></div>`;
  document.body.appendChild(root);
  root.addEventListener('pointerdown', (e) => e.stopPropagation());
  el.scroll = root.querySelector('.wm-scroll');
  el.map = root.querySelector('.wm-map');
  el.cv = root.querySelector('.wm-kromi');
  el.ctx = el.cv.getContext('2d');
  el.modal = root.querySelector('.wm-modal');
  el.card = root.querySelector('.wm-card');
  el.nodes = {};
  for (const b of root.querySelectorAll('.wm-node')) {
    el.nodes[b.dataset.id] = b;
    b.addEventListener('click', () => tapNode(b.dataset.id));
  }
  // Paneo horizontal con el dedo (solo en pantallas donde el cover no deja ver los 9 nodos a la vez)
  el.scroll.addEventListener('pointerdown', (e) => {
    if (!pan.on || e.target.closest('.wm-node')) return;
    pan.drag = { id: e.pointerId, x: e.clientX, m: mapX };
    try { el.scroll.setPointerCapture(e.pointerId); } catch { /* sin captura */ }
  });
  el.scroll.addEventListener('pointermove', (e) => {
    const d = pan.drag;
    if (!d || d.id !== e.pointerId) return;
    mapX = clamp(d.m + e.clientX - d.x, pan.min, pan.max); pan.t = mapX;
    el.map.style.left = mapX + 'px';
  });
  const endPan = (e) => { if (pan.drag?.id === e.pointerId) pan.drag = null; };
  el.scroll.addEventListener('pointerup', endPan);
  el.scroll.addEventListener('pointercancel', endPan);
  el.segs = [...root.querySelectorAll('.wm-path .base .seg')];
  el.flows = [...root.querySelectorAll('.wm-path .flow .seg')];
  el.locks = [...root.querySelectorAll('.wm-lock')];
  // ✕ o tocar SOLO el fondo cierra el modal (nunca un toque dentro de la tarjeta ni en ¡EXPLORAR!)
  el.card.querySelector('.wc-x').addEventListener('click', () => { sfxTap(); showCard(false); });
  el.modal.addEventListener('click', (e) => { if (e.target === el.modal) { sfxTap(); showCard(false); } });
  root.querySelector('.home').onclick = () => { sfxTap(); closeWorldMap(); M.hooks.onClose?.(); };
  root.querySelector('.abyss').onclick = () => {
    if (!save.boss) { sfxDeny(); showToast('@lock ABISMO INFINITO', 'Vence a El Tintero Mayor (etapa 1-3) para abrirlo.', 2.6); return; }
    sfxTap(); M.hooks.onAbyss?.(center());
  };
  root.querySelector('.rush-btn').onclick = () => {
    if (!rushUnlocked()) { sfxDeny(); showToast('@lock ASALTO DE JEFES', 'Vence a Lord Monocromo (etapa 3-3) para abrirlo.', 2.6); return; }
    sfxTap(); M.hooks.onRush?.(center());
  };
  root.querySelector('.lbk').onclick = () => { sfxTap(); openLeaderboard(); };
  for (const b of el.card.querySelectorAll('.mst')) b.onclick = () => {
    const S = stageById(M.sel), w = WORLDS[S.world].mastery, l = +b.dataset.l;
    if (!setLevel(w, l)) { sfxDeny(); showToast('@lock MAESTRÍA ' + MASTERY_LV[l].stars, `Vence al Jefe de ${WORLDS[S.world].name} con ${MASTERY_LV[l - 1].stars} para abrir este nivel.`, 2.6); return; }
    sfxTap(); paintCard();
  };
  el.card.querySelector('.wc-go').onclick = explore;
  // Ranura del Compañero Activo → selector visual (equipar, ver efectos y dónde rescatar a los que faltan)
  el.card.querySelector('.companion-slot-btn').onclick = () => {
    sfxTap(); haptic(8);
    openBuddyPicker({ onChange: () => { if (M.open) paintPrep(M.sel); } });
  };
  addEventListener('resize', () => { if (M.open) layout(); });
}

const center = () => ({ x: innerWidth / 2, y: innerHeight / 2 });
let mapW = 0, mapH = 0, mapX = 0, mapY = 0, dpr = 1;
// Encuadre «cover» real: la ilustración llena el 100 % de la pantalla (cero franjas). El recorte lateral solo come
// el marco decorativo: la franja de los 9 nodos + títulos (NODE_BAND) se centra. Si no cabe (pantallas < 1,9:1,
// 16:9 o tablets) se habilita el paneo horizontal con el dedo, con tope en los bordes del mapa y auto-centrado
// suave en el mundo del nodo actual.
const xs = Object.values(NODE_POS).map(([x]) => x);
const NODE_BAND = [Math.min(...xs), Math.max(...xs)];   // % del ancho del mapa (15,7 – 88,8)
const pan = { on: false, min: 0, max: 0, t: 0, drag: null };
function bandPx() {   // franja de nodos en px del mapa, con medio nodo + aire a cada lado
  const u = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--u')) || 1, pad = u * 50 * 0.5 + 10;
  return [NODE_BAND[0] / 100 * mapW - pad, NODE_BAND[1] / 100 * mapW + pad];
}
const worldCenterPx = (world) => { const P = STAGES.filter((S) => S.world === world).map((S) => NODE_POS[S.id][0]); return (Math.min(...P) + Math.max(...P)) / 200 * mapW; };
function panTo(px0, snap = false) {
  if (!pan.on) return;
  pan.t = clamp(px0, pan.min, pan.max);
  if (snap) { mapX = pan.t; el.map.style.left = mapX + 'px'; }
}
const centerOnWorld = (id, snap) => panTo(root.clientWidth / 2 - worldCenterPx(stageById(id).world), snap);
function layout() {
  const W = root.clientWidth, H = root.clientHeight;
  mapW = Math.ceil(Math.max(W, H * MAP_ASPECT));
  mapH = Math.ceil(mapW / MAP_ASPECT);
  mapY = Math.round((H - mapH) / 2);   // ≤ 0: si sobra alto, se recorta parejo arriba y abajo
  const [b0, b1] = bandPx();
  pan.min = W - mapW; pan.max = 0;
  pan.on = b1 - b0 > W;
  if (pan.on) { pan.t = clamp(pan.t, pan.min, pan.max); mapX = pan.t; centerOnWorld(M.sel, true); }
  else mapX = Math.round(clamp(W / 2 - (b0 + b1) / 2, pan.min, pan.max));
  root.classList.toggle('wm-pan', pan.on);
  Object.assign(el.map.style, { width: mapW + 'px', height: mapH + 'px', left: mapX + 'px', top: mapY + 'px' });
  dpr = Math.min(2, devicePixelRatio || 1);
  el.cv.width = Math.round(innerWidth * dpr); el.cv.height = Math.round(innerHeight * dpr);
  M.kromi.r = mapH * 0.05;
  M.lift = lift();
  fitWorldLabels();
}
// Títulos de mundo: nunca pegados ni cortados en los bordes del mapa (celulares 19.5:9 / 20:9)
function fitWorldLabels() {
  const cs = getComputedStyle(document.documentElement);
  const u = parseFloat(cs.getPropertyValue('--u')) || 1, sar = parseFloat(cs.getPropertyValue('--sar')) || 0, sal = parseFloat(cs.getPropertyValue('--sal')) || 0;
  const topBar = root.querySelector('.wm-top').getBoundingClientRect().bottom;
  for (const w of root.querySelectorAll('.wm-world')) {
    w.style.top = Math.max(u * 4, topBar + u * 4 - mapY) + 'px';
    const half = w.offsetWidth / 2, x = (parseFloat(w.dataset.x) / 100) * mapW;
    // Sin paneo: dentro de lo visible; con paneo: dentro del mapa (se desplazan con él)
    const v0 = pan.on ? 0 : -mapX, v1 = pan.on ? mapW : -mapX + root.clientWidth;
    const lo = v0 + half + sal + u * 14, hi = v1 - half - sar - u * 18;
    w.style.left = clamp(x, lo, Math.max(lo, hi)) + 'px';
  }
}
const px = (x) => mapX + (x / 100) * mapW;
// Kromi se para ENCIMA del ícono del nodo (no sobre su centro) para que nunca lo tape ni quede detrás
const lift = () => (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--u')) || 1) * 50 * 0.5;
const py = (y) => mapY + (y / 100) * mapH;

// ---------- API ----------
// o: { select: id, walkTo: id (Kromi camina desde select), onExplore(id, at), onAbyss(at), onClose() }
export function openWorldMap(o = {}) {
  if (!root) build();
  M.hooks = o;
  const from = o.select && stageOpen(o.select) ? o.select : save.stageSel;
  M.sel = stageOpen(from) ? from : '1-1';
  root.classList.remove('hidden');
  document.body.classList.add('modal', 'wmap');
  M.open = true;
  layout();
  centerOnWorld(M.sel, true);
  [M.kx, M.ky] = NODE_POS[M.sel];
  M.walk = null; M.z = 0; M.vz = 0;
  clearTrail(M.trail);
  paint();
  showCard(false);   // el mapa abre libre: la tarjeta aparece solo al tocar un nodo
  if (o.walkTo && o.walkTo !== M.sel && stageOpen(o.walkTo)) {
    // Nodo recién abierto: un instante de pausa, destello y Kromi camina hasta él
    const to = o.walkTo;
    el.nodes[to].classList.add('fresh');
    setTimeout(() => { if (M.open) { sfxFanfare(true); select(to, true); } }, 650);
  }
  M.last = performance.now();
  cancelAnimationFrame(M.raf);
  M.raf = requestAnimationFrame(frame);
  if (!o.walkTo) unlockGuide.trigger('world_map_intro');
}
export function closeWorldMap() {
  if (!root || !M.open) return;
  M.open = false;
  cancelAnimationFrame(M.raf);
  root.classList.add('hidden');
  showCard(false);
  closeBuddyPicker();
  document.body.classList.remove('wmap');
  if (!document.querySelector('.lb-modal:not(.hidden)')) document.body.classList.remove('modal');
}
export const worldMapOpen = () => M.open;
export const worldMapSel = () => M.sel;

function explore() {
  const S = stageById(M.sel);
  if (!stageOpen(S.id)) return;
  if (M.walk) { [M.kx, M.ky] = NODE_POS[M.walk.to]; el.nodes[M.walk.to]?.classList.remove('fresh'); M.walk = null; }   // ¡EXPLORAR! nunca espera la caminata
  showCard(false);
  sfxTap(); haptic(12);
  M.vz = 520; M.hopT = 0.3;
  const at = { x: px(M.kx), y: py(M.ky) - lift() - M.kromi.r };
  M.hooks.onExplore?.(S.id, at);
}

function tapNode(id) {
  if (!stageOpen(id)) {
    sfxDeny(); haptic([10, 30, 10]);
    const b = el.nodes[id];
    b.classList.remove('no'); void b.offsetWidth; b.classList.add('no');
    showToast('@lock ETAPA ' + id, lockWhy(id) + ' para abrir este camino.', 2.2);
    return;
  }
  if (id === M.sel && !M.walk) { sfxTap(); M.vz = 420; showCard(true); return; }
  if (id !== M.sel) select(id);
  showCard(true);
}

// Kromi salta y camina por el camino (pasando por los nodos intermedios) hasta el nodo id
function select(id, fresh = false) {
  if (M.walk) { [M.kx, M.ky] = NODE_POS[M.walk.to]; el.nodes[M.walk.to]?.classList.remove('fresh'); M.walk = null; }   // otro nodo a media caminata: parte del destino anterior
  const a = stageIndex(M.sel), b = stageIndex(id);
  if (a < 0 || b < 0) return;
  const pts = [];
  if (b > a) for (let k = a; k < b; k++) pts.push(...segs[k].pts.slice(k === a ? 0 : 1));
  else for (let k = a - 1; k >= b; k--) pts.push(...segs[k].pts.slice().reverse().slice(k === a - 1 ? 0 : 1));
  M.walk = { pts, i: 0, f: 0, to: id };
  centerOnWorld(id);   // paneo (solo si está habilitado): se desliza suave hacia el mundo del destino
  M.vz = 560;
  M.follow = true;
  if (!fresh) { sfxTap(); haptic(10); }
  M.sel = id;
  save.stageSel = id; writeSave();
  paint();
}

// ---------- Pintado DOM ----------
function paint() {
  for (const S of STAGES) {
    const b = el.nodes[S.id], open = stageOpen(S.id), done = stageCleared(S.id);
    b.classList.toggle('locked', !open);
    b.classList.toggle('done', done);
    b.classList.toggle('sel', S.id === M.sel);
    b.querySelector('.nst').innerHTML = done ? svgIcon('check') : open ? '' : svgIcon('lock');
  }
  segs.forEach((g, k) => {
    const won = stageCleared(STAGES[k].id) || (save.mapAll && stageCleared(STAGES[k + 1].id));
    const open = stageOpen(STAGES[k + 1].id);
    el.segs[k].setAttribute('class', `seg ${won ? 'won' : open ? 'open' : 'lock'}`);
    el.flows[k].setAttribute('class', `seg ${won ? 'won' : ''}`);
    el.locks[k].classList.toggle('hidden', open);
  });
  const ab = root.querySelector('.abyss');
  ab.classList.toggle('locked', !save.boss);
  ab.querySelector('.wb-rec').innerHTML = !save.boss ? `${LOCK}Vence al Tintero` : save.abyssBest ? `Récord: Ol. ${save.abyssBest}` : 'Oleadas sin fin';
  const rb = root.querySelector('.rush-btn');
  rb.classList.toggle('lk', !rushUnlocked());
  rb.querySelector('small').innerHTML = rushUnlocked() ? `Récord ${rushBestTxt()}` : `${LOCK}Vence a Lord (3-3)`;
  paintCard();
}
function paintCard() {
  const S = stageById(M.sel), W = WORLDS[S.world], w = W.mastery;
  el.card.style.setProperty('--wc', W.color);
  const boss = S.plan[S.plan.length - 1] === 'boss';
  el.card.querySelector('.wc-ic').innerHTML = imgOr(boss ? ADV_ICON.boss : ADV_ICON.stage, boss ? svgIcon('crown') : '◆');
  el.card.querySelector('.wc-w').textContent = `MUNDO ${S.world} · ${W.name.toUpperCase()}`;
  el.card.querySelector('.wc-n').textContent = `${S.id} · ${S.name}`;
  el.card.querySelector('.wc-i').textContent = `${S.plan.length} salas · ${S.info.split('·').slice(1).join('·').trim() || S.info}` + (stageCleared(S.id) ? ' · Completada' : '');
  const sel = selLevel(w), mx = maxLevel(w), got = stars(w);
  for (const b of el.card.querySelectorAll('.mst')) {
    const l = +b.dataset.l;
    b.classList.toggle('on', l === sel); b.classList.toggle('lock', l > mx); b.classList.toggle('won', l <= got);
    if (l === 4) b.classList.toggle('hidden', !nightmareOpen(w));
  }
  el.card.querySelector('.wc-st').textContent = MASTERY_LV[sel].name || '';
  el.card.querySelector('.wc-mods').textContent = MASTERY_LV[sel].mods || '';
  el.card.querySelector('.wc-mods').classList.toggle('hard', sel > 1);
  paintPrep(S.id);
}
// Modal de etapa: cerrado → display:none (el fondo jamás intercepta toques del mapa, SANTUARIO ni ABISMO)
function showCard(on) {
  if (!el.modal) return;
  if (on) paintCard();
  el.modal.classList.toggle('hidden', !on);
  root.classList.toggle('card-open', on);
}
export const stageModalOpen = () => !!el.modal && !el.modal.classList.contains('hidden');

// Preparación Recomendada de los nodos de jefe (bloqueo suave: solo avisa, nunca impide entrar)
const PREP = {
  '1-3': () => [['Escudo Prismático', save.pshield], ['1 Reacción Nv. 2', reactionsAtLeast(2) >= 1]],
  '2-3': () => [['Violeta o Esmeralda', save.violet || save.emerald], ['2 Reacciones Nv. 2', reactionsAtLeast(2) >= 2], [`Parry (${Math.min(save.parries || 0, 10)}/10)`, parryUnlocked() && save.parries >= 10]],
  '3-3': () => [['Los 5 colores', save.violet && save.emerald], ['Escudo Nv. 2+', save.pshield && (save.upgrades.shield || 0) >= 2], ['1 Reacción Nv. 3', reactionsAtLeast(3) >= 1]],
};
function paintPrep(id) {
  const b = el.card.querySelector('.companion-slot-btn');
  b.innerHTML = slotHTML();
  b.classList.toggle('on', !!buddyEquipped());
  const P = PREP[id]?.() || [];
  el.card.querySelector('.wc-pills').innerHTML = P.map(([t, ok]) => `<i class="pill ${ok ? 'ok' : 'warn'}">${ok ? svgIcon('check') : svgIcon('warn')} ${t}</i>`).join('');
}

// ---------- Bucle (solo mientras el mapa está abierto) ----------
function frame(now) {
  if (!M.open) return;
  const dt = Math.min(0.05, (now - M.last) / 1000);
  M.last = now;
  M.t += dt;
  if (pan.on && !pan.drag && Math.abs(pan.t - mapX) > 0.5) { mapX += (pan.t - mapX) * (1 - Math.exp(-7 * dt)); el.map.style.left = mapX.toFixed(1) + 'px'; }
  update(dt);
  draw();
  M.raf = requestAnimationFrame(frame);
}

function update(dt) {
  const p = M.kromi;
  let speed = 0;
  if (M.walk) {
    // Velocidad constante sobre el camino (en px de pantalla) con micro-saltos
    const W = M.walk;
    let move = mapH * 0.42 * dt;
    while (move > 0 && W.i < W.pts.length - 1) {
      const [ax, ay] = W.pts[W.i], [bx, by] = W.pts[W.i + 1];
      const L = Math.hypot((bx - ax) / 100 * mapW, (by - ay) / 100 * mapH) || 1e-3;
      const left = (1 - W.f) * L;
      if (move < left) { W.f += move / L; move = 0; } else { move -= left; W.i++; W.f = 0; }
      const q = W.pts[Math.min(W.i + 1, W.pts.length - 1)], c = W.pts[W.i];
      M.kx = c[0] + (q[0] - c[0]) * W.f; M.ky = c[1] + (q[1] - c[1]) * W.f;
      if (Math.abs(q[0] - c[0]) > 0.05) p.facing = q[0] > c[0] ? 1 : -1;
    }
    speed = mapH * 0.42;
    if (M.z <= 0 && M.vz <= 0) { M.vz = 300; p.squashV += 5; spark(px(M.kx), py(M.ky) - M.lift); }
    if (W.i >= W.pts.length - 1) {
      [M.kx, M.ky] = NODE_POS[W.to];
      M.walk = null;
      p.squashV += 9; M.vz = 380;
      sfxJoy(); haptic(15);
      for (let i = 0; i < 6; i++) spark(px(M.kx), py(M.ky) - M.lift - 4);
      el.nodes[W.to]?.classList.remove('fresh');
      paintCard();
    }
  }
  // Salto y muelle de squash
  if (M.z > 0 || M.vz > 0) {
    M.vz -= 1700 * dt;
    M.z = Math.max(0, M.z + M.vz * dt * (mapH / 600));
    if (M.z <= 0 && M.vz < 0) { M.vz = 0; p.squashV += 6; }
  }
  p.squashV += (-120 * p.squash - 9 * p.squashV) * dt;
  p.squash = clamp(p.squash + p.squashV * dt, -0.3, 0.35);
  p.stretch = M.z > 0 ? 1.08 : 1;
  ANIM_IN.moving = !!M.walk;
  ANIM_IN.fluid = hasFluid();
  animate(p.anim, dt, ANIM_IN);
  const x = px(M.kx), y = py(M.ky) - M.lift;
  p.x = x; p.y = y - p.r * 0.74 - M.z;
  updateTrail(M.trail, dt, save.cos.trail, x - p.facing * p.r * 0.3, y - p.r * 0.2 - M.z * 0.5, speed, false);
  for (const s of M.sparks) if (s.on) { s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 260 * dt; if (s.life <= 0) s.on = false; }
}
function spark(x, y) {
  for (let n = 0; n < 2; n++) {
    const s = M.sparks.find((q) => !q.on);
    if (!s) return;
    const a = Math.random() * TAU;
    Object.assign(s, { on: true, x, y, vx: Math.cos(a) * 60, vy: -80 - Math.random() * 60, life: 0.5, c: RAINBOW[(Math.random() * RAINBOW.length) | 0] });
  }
}

function draw() {
  const c = el.ctx, W = innerWidth, H = innerHeight;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, W, H);
  const p = M.kromi, x = px(M.kx), y = py(M.ky) - M.lift;
  if (x < -p.r * 3 || x > W + p.r * 3) return;
  const zk = 1 - Math.min(0.5, M.z / (mapH * 0.2));
  floorShadow(c, x, y, p.r * (1 + p.squash * 0.8) * zk, p.r * 0.26 * zk);
  drawTrail(c, M.trail, save.cos.trail);
  drawKromi(c, p, M.t);
  for (const s of M.sparks) {
    if (!s.on) continue;
    c.globalAlpha = Math.min(1, s.life * 2.5);
    c.fillStyle = s.c;
    c.beginPath(); c.arc(s.x, s.y, 3.2, 0, TAU); c.fill();
  }
  c.globalAlpha = 1;
}
