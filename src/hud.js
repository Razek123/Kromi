// HUD estilo caramelo/arcade en DOM + CSS (bordes gruesos, relieve 3D, brillo, presión elástica).
// Solo escribe en el DOM cuando un valor cambia.
import { moveSegHtml, bindMoveSeg } from './settings.js';
import { seasonStrip } from './seasonbar.js';
import { view } from './canvas.js';
import { svgIcon, splitIconTitle, plainTitle, ic } from './ui/icons.js';
import { input, addButton, addVirtualButton, addPalette, bindAimStick, setAimHome, setDpadHome, setJoyHome } from './input.js';
import { PIGMENTS, PIGMENT_KEYS, COLORS, DEBUG, TUNING } from './config.js';
import { beam, SHOT } from './projectiles.js';
import { CSHIELD_MAX, RAINBOW_CD } from './player.js';
import { ADV_ICON, ESSENCE_URL, DASH_IMG, SHOOT_IMG, RAINBOW_IMG, CARD_IMG, REAC_IMG, imgOr } from './assets.js';
import { combo, comboTier, COMBO } from './combo.js';
import { BIOME } from './data/biomes.js';
import { ROOM_INFO } from './rooms.js';
import { RARITY, rarityOf, cardMax, slotsUsed, slotsMax } from './blessings.js';
import { isEvo, runEvoCount, MAX_RUN_EVOS } from './evolutions.js';
import { openShareCard } from './sharecard.js';

// Arco de colores sobre el stick de disparo: desplazamiento (en --u) desde su centro, de derecha a izquierda.
// Radio 108 a 60°/86°/112°: al alcance del pulgar sin tocar el stick (radio 62) ni el Rayo.
// Paleta de colores: 3 orbes grandes en arco sobre el disparo, radio 112u a 64°/100°/136° (desplazamiento en u
// desde el centro del stick: x → derecha, y → arriba). Separación ≥ 10 px entre orbes en 667×375.
import { sfxTap, sfxDeny, sfxCards, sfxPick, sfxEvolution } from './audio.js';

const O = COLORS.outline;
const ICONS = {
  red: `<svg viewBox="-20 -22 40 44"><path d="M0-18L9-9V9L0 18L-9 9V-9Z" fill="#fff" stroke="${O}" stroke-width="3.5" stroke-linejoin="round"/><path d="M0-18L9-9V9L0 18Z" fill="rgba(35,33,54,.18)"/></svg>`,
  cyan: `<svg viewBox="-20 -22 40 44"><path d="M0-17L11-3L0 16L-11-3Z" fill="#fff" stroke="${O}" stroke-width="3.5" stroke-linejoin="round"/><path d="M0-17L11-3L0 16L2-3Z" fill="rgba(35,33,54,.18)"/></svg>`,
  gold: `<svg viewBox="-20 -22 40 44"><g stroke="${O}" stroke-width="3.2" fill="#fff"><circle cx="-6" cy="4" r="7.5"/><circle cx="6" cy="4" r="7.5"/><circle cx="0" cy="-4" r="8"/></g><ellipse cx="4" cy="-14" rx="6" ry="3" fill="#57B34B" stroke="${O}" stroke-width="2.5" transform="rotate(-28 4 -14)"/></svg>`,
  violet: `<svg viewBox="-20 -22 40 44"><path d="M0-19L7-6L5 14L0 18L-5 14L-7-6Z" fill="#fff" stroke="${O}" stroke-width="3.5" stroke-linejoin="round"/><path d="M0-19L7-6L5 14L0 18Z" fill="rgba(35,33,54,.18)"/></svg>`,
  emerald: `<svg viewBox="-20 -22 40 44"><path d="M-7-15H7L13-4L0 17L-13-4Z" fill="#fff" stroke="${O}" stroke-width="3.5" stroke-linejoin="round"/><path d="M-13-4H13" stroke="${O}" stroke-width="2.5"/><path d="M7-15L13-4L0 17Z" fill="rgba(35,33,54,.18)"/></svg>`,
  mint: `<svg viewBox="-20 -22 40 44"><path d="M0-17C8-6 12 0 12 6A12 12 0 0 1-12 6C-12 0-8-6 0-17Z" fill="#fff" stroke="${O}" stroke-width="3.5" stroke-linejoin="round"/></svg>`,
  heart: `<svg viewBox="-20 -20 40 40"><path d="M0 15C-20 2-16-14-6-14C-2-14 0-10 0-8C0-10 2-14 6-14C16-14 20 2 0 15Z" fill="#FF4D6D" stroke="${O}" stroke-width="3.5" stroke-linejoin="round"/><ellipse cx="-7" cy="-7" rx="4" ry="2.4" fill="#fff" transform="rotate(-30 -7 -7)"/></svg>`,
  drop: `<svg viewBox="-20 -22 40 44"><path d="M0-17C8-6 12 0 12 6A12 12 0 0 1-12 6C-12 0-8-6 0-17Z" fill="#4B3470" stroke="${O}" stroke-width="3.5" stroke-linejoin="round"/><ellipse cx="-4" cy="2" rx="2.5" ry="4" fill="#C9A8FF"/></svg>`,
  bolt: `<svg viewBox="-20 -22 40 44"><path d="M4-19L-11 3H-1L-5 19L11-4H1Z" fill="#fff" stroke="${O}" stroke-width="3.5" stroke-linejoin="round"/><path d="M4-19L1-4H11L-5 19L-1 3Z" fill="rgba(35,33,54,.15)"/></svg>`,
  rainbow: `<svg viewBox="-30 -24 60 40"><g fill="none" stroke-linecap="round"><path d="M-22 8A22 22 0 0 1 22 8" stroke="${O}" stroke-width="17"/><path d="M-22 8A22 22 0 0 1 22 8" stroke="#FF4D6D" stroke-width="5"/><path d="M-17 8A17 17 0 0 1 17 8" stroke="#FFD23F" stroke-width="5"/><path d="M-12 8A12 12 0 0 1 12 8" stroke="#29C5F6" stroke-width="5"/></g></svg>`,
};

const el = {};
const last = {};

// Orbes de color en arco sobre el disparo: exactamente los 3 colores de la PALETA
function orbsHtml() {
  return PIGMENT_KEYS.map((k) => `<button class="orb-hit" type="button" data-hold="1" data-pig="${k}" style="--c:${PIGMENTS[k].color}" aria-label="${PIGMENTS[k].name}"><span class="orb candy"><span class="fill"></span>${ICONS[k] || ''}</span></button>`).join('');
}
function bindOrbs() {
  el.orbs = {};
  for (const k of PIGMENT_KEYS) {
    el.orbs[k] = el.root.querySelector(`[data-pig="${k}"] .orb`);
    addVirtualButton('pig-' + k, el.orbs[k]);   // el toque lo maneja la paleta (pointerdown + deslizar)
  }
}
export function rebuildOrbs() {
  if (!el.root) return;
  el.root.querySelector('#pigs').innerHTML = orbsHtml();
  for (const k of Object.keys(last)) if (/^[vsf]/.test(k)) delete last[k];
  bindOrbs();
  if (el.aim?.offsetWidth) layoutCluster(); else delete last.aimHome;   // posiciones en línea: nunca quedan sin coordenadas
}

// Espectro Total: la paleta pasa a 5 colores al instante (.palette-five) con un destello de llegada.
// Solo cambia el contenido de #pigs y sus variables; los botones de ataque no se tocan.
export function paletteSpectrum() {
  rebuildOrbs();
  const pigs = el.root?.querySelector('#pigs');
  if (!pigs) return;
  pigs.classList.remove('spectrum'); void pigs.offsetWidth; pigs.classList.add('spectrum');
  setTimeout(() => pigs.classList.remove('spectrum'), 800);
}

export function initHud() {
  const root = document.getElementById('hud');
  root.innerHTML = `
    <div id="hp" class="candy"><span class="ico">${ICONS.heart}</span><span class="bar"><span class="dmg"></span><span class="fill"></span><span class="sheen"></span></span><span class="num"><b>0</b><i>/0</i></span><span class="cshield"><i></i></span></div>
    <div id="runxp" aria-hidden="true"><span class="bar"><i></i></span><b>Nv 1</b></div>
    <div id="hudsub"><span id="roompill" class="hidden"><b class="rn">SALA 1/7</b><span class="rt">COMBATE</span><span class="left">${ICONS.drop}<b>× 0</b></span></span><div id="combo" class="hidden"><div class="x toon-text">x<b>0</b></div><div class="lbl toon-text">COMBO</div><div class="tm"><i></i></div></div></div>
    <div id="pigs">
      ${orbsHtml()}
    </div>
    <div id="topr">

      <button id="ess" class="candy" type="button" aria-label="Tienda"><img src="${ESSENCE_URL}" alt="" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'coin'}))"><b>0</b><span class="plus">+</span><span class="gain"></span></button>
      <button id="btn-pause" class="candy" type="button" aria-label="Pausa"><span></span><span></span></button>
    </div>
    <div id="perks"></div>
    <div id="toast" class="candy"><div class="k"></div><div class="m"></div></div>
    <button id="btn-enter" class="candy" aria-label="Entrar a la Grieta"><span>ENTRAR A GRIETA</span></button>
    <div id="banner" class="toon-text"><div class="t"></div><div class="s"></div></div>
    <div id="rb-label" class="toon-text">¡ARCOÍRIS!</div>
    <div id="bossbar" class="hidden"><span class="bic">${imgOr(ADV_ICON.boss, svgIcon('skull'), 'bimg')}</span><div class="col"><div class="name">${BIOME.boss.hpBarName}</div><div class="imm hidden"></div><div class="bar"><span class="ghost"></span><span class="fill"></span><i></i></div><div class="posture"><i></i></div><div class="guard hidden"><span class="segs"><i></i><i></i><i></i></span><span class="nodes"><b></b><b></b><b></b></span><span class="gst"></span></div></div></div>
    <div id="joy"><div id="joy-knob" class="candy"></div></div>
    <div id="dpad" aria-hidden="true"><i class="arm u"></i><i class="arm r"></i><i class="arm d"></i><i class="arm l"></i><b class="hub"></b></div>
    <div id="aim" aria-label="Disparar"><div class="base"></div><div id="aim-knob" class="candy"><span class="face">${imgOr(SHOOT_IMG, '')}</span><span class="icon">${ICONS.mint}</span></div></div>
    <button id="btn-dash" class="btn candy" aria-label="Dash Cromático"><span class="cd"></span><span class="icon">${imgOr(DASH_IMG, ICONS.bolt)}</span></button>
    <button id="btn-shield" class="btn candy hidden" aria-label="Escudo Prismático"><span class="cd"></span><span class="icon">${imgOr(ADV_ICON.shield, svgIcon('shield'))}</span></button>
    <button id="btn-rainbow" class="btn candy" aria-label="Rayo Arcoíris"><span class="ring"></span><span class="core">${imgOr(RAINBOW_IMG, ICONS.rainbow)}</span><span class="cd"></span></button>
    <div id="fps"></div>`;
  el.root = root;
  bindOrbs();
  addPalette(root.querySelector('#pigs'));   // cambio de color en pointerdown + deslizando el pulgar
  el.aim = root.querySelector('#aim');
  el.fire = root.querySelector('#aim-knob');
  el.fireIcon = el.fire.querySelector('.icon');
  bindAimStick(el.aim);
  addVirtualButton('fire', el.fire);
  el.rainbow = root.querySelector('#btn-rainbow');
  el.rainbowCd = el.rainbow.querySelector('.cd');
  el.label = root.querySelector('#rb-label');
  el.dash = root.querySelector('#btn-dash');
  addButton('dash', el.dash);
  el.shield = root.querySelector('#btn-shield');
  addButton('shield', el.shield, { circle: true });   // Escudo: solo un toque que nace dentro de su círculo (pointerId estricto)
  el.boss = root.querySelector('#bossbar');
  el.joy = root.querySelector('#joy');
  el.knob = root.querySelector('#joy-knob');
  el.dpad = root.querySelector('#dpad');
  el.fps = root.querySelector('#fps');
  addButton('rainbow', el.rainbow);
  if (!DEBUG) el.fps.remove();
  el.hp = root.querySelector('#hp');
  el.combo = root.querySelector('#combo');
  el.comboN = el.combo.querySelector('.x b');
  el.comboLbl = el.combo.querySelector('.lbl');
  el.hpDmg = el.hp.querySelector('.dmg');
  el.runxp = root.querySelector('#runxp'); el.runxpLv = el.runxp.querySelector('b'); el.hudRoot = root;
  el.hpNum = el.hp.querySelector('.num b');
  el.hpMax = el.hp.querySelector('.num i');
  el.wave = root.querySelector('#roompill');
  el.roomN = el.wave.querySelector('.rn');
  el.roomNm = el.wave.querySelector('.rt');
  el.leftBox = el.wave.querySelector('.left');
  el.left = el.leftBox.querySelector('b');
  el.essGain = root.querySelector('#ess .gain');
  el.posture = el.boss.querySelector('.posture');
  el.ess = root.querySelector('#ess');
  el.essN = el.ess.querySelector('b');
  el.pauseBtn = root.querySelector('#btn-pause');
  el.toast = root.querySelector('#toast');
  document.body.appendChild(el.toast);   // por encima de la tienda y los menús
  el.toastK = el.toast.querySelector('.k');
  el.toastM = el.toast.querySelector('.m');
  // Los toques en la barra superior no deben crear joystick ni llegar al canvas
  for (const b of [el.ess, el.pauseBtn]) b.addEventListener('pointerdown', (e) => e.stopPropagation());
  el.ess.onclick = () => hooks.shop?.();
  el.pauseBtn.onclick = () => { sfxTap(); hooks.pause?.(); };
  el.enter = root.querySelector('#btn-enter');
  addButton('enter', el.enter);
  el.banner = root.querySelector('#banner');
  el.bannerT = el.banner.querySelector('.t');
  el.bannerS = el.banner.querySelector('.s');
  buildOverlays();
}

// [AUTO] vive en el menú de pausa (la esquina superior derecha queda solo con Pausa + Esencia)
let autoOn = false;
export function setAutoBtn(on) {
  autoOn = !!on;
  const b = el.pause?.querySelector('.auto');
  if (!b) return;
  b.querySelector('span').textContent = `AUTO: ${autoOn ? 'SÍ' : 'NO'}`;
  b.classList.toggle('off', !autoOn);
}

// ---------- Overlays fuera del HUD: derrota e iris ----------
function buildOverlays() {
  const d = document.createElement('div');
  d.id = 'defeat';
  d.className = 'hidden';
  d.innerHTML = `
    <div class="panel candy wide">
      <div class="side">
        <div class="title toon-text">¡OH, NO!</div>
        <div class="sub">Kromi se derramó en la Grieta…</div>
        <div class="extra hidden"></div>
        <div class="loot"><img src="${ESSENCE_URL}" alt=""><span>Esencia guardada: <b>0</b></span></div>
      </div>
      <div class="acts">
        <button class="ad-btn hidden" type="button"></button>
        <button class="btn-big candy retry" type="button"><span class="lbl">REINTENTAR CALABOZO</span></button>
        <button class="btn-big candy map" type="button"><span class="lbl">VOLVER AL MAPA</span></button>
        <button class="btn-big candy share-run hidden" type="button"><span>${svgIcon('camera')} Compartir Run</span></button>
      </div>
    </div>`;
  document.body.appendChild(d);
  el.defeat = d;
  el.defeatEss = d.querySelector('.loot b');
  const pz = document.createElement('div');
  pz.id = 'pause';
  pz.className = 'hidden';
  pz.innerHTML = `
    <div class="panel candy wide">
      <div class="side">
        <div class="title toon-text">PAUSA</div>
        <div class="stats"></div>
        <div class="pcards"></div>
        <button class="fbk" type="button">${svgIcon('chat')} Enviar Opinión / Reportar Bug</button>
      </div>
      <div class="acts">
        <button class="btn-big candy resume" type="button"><span>CONTINUAR</span></button>
        <div class="two snd"><button class="btn-big candy sound bgm" type="button"><span>MÚSICA</span></button><button class="btn-big candy sound sfx" type="button"><span>EFECTOS</span></button><button class="btn-big candy sound auto" type="button"><span>AUTO</span></button></div>
        <div class="mvrow"><small>CONTROL DE MOVIMIENTO</small>${moveSegHtml()}</div>
        <button class="btn-big candy home" type="button"><span>VOLVER AL SANTUARIO</span></button>
      </div>
    </div>`;
  document.body.appendChild(pz);
  el.pause = pz;
  const v = document.createElement('div');
  v.id = 'victory';
  v.className = 'hidden';
  v.innerHTML = `
    <div class="panel candy wide">
      <div class="side">
        <div class="title toon-text">¡GRIETA PURIFICADA!</div>
        <div class="loot"><img src="${ESSENCE_URL}" alt=""><span>+<b class="got">0</b> Esencia · Total <b class="tot">0</b></span></div>
        <div class="xp">+<b>0</b> XP de Pintor</div>
        <div class="boss-drop hidden"></div>
        <div class="vnote hidden"></div>
      </div>
      <img class="vkromi hidden" alt="" draggable="false">
      <div class="acts">
        <button class="ad-btn hidden" type="button"></button>
        <button class="btn-big candy shop" type="button"><span>TIENDA</span></button>
        <button class="btn-big candy map" type="button"><span>VOLVER AL MAPA</span></button>
        <button class="btn-big candy share-run hidden" type="button"><span>${svgIcon('camera')} Compartir Run</span></button>
      </div>
    </div>`;
  document.body.appendChild(v);
  el.victory = v;
  const w = document.createElement('div');
  w.id = 'worldclear';
  w.className = 'hidden';
  w.innerHTML = `
    <div class="rays"></div>
    <div class="panel candy wide">
      <div class="side">
      <div class="kick">MUNDO 1 · COMPLETADO</div>
      <div class="title toon-text">¡PRADERA PRISMA<br>PURIFICADA!</div>
      <div class="loot"><img src="${ESSENCE_URL}" alt=""><span>+<b class="got">0</b> Esencia · Total <b class="tot">0</b></span></div>
      <div class="boss-drop hidden"></div>
      </div>
      <div class="acts">
      <div class="unlock"><span class="ico">${imgOr(REAC_IMG.solar, svgIcon('sun'))}</span><span><b>¡REACCIÓN SOLAR + PARRY!</b><br>Rojo + Oro · y el Dash traga la tinta enemiga</span></div>
      <div class="unlock crown"><span class="ico hat"></span><span><b>¡REY DE CROMALIA!</b><br>Nuevo disfraz en el Vestidor</span></div>
      <button class="btn-big candy map" type="button"><span>SEGUIR EXPLORANDO</span></button>
      <button class="btn-big candy shop" type="button"><span>TIENDA</span></button>
      <button class="btn-big candy share-run hidden" type="button"><span>${svgIcon('camera')} Compartir Run</span></button>
      </div>
    </div>`;
  document.body.appendChild(w);
  el.world = w;
  const bl = document.createElement('div');
  bl.id = 'bless';
  bl.className = 'hidden';
  bl.innerHTML = `<div class="head"><div class="kick">BENDICIÓN PRISMA<span class="slots"></span></div><div class="title toon-text">¡ELIGE UNA CARTA!</div></div><div class="cards"></div><div class="foot"><div class="hint">Toca una carta</div><button class="reroll candy" type="button">${svgIcon('dice')} CAMBIAR <b>1</b></button><button class="ad-btn ad-reroll hidden" type="button"></button><button class="skip candy hidden" type="button">SALTAR <b>+0</b></button></div>`;
  document.body.appendChild(bl);
  el.bless = bl;
  for (const n of [pz, v, d, w, bl]) n.addEventListener('pointerdown', (e) => e.stopPropagation());
  const iris = document.createElement('div');
  iris.id = 'iris';
  document.body.appendChild(iris);
  el.iris = iris;
}

let defeatCb = null;
// o (opcional): { sub, map, extra } — textos del Asalto, Jefe y Abismo Infinito
export function showDefeat(essence, onRetry, onMap, retryLabel = 'REINTENTAR CALABOZO', o = {}) {
  el.defeatEss.textContent = essence;
  el.defeat.querySelector('.retry .lbl').textContent = retryLabel;
  el.defeat.querySelector('.map .lbl').textContent = o.map || 'VOLVER AL MAPA';
  el.defeat.querySelector('.sub').textContent = o.sub || 'Kromi se derramó en la Grieta…';
  const ex = el.defeat.querySelector('.extra');
  ex.classList.toggle('hidden', !o.extra);
  ex.innerHTML = o.extra || '';
  el.defeat.classList.remove('hidden');
  const retry = el.defeat.querySelector('.retry'), map = el.defeat.querySelector('.map');
  const done = (fn) => () => { if (!defeatCb) return; defeatCb = null; el.defeat.classList.add('hidden'); fn(); };
  defeatCb = true;
  retry.classList.toggle('hidden', !!o.noRetry);   // Pesadilla: sin reintento gratis
  retry.onclick = done(onRetry);
  map.onclick = done(onMap);
  // v1.0 FASE 3: Revivir 1 vez por incursión (anuncio con recompensa / VIP). o.revive = { label, icon, onClaim, onRevive }
  adButton(el.defeat, o.revive && { ...o.revive, onClaim: async () => {
    const ok = await o.revive.onClaim();
    if (ok && defeatCb) { defeatCb = null; el.defeat.classList.add('hidden'); o.revive.onRevive(); }
    return ok;
  } });
  shareBtn(el.defeat, o.share);
}

// Beta · Drops de Jefes: «+2 Gotas de Tinta Pura · 5 / 8» en el panel de victoria (d = awardBossDrop() o null)
function bossDropLine(panel, d) {
  const n = panel.querySelector('.boss-drop');
  if (!n) return;
  n.classList.toggle('hidden', !d);
  if (!d) return;
  const { D } = d, full = d.total >= D.goal;
  n.style.setProperty('--dc', D.c);
  n.innerHTML = `${imgOr(D.img, svgIcon(D.icon), 'dimg')}<span><b>+${d.n} ${d.n === 1 ? D.one : D.many}</b><small>${Math.min(d.total, D.goal)} / ${D.goal} · ${full ? 'Estela lista en el Vestidor' : 'Estela exclusiva de ' + D.bossName}</small></span>`;
}

// Panel de victoria del calabozo: acceso directo a la tienda o regreso al mapa.
// o (opcional): { title, shop, map, xp } — textos de los modos del Santuario
export function showVictory(got, total, onShop, onMap, o = {}) {
  el.victory.querySelector('.got').textContent = got;
  el.victory.querySelector('.tot').textContent = total;
  el.victory.querySelector('.title').textContent = o.title || '¡GRIETA PURIFICADA!';
  el.victory.querySelector('.shop span').textContent = o.shop || 'TIENDA';
  el.victory.querySelector('.map span').textContent = o.map || 'VOLVER AL MAPA';
  const xp = el.victory.querySelector('.xp');
  xp.classList.toggle('hidden', !o.xp);
  xp.querySelector('b').textContent = o.xp || 0;
  bossDropLine(el.victory, o.drop);
  // v1.0: nota extra (tiempo del Asalto de Jefes) y pose de victoria dibujada del aspecto equipado (Kromi Anomalía)
  const note = el.victory.querySelector('.vnote'), vk = el.victory.querySelector('.vkromi');
  note.classList.toggle('hidden', !o.note); note.innerHTML = o.note || '';
  vk.classList.toggle('hidden', !o.kromiImg); if (o.kromiImg) vk.src = o.kromiImg;
  el.victory.classList.remove('hidden');
  let done = false;
  const go = (fn) => () => { if (done) return; done = true; sfxTap(); el.victory.classList.add('hidden'); fn(); };
  el.victory.querySelector('.shop').onclick = go(onShop);
  el.victory.querySelector('.map').onclick = go(onMap);
  // v1.0 FASE 3: Esencia x2 (anuncio con recompensa / VIP). o.double = { label, icon, onClaim → { got, total } | null }
  adButton(el.victory, o.double && { ...o.double, doneLabel: '¡ESENCIA x2 COBRADA!', onClaim: async () => {
    const r = await o.double.onClaim();
    if (r) { el.victory.querySelector('.got').textContent = r.got; el.victory.querySelector('.tot').textContent = r.total; }
    return !!r;
  } });
  shareBtn(el.victory, o.share);
}

// v1.0 FASE 3: botón de recompensa voluntaria (ads.js). ad = { label, icon, onClaim: async → bool, doneLabel? } o null
function adButton(panel, ad) {
  const b = panel.querySelector('.ad-btn');
  if (!b) return;
  b.classList.toggle('hidden', !ad);
  b.classList.remove('done');
  b.disabled = false;
  b.onclick = null;
  if (!ad) return;
  b.innerHTML = `${ad.icon || ''}<span>${ad.label}</span>`;
  b.onclick = async () => {
    if (b.disabled) return;
    b.disabled = true;
    sfxTap();
    const ok = await ad.onClaim();
    if (!ok) { b.disabled = false; return; }
    if (ad.doneLabel) { b.classList.add('done'); b.innerHTML = `${svgIcon('check')}<span>${ad.doneLabel}</span>`; }
    else b.classList.add('hidden');
  };
}

// Botón "📸 Compartir Run": abre la vista previa de la Run Card (sharecard.js) sin cerrar el panel
function shareBtn(panel, snap) {
  seasonStrip(panel);   // + barra animada de XP de Temporada de esta partida
  const b = panel.querySelector('.share-run');
  if (!b) return;
  b.classList.toggle('hidden', !snap);
  b.onclick = snap ? () => { sfxTap(); openShareCard(snap); } : null;
}

// Celebración final del Mundo 1 (tras vencer al jefe).
export function showWorldClear(got, total, onMap, onShop, o = {}) {
  const W = el.world;
  W.querySelector('.map span').textContent = o.map || 'SEGUIR EXPLORANDO';
  W.querySelector('.shop span').textContent = o.shop || 'TIENDA';
  W.querySelector('.crown').classList.toggle('hidden', !o.crown);
  if (o.crown && o.crownSrc) W.querySelector('.crown .hat').style.backgroundImage = `url("${o.crownSrc}")`;
  W.querySelector('.got').textContent = got;
  W.querySelector('.tot').textContent = total;
  bossDropLine(W, o.drop);
  W.classList.remove('hidden');
  let done = false;
  const go = (fn) => () => { if (done) return; done = true; sfxTap(); W.classList.add('hidden'); fn(); };
  W.querySelector('.map').onclick = go(onMap);
  W.querySelector('.shop').onclick = go(onShop);
  shareBtn(W, o.share);
}

// Barra grande del jefe (arriba, estilo arcade).
// Combo cortado: el medidor tiembla, se tacha y se desvanece
let comboHold = 0;
export function comboBroken(n, reason) {
  if (n < COMBO.tiers[0]) return;
  comboHold = performance.now() + 700;
  last.cbBroke = true;
  el.combo.classList.remove('broke'); void el.combo.offsetWidth; el.combo.classList.add('broke');
  el.comboN.textContent = n;
  el.comboLbl.textContent = reason === 'hurt' ? '¡ROTO!' : '¡SE ENFRIÓ!';
  last.cbN = 0; last.cbTier = -1;
}

export function bossBar(on, name = BIOME.boss.hpBarName) {
  if (!el.boss) return;
  if (on) { el.boss.querySelector('.name').textContent = name; setBossPosture(null); setBossGuard(null); last.bps = undefined; last.bgd = undefined; }
  bossTag('');
  el.boss.classList.toggle('hidden', !on);
  document.body.classList.toggle('bossfight', on);
  if (on) { last.bf = undefined; el.boss.classList.remove('p2'); el.boss.style.setProperty('--bh', 1); el.boss.style.setProperty('--bg', 1); }
}

// Lienzo Cero (v1.0): cambia el título de la barra en plena pelea y la etiqueta «INMUNE: [COLOR]»
export function bossBarName(name) { if (el.boss) el.boss.querySelector('.name').textContent = name; }
export function bossTag(text = '', color = '#E9E4FF') {
  const t = el.boss?.querySelector('.imm');
  if (!t) return;
  t.classList.toggle('hidden', !text);
  t.textContent = text;
  t.style.setProperty('--ic', color);
}

// Barra secundaria de Postura (Parte 3): null = oculta; 0–1 = llenado
// Lienzo Cero · Coraza de Pigmento: barra segmentada (capas) + 3 nodos (colores del combo en curso).
// key = "capas/máx|fracción|c1,c2,c3|absorbido|estado" (dungeon.js → lienzoGuardKey) o null para ocultarla.
const GUARD_C = { red: '#FF4D6D', cyan: '#29C5F6', gold: '#FFD23F', violet: '#9B5DE5', emerald: '#2ECC8F', mint: '#4AE3B5' };
export function setBossGuard(key) {
  const g = el.boss?.querySelector('.guard');
  if (!g) return;
  g.classList.toggle('hidden', !key);
  if (!key) return;
  const [lm, k, nodes, , st] = key.split('|'), [n, max] = lm.split('/').map(Number);
  g.querySelectorAll('.segs i').forEach((s, i) => {
    s.classList.toggle('hidden', i >= max);
    s.style.setProperty('--gf', i < n - 1 ? 1 : i === n - 1 ? +k : 0);
  });
  const cs = nodes.split(',');
  g.querySelectorAll('.nodes b').forEach((b, i) => { b.style.background = GUARD_C[cs[i]] || ''; b.classList.toggle('on', !!cs[i]); });
  g.querySelector('.gst').textContent = st === 'x' ? 'EXPUESTO' : st === 's' ? 'ATURDIDO' : n ? 'CORAZA' : '';
  g.classList.toggle('broken', !n);
}

export function setBossPosture(f) {
  if (!el.posture) return;
  const on = f != null;
  el.boss.classList.toggle('pst', on);
  if (on) el.posture.style.setProperty('--ps', Math.max(0, Math.min(1, f)).toFixed(3));
}

// Menú de pausa. o: { music, sfx, fragments, total, purified, rifts, stats, onResume, onMusic() → bool, onSfx() → bool, onHome, onFeedback? }
export function showPause(o) {
  const P = el.pause, bgm = P.querySelector('.bgm'), fx = P.querySelector('.sfx');
  const paint = (b, label, on) => { b.querySelector('span').textContent = `${label}: ${on ? 'SÍ' : 'NO'}`; b.classList.toggle('off', !on); };
  paint(bgm, 'MÚSICA', o.music); paint(fx, 'EFECTOS', o.sfx);
  bindMoveSeg(P.querySelector('.mvrow'), () => sfxTap());   // se aplica al instante: al reanudar ya está en pantalla
  setAutoBtn(autoOn);
  P.querySelector('.auto').onclick = () => { sfxTap(); setAutoBtn(hooks.auto?.()); };
  // Cartas activas de la run, claras y con nombre (en el HUD solo queda un contador compacto)
  P.querySelector('.pcards').innerHTML = perksList.length ? `<small>CARTAS ${slotsUsed()}/${slotsMax()} · <em class="evn">EVOLUCIONES ${runEvoCount()}/${MAX_RUN_EVOS}</em></small><div>${perksList.map((p) => `<span class="pc" style="--c:${p.c}">${imgOr(CARD_IMG[p.id], ic(p.icon), 'pki')}<b>${p.name}${p.lv > 1 && !p.evo ? ` <i>Nv.${p.lv}</i>` : ''}</b></span>`).join('')}</div>` : '';
  P.querySelector('.stats').innerHTML = o.stats ||
    `Fragmentos de Memoria <b>${o.fragments}/${o.total}</b> · Grietas selladas <b>${o.purified}/${o.rifts}</b>`;
  P.classList.remove('hidden');
  P.querySelector('.resume').onclick = () => { sfxTap(); P.classList.add('hidden'); o.onResume(); };
  bgm.onclick = () => { paint(bgm, 'MÚSICA', o.onMusic()); sfxTap(); };
  fx.onclick = () => { paint(fx, 'EFECTOS', o.onSfx()); sfxTap(); };
  P.querySelector('.home').onclick = () => { sfxTap(); P.classList.add('hidden'); o.onHome(); };
  const fbk = P.querySelector('.fbk');
  fbk.classList.toggle('hidden', !o.onFeedback);
  fbk.onclick = () => { sfxTap(); o.onFeedback?.(); };
}
export const pauseShown = () => !el.pause.classList.contains('hidden');

// Toast superior animado (no bloquea): Fragmentos de Memoria y avisos cortos. Se encolan.
const toastQ = [];
let toastBusy = false;
// Silencio en Combate (Pulido Isaac): mientras haya enemigos vivos en la sala, logros, misiones, niveles y
// Maestrías se guardan y salen juntos en un resumen compacto al despejar la sala o al volver al Santuario.
// urgent: avisos de juego que sí deben verse ya (p. ej. «Reacción bloqueada»).
let quietProbe = () => false;
const held = [], heldAchv = [];
export function setQuietProbe(fn) { quietProbe = fn; }
// Destello breve en el borde de la pantalla (bonos al terminar la sala)
let edgeEl = null;
export function edgeFlash(color = '#FFD23F') {
  if (!edgeEl) { edgeEl = document.createElement('div'); edgeEl.id = 'edgeflash'; document.body.appendChild(edgeEl); }
  edgeEl.style.setProperty('--ec', color);
  edgeEl.classList.remove('go'); void edgeEl.offsetWidth; edgeEl.classList.add('go');
}
// Título con ícono vectorial opcional: '@lock TEXTO' → <svg> + texto (el texto se inserta escapado)
function setIconText(node, t) {
  const [name, txt] = splitIconTitle(t);
  if (!name) { node.textContent = txt; return; }
  node.innerHTML = svgIcon(name, null, 'kt');
  node.appendChild(document.createTextNode(' ' + txt));
}
export function showToast(kicker, msg, dur = 3.5, urgent = false) {
  if (!urgent && kicker && quietProbe()) { held.push({ kicker, msg, dur }); return; }
  toastQ.push({ kicker, msg, dur });
  if (!toastBusy) nextToast();
}
// Suelta lo acumulado: 1 aviso tal cual; varios → un solo resumen («3 LOGROS DE LA SALA»)
export function flushQuiet() {
  if (held.length === 1) { const t = held.pop(); showToast(t.kicker, t.msg, t.dur, true); }
  else if (held.length > 1) {
    const n = held.length, txt = held.map((t) => plainTitle(t.kicker).replace(/^[^\p{L}\d]+/u, '').trim()).join(' · ');
    held.length = 0;
    showToast(`✦ RESUMEN · ${n} AVISOS`, txt, Math.min(5.5, 2.4 + n * 0.6), true);
  }
  while (heldAchv.length) { const a = heldAchv.shift(); showAchievement(a.name, a.portrait, true); }
}
// Modales de pantalla completa / descanso: con uno abierto los avisos esperan (jamás tapan su encabezado)
const TOAST_BLOCKERS = '#ab-station:not(.hidden), #ab-prep:not(.hidden), #codex:not(.hidden), #profile:not(.hidden), #gemshop:not(.hidden)';
const toastBlocked = () => !!document.querySelector(TOAST_BLOCKERS);
function nextToast() {
  if (toastQ.length && toastBlocked()) { toastBusy = true; setTimeout(nextToast, 400); return; }
  const t = toastQ.shift();
  if (!t) { toastBusy = false; return; }
  toastBusy = true;
  setIconText(el.toastK, t.kicker);
  el.toastK.style.display = t.kicker ? '' : 'none';
  el.toastM.textContent = t.msg;
  el.toast.classList.remove('show'); void el.toast.offsetWidth;
  el.toast.style.setProperty('--dur', t.dur + 's');
  el.toast.classList.add('show');
  setTimeout(() => { el.toast.classList.remove('show'); setTimeout(nextToast, 260); }, t.dur * 1000);
}

// Aviso festivo de Logro (disfraz nuevo): banda superior con retrato, rayos y confeti CSS. En cola.
const achvQ = [];
let achvEl = null;
export function showAchievement(name, portrait, urgent = false) {
  if (!urgent && quietProbe()) { heldAchv.push({ name, portrait }); return; }
  achvQ.push({ name, portrait });
  if (achvQ.length === 1) nextAchievement();
}
function nextAchievement() {
  const a = achvQ[0];
  if (!a) { document.body.classList.remove('achv-on'); return; }
  if (!achvEl) {
    achvEl = document.createElement('div');
    achvEl.id = 'achv';
    achvEl.className = 'candy';
    achvEl.innerHTML = `<div class="rays"></div><span class="por"><img alt="" draggable="false"></span><div class="tx"><div class="k toon-text">¡LOGRO DESBLOQUEADO!</div><div class="m">Nuevo disfraz disponible en el Vestidor</div><div class="n"></div></div><i class="cf"></i><i class="cf"></i><i class="cf"></i><i class="cf"></i><i class="cf"></i><i class="cf"></i>`;
    document.body.appendChild(achvEl);
  }
  const img = achvEl.querySelector('img');
  img.style.display = '';
  img.onerror = () => { img.style.display = 'none'; };
  img.src = a.portrait;
  achvEl.querySelector('.n').textContent = '✦ ' + a.name + ' ✦';
  document.body.classList.add('achv-on');
  achvEl.classList.remove('show'); void achvEl.offsetWidth;
  achvEl.classList.add('show');
  setTimeout(() => { achvEl.classList.remove('show'); achvQ.shift(); setTimeout(nextAchievement, 260); }, 4200);
}

// Ganchos que main.js conecta (tienda y pausa) sin que el HUD conozca la lógica del juego.
const hooks = {};
export function setHudHooks(h) { Object.assign(hooks, h); }
export function denyShop() {
  sfxDeny();
  el.ess.classList.remove('no'); void el.ess.offsetWidth; el.ess.classList.add('no');
}

// Transición tipo iris/telón: cierra (close=true) o abre un círculo centrado en (cx, cy) px CSS.
export function iris(close, cx, cy, dur = 0.38) {
  const node = el.iris, R = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy)) + 20;
  node.style.display = 'block';
  return new Promise((resolve) => {
    const t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / (dur * 1000));
      const e = close ? 1 - (1 - k) * (1 - k) : k * k;
      const r = close ? R * (1 - e) : R * e;
      node.style.background = `radial-gradient(circle at ${cx}px ${cy}px, transparent ${r}px, #FFD23F ${r}px, #FFD23F ${r + 7}px, #232136 ${r + 7}px)`;
      if (k < 1) requestAnimationFrame(step);
      else { if (!close) node.style.display = 'none'; resolve(); }
    };
    requestAnimationFrame(step);
  });
}

let bannerTimer = 0;
export function showBanner(title, sub = '', dur = 2) {
  setIconText(el.bannerT, title);
  el.bannerS.textContent = sub;
  el.banner.classList.remove('show');
  void el.banner.offsetWidth; // reinicia la animación
  el.banner.classList.add('show');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => el.banner.classList.remove('show'), dur * 1000);
}

export function showHud() { el.root.classList.remove('hidden'); }
export function hideHud() { el.root.classList.add('hidden'); releaseJoy(); }
function releaseJoy() {
  el.joy?.classList.remove('active'); last.joyA = false;
  el.aim?.classList.remove('active'); last.aimA = false;
}

// Clúster táctil derecho (hotfix paleta). TODAS las coordenadas viven en style.css («Clúster rígido»);
// aquí solo se escriben variables en los contenedores (#hud: --ck · #pigs: --orb, --pg, --palb y la clase
// .palette-five), nunca top/left/right/bottom/transform en línea sobre un botón: cambiar de color o de paleta
// no puede mover nada.
//  · Ataque: Disparo 68–74 px (right 16 · bottom 14) y, en arco a su IZQUIERDA, Dash 196°, Escudo 157° y
//    Rayo 120° (≈ 11:00) a 84 px·k del centro del Disparo: el espacio justo encima del Disparo queda libre.
//  · Paleta: zona exclusiva ENCIMA del Disparo y DEBAJO de Pausa (right 14 · bottom ≥ 104). 3 colores en
//    columna de 50–52 px (10 px entre orbes); 5 colores (Espectro Total) → .palette-five: 3 arriba + 2 abajo
//    escalonados de 40–42 px (8 px entre orbes). La base sube lo justo para dejar ≥ 8 px libres al Rayo y al Disparo.
// Parche de Balance: Dash/Escudo +24 % (59,5) y cada botón con su propio radio en el arco (style.css «Clúster rígido»)
export const CLUSTER = { fireR: 16, fireB: 14, fire: 74, small: 59.52, ray: 50, r1: 100, smallA: { dash: 188, shield: 147, rainbow: 113 }, smallR: { dash: 100, shield: 100, rainbow: 122 },
  palR: 14, palB: 104, orb3: 52, orbMin3: 50, gap3: 10, orb5: 42, orbMin5: 40, gap5: 8, clear: 8, pauseGap: 8, pad: 8 };
export function clusterLayout(ui = view.ui) {
  const C = CLUSTER, k = Math.min(1, Math.max(0.92, ui));
  const fire = C.fire * k, small = C.small * k, ray = C.ray * k, r1 = C.r1 * k;
  const fx = C.fireR + fire / 2, fy = C.fireB + fire / 2;   // centro del Disparo, desde los bordes seguros (derecha, abajo)
  const at = (a, r) => [Math.cos(a * Math.PI / 180) * r, Math.sin(a * Math.PI / 180) * r];
  return { k, fire, small, ray, r1, fx, fy, at };
}
// Centros de los orbes (x hacia la IZQUIERDA, y hacia ARRIBA) desde la esquina de la zona, tal como los
// coloca style.css: columna (n ≤ 3) o 3 arriba + 2 abajo escalonados (.palette-five). s = diámetro.
export function paletteSlots(n, s, g) {
  if (n <= 3) return Array.from({ length: n }, (_, i) => ({ x: s / 2, y: s / 2 + i * (s + g) }));
  const row = (s + g) * 0.866 + 1, out = [];
  for (let i = 0; i < n; i++) out.push(i < 3 ? { x: s / 2 + i * (s + g), y: s / 2 + row } : { x: s + g / 2 + (i - 3) * (s + g), y: s / 2 });
  return out;
}
// Altura de la base de la paleta: la mínima (≥ palB) que deja `clear` px libres entre cada orbe y el Disparo/Rayo
export function paletteBase(n, s, g, L = clusterLayout()) {
  const C = CLUSTER, [rx, ry] = L.at(C.smallA.rainbow, C.smallR.rainbow * L.k);
  const foes = [{ x: L.fx, y: L.fy, r: L.fire / 2 }, { x: L.fx - rx, y: L.fy + ry, r: L.ray / 2 }];
  let base = C.palB;
  for (const q of paletteSlots(n, s, g)) for (const f of foes) {
    const need = f.r + s / 2 + C.clear, dx = C.palR + q.x - f.x;
    if (Math.abs(dx) < need) base = Math.max(base, f.y + Math.sqrt(need * need - dx * dx) - q.y);
  }
  return Math.ceil(base);
}
function layoutCluster() {
  const L = clusterLayout(), C = CLUSTER, R = el.root;
  R.style.setProperty('--ck', L.k.toFixed(3));
  const n = PIGMENT_KEYS.length, five = n > 3, g = five ? C.gap5 : C.gap3;
  // Alto libre hasta Pausa (+ margen): si la zona no alcanza, los orbes encogen (nunca se cortan ni tocan Pausa)
  const sab = view.safe.b * view.scale;
  const pb = el.pauseBtn?.getBoundingClientRect(), pauseBottom = pb && pb.height ? pb.bottom : view.cssH * 0.16;
  const room = view.cssH - sab - pauseBottom - C.pauseGap;
  let s = five ? Math.min(C.orb5, Math.max(C.orbMin5, C.orb5 * L.k)) : Math.min(C.orb3, Math.max(C.orbMin3, C.orb3 * L.k));
  let base = paletteBase(n, s, g, L);
  const top = (sz, b) => b + Math.max(...paletteSlots(n, sz, g).map((q) => q.y)) + sz / 2;
  while (s > 34 && top(s, base) > room) { s -= 1; base = paletteBase(n, s, g, L); }
  const pigs = R.querySelector('#pigs');
  pigs.classList.toggle('palette-five', five);
  pigs.style.setProperty('--orb', s.toFixed(1) + 'px');
  pigs.style.setProperty('--pg', g + 'px');
  pigs.style.setProperty('--palb', base + 'px');
}

function syncAimHome() {
  const k = view.cssW + 'x' + view.cssH + '@' + view.ui;
  if (last.aimHome === k || !el.aim.offsetWidth) return;
  last.aimHome = k;
  layoutCluster();
  const w = el.aim.offsetWidth;
  last.aimHX = el.aim.offsetLeft + w / 2; last.aimHY = el.aim.offsetTop + w / 2;
  setAimHome(last.aimHX, last.aimHY, w / 2);
}

function setVar(node, name, v, key) {
  if (last[key] === v) return;
  last[key] = v;
  node.style.setProperty(name, v);
}
function toggle(node, cls, on, key) {
  if (last[key] === on) return;
  last[key] = on;
  node.classList.toggle(cls, on);
}
function pop(node) {
  node.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.28)' }, { transform: 'scale(1)' }],
    { duration: 380, easing: 'cubic-bezier(.3,1.9,.45,1)' });
}

let fpsT = 0, bossGhost = 1, hpDelay = 1, hpHold = 0, essT = 0, essShow = false, essGainN = 0;
// info: { inDungeon, wave, waves, remaining, nearPortal }
// Barra de XP de Incursión (solo Abismo): delgada, bajo la vida
export function runXpBar(on, frac = 0, lv = 1) {
  toggle(el.hudRoot, 'xpon', on, 'xpon');
  if (!on) return;
  setVar(el.runxp, '--xp', Math.min(1, frac).toFixed(3), 'xpv');
  if (last.xpLv !== lv) { last.xpLv = lv; el.runxpLv.textContent = 'Nv ' + lv; }
}
export function runXpPop() { el.runxp.classList.remove('up'); void el.runxp.offsetWidth; el.runxp.classList.add('up'); }

export function updateHud(player, playTime, fps, dt, info) {
  // Vida
  const hp = Math.max(0, player.hp / player.maxHp).toFixed(3);
  if (last.hpv !== undefined && hp < last.hpv) { el.hp.classList.remove('hurt'); void el.hp.offsetWidth; el.hp.classList.add('hurt'); }
  setVar(el.hp, '--hp', hp, 'hpv');
  toggle(el.hp, 'low', player.hp / player.maxHp < 0.3, 'hplow');
  // Segmento de daño: se queda un instante y luego baja suave tras la vida real
  {
    const f = Math.max(0, player.hp / player.maxHp);
    if (f >= hpDelay) { hpDelay = f; hpHold = 0; }
    else if (hpHold < 0.45) hpHold += dt;
    else hpDelay += (f - hpDelay) * Math.min(1, dt * 4);
    if (hpDelay - f < 0.002) hpDelay = f;
    setVar(el.hp, '--hd', hpDelay.toFixed(3), 'hdv');
    const cur = Math.ceil(Math.max(0, player.hp)), mx = Math.round(player.maxHp);
    if (last.hpN !== cur) { last.hpN = cur; el.hpNum.textContent = cur; }
    if (last.hpM !== mx) { last.hpM = mx; el.hpMax.textContent = '/' + mx; }
  }
  // Escudo de Cristal (Corazón Inmortal)
  const cs = player.cshield > 0 ? (player.cshield / CSHIELD_MAX).toFixed(3) : '0';
  setVar(el.hp, '--cs', cs, 'csv');
  toggle(el.hp, 'cs', player.cshield > 0, 'cson');
  // Esencia: discreta; aparece unos segundos cuando llega Esencia nueva (o si la tienda está disponible)
  if (last.ess !== player.essence) {
    if (last.ess !== undefined && player.essence > last.ess) {
      essGainN = (essT > 0 ? essGainN : 0) + (player.essence - last.ess);
      el.essGain.textContent = '+' + essGainN;
      el.essGain.classList.remove('go'); void el.essGain.offsetWidth; el.essGain.classList.add('go');
      essT = 2.4;
      pop(el.ess);
    }
    last.ess = player.essence;
    el.essN.textContent = player.essence;
  }
  if (essT > 0) essT -= dt;
  essShow = essT > 0 || !!info.shopOk || !info.inDungeon;
  toggle(el.ess, 'dim', !essShow, 'essDim');
  // Sala actual (píldora compacta bajo la vida)
  toggle(el.wave, 'hidden', !info.inDungeon || !!info.practice || !!info.noRoom, 'waveH');
  // Jefe: la barra roja baja al instante y la "fantasma" blanca la sigue con retraso
  if (info.bossFight) {
    const f = info.bossFrac.toFixed(3);
    if (last.bf !== f) {
      if (last.bf !== undefined && f < last.bf) { el.boss.classList.remove('hit'); void el.boss.offsetWidth; el.boss.classList.add('hit'); }
      last.bf = f; el.boss.style.setProperty('--bh', f);
    }
    bossGhost += (info.bossFrac - bossGhost) * Math.min(1, dt * 2.5);
    if (bossGhost < info.bossFrac) bossGhost = info.bossFrac;
    setVar(el.boss, '--bg', bossGhost.toFixed(3), 'bg');
    toggle(el.boss, 'p2', !!info.bossP2, 'bp2');
    // Barra de Postura (dorada-cristalina): null = oculta
    const ps = info.bossPst == null ? null : info.bossPst.toFixed(3);
    if (last.bps !== ps) { last.bps = ps; setBossPosture(ps == null ? null : +ps); }
    toggle(el.boss, 'stun', !!info.bossStun, 'bstun');
    if (last.bgd !== info.bossGuard) { last.bgd = info.bossGuard; setBossGuard(info.bossGuard || null); }
  } else bossGhost = 1;
  // Combo / Flujo
  {
    const show = combo.n >= COMBO.tiers[0] || performance.now() < comboHold;
    toggle(el.combo, 'hidden', !show, 'cbShow');
    if (show && combo.n) {
      if (last.cbBroke) { last.cbBroke = false; el.combo.classList.remove('broke'); }
      if (last.cbN !== combo.n) {
        last.cbN = combo.n;
        el.comboN.textContent = combo.n;
        pop(el.combo.firstElementChild);
      }
      const tier = comboTier();
      if (last.cbTier !== tier) {
        last.cbTier = tier;
        el.combo.dataset.tier = tier;
        el.comboLbl.textContent = tier === 3 ? '¡PRISMÁTICO!' : tier === 2 ? '¡FLUJO! +50%' : 'COMBO';
      }
      setVar(el.combo, '--ct', (combo.t / COMBO.window).toFixed(3), 'cbT');
    } else if (last.cbN) { last.cbN = 0; last.cbTier = -1; }
  }
  // Dash
  {
    const cd = player.dashCd > 0 ? (player.dashCd / player.dashCdMax).toFixed(2) : '0';
    setVar(el.dash, '--cd', cd, 'dcd');
    // Al terminar la recarga, latido corto del botón
    if (last.dcool && player.dashCd <= 0) { el.dash.classList.remove('ready'); void el.dash.offsetWidth; el.dash.classList.add('ready'); }
    toggle(el.dash, 'cool', player.dashCd > 0, 'dcool');
  }
  // Escudo Prismático: visible solo una vez desbloqueado (arco radial de recarga)
  {
    const S = info.shield;
    toggle(el.shield, 'hidden', !S, 'shH');
    if (S) {
      setVar(el.shield, '--cd', S.cd > 0 ? (S.cd / S.cdMax).toFixed(2) : '0', 'shcd');
      if (last.shcool && S.cd <= 0) { el.shield.classList.remove('ready'); void el.shield.offsetWidth; el.shield.classList.add('ready'); }
      toggle(el.shield, 'cool', S.cd > 0, 'shcool');
      toggle(el.shield, 'on', S.t > 0, 'shon');
    }
  }
  if (info.inDungeon) {
    if (last.wn !== info.wave || last.wbf !== !!info.bossFight) {
      last.wn = info.wave; last.wbf = !!info.bossFight;
      const t = info.bossMode ? 'boss' : info.roomType, ri = ROOM_INFO[t] || { name: '' };
      el.roomN.textContent = info.bossMode ? 'DUELO' : info.waves === '∞' ? `CICLO ${info.cycle + 1}` : `SALA ${info.room + 1}/${info.waves}`;
      el.roomNm.textContent = (ri.name || '').toUpperCase();
      el.wave.dataset.t = t || '';
      el.leftBox.classList.toggle('hidden', info.roomType === 'rest' || !!info.bossFight);
      pop(el.wave);
    }
    if (last.left !== info.remaining) { last.left = info.remaining; el.left.textContent = '× ' + info.remaining; el.leftBox.classList.toggle('zero', !(info.remaining > 0)); }   // sin «× 0» confuso
  }
  toggle(el.enter, 'show', !!info.nearPortal, 'enter');
  if (last.enterBoss !== !!info.nearBoss) {
    last.enterBoss = !!info.nearBoss;
    el.enter.firstElementChild.textContent = info.nearBoss ? '¡ENFRENTAR AL JEFE!' : 'ENTRAR A GRIETA';
    el.enter.classList.toggle('boss', last.enterBoss);
  }
  toggle(el.ess, 'shop', !!info.shopOk, 'shopOk');
  toggle(el.ess, 'locked', !!info.inDungeon, 'shopLock');

  // Medidores de pigmento
  for (const k of PIGMENT_KEYS) {
    const v = Math.round((player.stomach[k] / player.stomachMax) * 100) / 100;
    if (last['v' + k] !== undefined && v > last['v' + k]) pop(el.orbs[k]);
    setVar(el.orbs[k], '--v', v, 'v' + k);
    toggle(el.orbs[k], 'sel', player.current === k, 's' + k);
    toggle(el.orbs[k], 'full', v >= 1, 'f' + k);
    toggle(el.orbs[k], 'empty', player.stomach[k] <= 0, 'e' + k);
  }
  // Cambio de color: micro-pulso 1,15× del orbe + pulso del nuevo color en el aro del disparo
  if (last.cur !== player.current) {
    const was = last.cur;
    last.cur = player.current;
    if (was !== undefined && player.current && el.orbs[player.current]) {
      const o = el.orbs[player.current];
      o.classList.remove('pick'); void o.offsetWidth; o.classList.add('pick');
      el.aim.style.setProperty('--pc', PIGMENTS[player.current]?.color || '#fff');
      el.aim.classList.remove('cpulse'); void el.aim.offsetWidth; el.aim.classList.add('cpulse');
    }
  }

  // Botón de disparo: color e ícono del disparo actual
  const type = player.current && player.stomach[player.current] >= SHOT[player.current].cost ? player.current : 'mint';
  if (last.type !== type) {
    last.type = type;
    el.aim.style.setProperty('--c', SHOT[type].color);
    el.fireIcon.innerHTML = ICONS[type];
    pop(el.fireIcon);
  }

  // Botón Arcoíris
  const cool = player.rbCd > 0 && !beam.active;
  const rdy = player.rainbowReady && !beam.active && !cool;
  toggle(el.rainbow, 'ready', rdy, 'ready');
  toggle(el.rainbow, 'active', beam.active, 'active');
  toggle(el.rainbow, 'cool', cool, 'cool');
  // (Pulido Isaac: sin cartel flotante «¡ARCOÍRIS!»: el botón ya parpadea y brilla al estar listo)
  if (cool) {
    setVar(el.rainbow, '--cd', (player.rbCd / RAINBOW_CD).toFixed(3), 'cd');
    const n = Math.ceil(player.rbCd);
    if (last.cdN !== n) { last.cdN = n; el.rainbowCd.textContent = n; }
  } else if (last.cdN) { last.cdN = 0; el.rainbowCd.textContent = ''; }
  // Anillo del Rayo: el Medidor Prisma llena los 3 tercios en orden (colores equipados de la PALETA)
  for (let i = 0; i < 3; i++) {
    const k = PIGMENT_KEYS[i];
    setVar(el.rainbow, '--p' + i, Math.max(0, Math.min(1, (player.prism || 0) * 3 - i)).toFixed(2), 'p' + i);
    if (last['rc' + i] !== k) { last['rc' + i] = k; el.rainbow.style.setProperty('--c' + i, PIGMENTS[k]?.color || '#5C5677'); }
  }
  if (beam.active) setVar(el.rainbow, '--pt', (beam.t / beam.dur).toFixed(3), 'pt');

  // Joystick de movimiento (px CSS). Fijo: siempre en su esquina, solo la perilla se mueve.
  // Semi-flotante: la base nace bajo el pulgar (input.js) y al soltar vuelve suave a la esquina (tenue).
  const j = input.joy, sc = view.scale, u = view.ui;
  const hx = view.safe.l * sc + view.cssW * 0.15 + 30 * u, hy = view.cssH - view.safe.b * sc - 96 * u;
  setJoyHome(hx, hy);
  const floating = input.moveMode === 'floating';
  if (floating && j.active) { last.jx = j.bx; last.jy = j.by; }
  else if (floating && last.jx != null) {
    const f = 1 - Math.exp(-12 * dt);
    last.jx += (hx - last.jx) * f; last.jy += (hy - last.jy) * f;
    if (Math.hypot(hx - last.jx, hy - last.jy) < 0.5) { last.jx = hx; last.jy = hy; }
  } else { last.jx = hx; last.jy = hy; }
  const bx = last.jx, by = last.jy;
  let kx = 0, ky = 0;
  if (j.active) {
    if (!floating) { j.bx = bx; j.by = by; }   // fijo: por si la pantalla giró o cambió de tamaño con el dedo puesto
    kx = j.kx - j.bx; ky = j.ky - j.by;
    const R = TUNING.joyRadius * u, d = Math.hypot(kx, ky);
    if (d > R) { kx *= R / d; ky *= R / d; }   // la perilla no sale del aro
  }
  const tf = `translate(${bx.toFixed(1)}px,${by.toFixed(1)}px)`;
  if (last.joy !== tf) { last.joy = tf; el.joy.style.transform = tf; }
  const kf = `translate(${kx.toFixed(1)}px,${ky.toFixed(1)}px)`;
  if (last.knob !== kf) { last.knob = kf; el.knob.style.transform = kf; }
  toggle(el.joy, 'active', j.active, 'joyA');
  // Cruceta fija (si está elegida en Ajustes): mismo sitio que el joystick en reposo
  if (input.pad === 'dpad') {
    const dx = view.safe.l * sc + view.cssW * 0.15 + 30 * u, dy = view.cssH - view.safe.b * sc - 96 * u;
    const df = `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px)`;
    if (last.dpad !== df) {
      last.dpad = df; el.dpad.style.transform = df;
      const size = Math.min(141, Math.max(132, 137 * u));   // 132–141 px totales (+14 %) (todo el dibujo de la cruceta está en --u)
      el.dpad.style.setProperty('--u', (size / 132).toFixed(4) + 'px');
      setDpadHome(dx, dy, size / 2);
    }
    if (last.dir8 !== input.dir8) {
      last.dir8 = input.dir8;
      const k = input.dir8;
      // 0 = derecha, sentido horario: cada dirección enciende 1 brazo (cardinal) o 2 (diagonal)
      const on = { r: k === 7 || k === 0 || k === 1, d: k >= 1 && k <= 3, l: k >= 3 && k <= 5, u: k >= 5 && k <= 7 };
      for (const a of ['u', 'r', 'd', 'l']) el.dpad.querySelector('.' + a).classList.toggle('on', on[a]);
      el.dpad.classList.toggle('active', k >= 0);
    }
  }

  // Stick de disparo: si nace lejos de su sitio (toque libre en la mitad derecha) se desplaza ahí
  syncAimHome();
  const a = input.aim;
  let ox = 0, oy = 0, ax = 0, ay = 0;
  if (a.active) { ox = a.bx - last.aimHX; oy = a.by - last.aimHY; ax = a.kx - a.bx; ay = a.ky - a.by; }
  const af = `translate(${ox.toFixed(1)}px,${oy.toFixed(1)}px)`;
  if (last.aimT !== af) { last.aimT = af; el.aim.style.transform = af; }
  const akf = `translate(${ax.toFixed(1)}px,${ay.toFixed(1)}px)`;
  if (last.aimK !== akf) { last.aimK = akf; el.fire.style.transform = akf; }
  toggle(el.aim, 'active', a.active, 'aimA');
  toggle(el.aim, 'manual', a.active && a.manual, 'aimM');

  if (DEBUG) {
    fpsT -= dt;
    if (fpsT <= 0) { fpsT = 0.5; el.fps.textContent = `${fps.toFixed(0)} FPS · DPR ${view.dpr}`; }
  }
}

// ---------- Bendición Prisma: 3 cartas lado a lado ----------
// cards: [{ id, name, icon, c, desc(lv) }], lv(id) → nivel actual. onPick(id) al elegir.
let blessKeys = null;
// o: { rerolls, onReroll } — onReroll() devuelve { cards, left } o null si ya no se puede cambiar
export function showBlessings(cards, lv, onPick, o = {}) {
  const B = el.bless, box = B.querySelector('.cards'), rr = B.querySelector('.reroll'), sk = B.querySelector('.skip');
  let done = false, btns = [];
  const render = (list) => {
    box.innerHTML = list.map((c, i) => {
      if (isEvo(c.id)) return `<button class="card candy evo" type="button" data-id="${c.id}" style="--c:${c.c};--i:${i}">
        <span class="rar">★ EVOLUCIÓN ★</span>
        <span class="art">${imgOr(CARD_IMG[c.id], `<span class="ico">${ic(c.icon)}</span>`, 'pic')}</span>
        <span class="nm">${c.name}</span>
        <span class="ds">${c.desc()}</span>
        <span class="req">${c.req}</span>
        <span class="evn">Evoluciones ${runEvoCount()}/${MAX_RUN_EVOS} → ${runEvoCount() + 1}/${MAX_RUN_EVOS}</span>
        <span class="spark s1"></span><span class="spark s2"></span><span class="spark s3"></span>
      </button>`;
      if (c.ultra) return `<button class="card candy r-ultra" type="button" data-id="${c.id}" style="--c:${c.c};--i:${i}">
        <span class="rar">ULTRA RARA</span>
        <span class="up new">SOLO ABISMO</span>
        <span class="art">${imgOr(CARD_IMG[c.id], `<span class="ico">${ic(c.icon)}</span>`, 'pic')}</span>
        <span class="nm">${c.name}</span>
        <span class="ds">${c.desc(1)}</span>
      </button>`;
      const n = lv(c.id) + 1, rar = rarityOf(c.id);
      return `<button class="card candy r-${rar}${n > 1 ? ' lvup lv' + n : ''}" type="button" data-id="${c.id}" style="--c:${c.c};--i:${i}">
        <span class="rar">${RARITY[rar].name.toUpperCase()}</span>
        ${n > 1 ? `<span class="up">NV ${n - 1} → ${n}</span>` : '<span class="up new">¡NUEVA!</span>'}
        <span class="art">${imgOr(CARD_IMG[c.id], `<span class="ico">${ic(c.icon)}</span>`, 'pic')}</span>
        <span class="nm">${c.name}</span>
        <span class="ds">${c.desc(n)}</span>
        <span class="dots">${Array.from({ length: cardMax(c.id) }, (_, k) => `<i class="${k < n ? 'on' : ''}"></i>`).join('')}</span>
        ${rar === 'epic' || rar === 'ultra' ? '<span class="spark s1"></span><span class="spark s2"></span><span class="spark s3"></span>' : ''}
      </button>`;
    }).join('');
    btns = [...box.querySelectorAll('.card')];
    btns.forEach((b) => { b.onclick = () => { if (!B.classList.contains('arming')) pick(b.dataset.id, b); }; });
    // Evita elegir por accidente con el dedo que venía disparando: las cartas se activan tras 0.45 s
    B.classList.add('arming');
    setTimeout(() => B.classList.remove('arming'), 450);
    sfxCards();
    if (list.some((c) => isEvo(c.id))) setTimeout(sfxEvolution, 120);   // ¡Evolución disponible!
  };
  const paintReroll = (left) => {
    rr.querySelector('b').textContent = left;
    rr.disabled = !o.onReroll || left <= 0;
    // Dado Extra (anuncio con recompensa / VIP): aparece cuando se acabaron los cambios
    const ad = !!o.adReroll && o.adReroll.ready() && left <= 0;
    rr.classList.toggle('hidden', !o.onReroll || ad);
    adButton(B, ad && { label: o.adReroll.label, icon: o.adReroll.icon, onClaim: async () => {
      if (done) return false;
      const res = await o.adReroll.onClaim();
      if (!res || done) return false;
      render(res.cards);
      paintReroll(res.left);
      return true;
    } });
  };
  const pick = (id, btn) => {
    if (done) return;
    done = true;
    sfxPick();
    btn.classList.add('chosen');
    for (const b of btns) if (b !== btn) b.classList.add('gone');
    removeEventListener('keydown', blessKeys);
    setTimeout(() => { B.classList.add('hidden'); onPick(id); }, 520);
  };
  // SALTAR (+Esencia): siempre visible si quien abre el selector lo ofrece
  sk.classList.toggle('hidden', !o.onSkip);
  sk.querySelector('b').textContent = `+${o.skip | 0} ESENCIA`;
  sk.onclick = () => {
    if (done || B.classList.contains('arming') || !o.onSkip) return;
    done = true;
    sfxPick();
    for (const b of btns) b.classList.add('gone');
    removeEventListener('keydown', blessKeys);
    setTimeout(() => { B.classList.add('hidden'); o.onSkip(); }, 380);
  };
  rr.onclick = () => {
    if (done || B.classList.contains('arming')) return;
    const res = o.onReroll?.();
    if (!res) { rr.classList.remove('no'); void rr.offsetWidth; rr.classList.add('no'); return; }
    render(res.cards);
    paintReroll(res.left);
  };
  B.classList.remove('swap');
  B.querySelector('.slots').textContent = o.slots ? ` · CARTAS ${o.slots.used}/${o.slots.max}` : '';
  render(cards);
  paintReroll(o.rerolls ?? 0);
  B.classList.remove('hidden');
  blessKeys = (e) => { const i = ['Digit1', 'Digit2', 'Digit3', 'Numpad1', 'Numpad2', 'Numpad3'].indexOf(e.code) % 3; if (i >= 0 && btns[i] && !B.classList.contains('arming')) pick(btns[i].dataset.id, btns[i]); if (e.code === 'KeyR') rr.click(); };
  addEventListener('keydown', blessKeys);
}
// Ranuras llenas (Parche de Balance): toca una carta tuya para reemplazarla (devuelve Esencia por nivel)
// o descarta la nueva por Esencia. Reusa el panel de Bendición con la clase .swap.
export function showSlotSwap(card, owned, lv, o, onChoice) {
  const B = el.bless, box = B.querySelector('.cards'), rr = B.querySelector('.reroll');
  const kick = B.querySelector('.kick'), title = B.querySelector('.title'), hint = B.querySelector('.hint');
  const prev = { kick: kick.innerHTML, title: title.textContent, hint: hint.textContent, rr: rr.innerHTML };
  let done = false;
  B.classList.add('swap');
  B.querySelector('.skip').classList.add('hidden');   // aquí «Descartar nueva» ya es la salida por Esencia
  kick.innerHTML = `RANURAS LLENAS · CARTAS ${o.used}/${o.max}`;
  title.textContent = `¿DÓNDE VA ${card.name.toUpperCase()}?`;
  hint.textContent = 'Toca una carta para reemplazarla';
  box.innerHTML = owned.map((c, i) => {
    const l = lv(c.id), rar = rarityOf(c.id);
    return `<button class="card candy mini r-${rar}" type="button" data-id="${c.id}" style="--c:${c.c};--i:${i}">
      <span class="rar">${RARITY[rar].name.toUpperCase()} · NV ${l}</span>
      <span class="art">${imgOr(CARD_IMG[c.id], `<span class="ico">${ic(c.icon)}</span>`, 'pic')}</span>
      <span class="nm">${c.name}</span>
      <span class="up">REEMPLAZAR · +${o.refund * l} ESENCIA</span>
    </button>`;
  }).join('');
  rr.disabled = false; rr.classList.remove('hidden');
  rr.innerHTML = `DESCARTAR NUEVA · +${o.discard} ESENCIA`;
  const finish = (id) => {
    if (done) return;
    done = true;
    sfxPick();
    setTimeout(() => {
      B.classList.add('hidden'); B.classList.remove('swap');
      kick.innerHTML = prev.kick; title.textContent = prev.title; hint.textContent = prev.hint; rr.innerHTML = prev.rr;
      onChoice(id);
    }, 260);
  };
  for (const b of box.querySelectorAll('.card')) b.onclick = () => { if (!B.classList.contains('arming')) finish(b.dataset.id); };
  rr.onclick = () => { if (!B.classList.contains('arming')) finish(null); };
  B.classList.add('arming');
  setTimeout(() => B.classList.remove('arming'), 450);
  B.classList.remove('hidden');
}
export const blessShown = () => !!el.bless && !el.bless.classList.contains('hidden');
export function hideBlessings() {
  if (!el.bless) return;
  el.bless.classList.add('hidden');
  if (blessKeys) removeEventListener('keydown', blessKeys);
}

// Contador compacto de cartas activas (esquina superior derecha): las 3 más recientes + «×N».
// El detalle completo (nombre y nivel de cada una) vive en la Pausa.
let perksSig = '', perksList = [];
export function setPerks(list) {
  const sig = list.map((p) => p.id + p.lv).join();
  if (sig === perksSig) return;
  perksSig = sig; perksList = list.slice();
  const show = list.slice(-3);
  el.root.querySelector('#perks').innerHTML = list.length ? `<span class="pkn">${svgIcon('card')}<b>${list.length}</b></span>` + show.map((p) => `<span class="pk candy${p.evo ? ' evo' : ''}" style="--c:${p.c}" title="${p.name}">${imgOr(CARD_IMG[p.id], ic(p.icon), 'pki')}${p.lv > 1 && !p.evo ? `<b>${p.lv}</b>` : ''}</span>`).join('') : '';
}
