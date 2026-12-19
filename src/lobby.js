// Santuario (Lobby vivo, horizontal): pradera animada en Canvas con Kromi sobre su pedestal + interfaz DOM caramelo
// (barra superior delgada, columna de accesos a la izquierda, Kromi al centro, modos + JUGAR abajo a la derecha,
// Vestidor partido en 2, Misiones panorámicas, Ajustes).
// El mundo queda en pausa mientras el Santuario está abierto (solo se dibuja esta escena).
import { moveSegHtml, bindMoveSeg, paintMoveSeg } from './settings.js';
import { svgIcon } from './ui/icons.js';
import { view } from './canvas.js';
import { COLORS, RAINBOW, OUTLINE_W, VERSION_LABEL } from './config.js';
import { TAU, rand, clamp } from './utils/math.js';
import { sprites, grassTile, GRASS_TILE_SIZE, ESSENCE_URL, spriteUrl, imgOr, SEASON_IMG, hasFluid, aspectSrc, UI_ICON } from './assets.js';
import { drawKromi, makeKromiState, kromiBaseY } from './render/kromi.js';
import { animate } from './animator.js';
import { OUT, floorShadow } from './render/toon.js';
import { burst, sparkles, updateParticles, drawParticles, clearFx, haptic } from './fx.js';
import { sfxTap, sfxJoy, sfxDeny, sfxFanfare, sfxCoin, setMusicOn, setSfxOn } from './audio.js';
import { save, writeSave, resetSave } from './storage.js';
import { levelInfo, msToMidnight } from './progress.js';
import { ensureToday, missionCat, missionText, missionReward, missionDone, claimMission, bonusReady, claimBonus, claimableCount, bonusEss } from './missions.js';
import { costumeById, trailById, setPreview, clearPreview, owned, equipped, locked, price, gemPrice, buy, buyWithGems, equip, goalProgress, freshCostumes, seeCostumes, seasonLock, lockHint, shownCostume, shownTrail } from './customization.js';
import { COSTUMES, TRAILS, RARITY, trailIcon } from './data/costumes.js';
import { dropByTrail, ANOMALIA, SEAL_IMG } from './data/bossDrops.js';
import { dropCount, dropReady, dropLabel, claimBossReward } from './bossDrops.js';
import { makeTrail, updateTrail, drawTrail, clearTrail } from './trails.js';
import { mythicAmbient } from './aspectFx.js';
import { UPGRADE_IDS, nextCost } from './upgrades.js';
import { openShop, closeShop } from './shop.js';
import { openCodex } from './codex.js';
import { showToast } from './hud.js';
import { exportCode, checkCode, importCode, copyText } from './backup.js';
import { updateSanctuary, drawSanctuary, tapSanctuary, checkRescues } from './sanctuary.js';
import { BUDDIES, equipBuddy, equipped as buddyEquipped, equippable, buddyImg } from './companions.js';
import { openBuddyPicker } from './ui/buddyPicker.js';
import { VORTEX } from './ui/matIcons.js';
import { unlockGuide } from './unlockGuide.js';
import { buildSeasonSheet, renderSeason, openSeason } from './season.js';
import { claimableCount as seasonClaimable } from './seasonpass.js';
import { openGemShop } from './gemshop.js';
import { rankInfo } from './ranks.js';
import { EDITION_LABEL, NEXT_WORLD } from './data/seasons.js';
import { founderBadge, betaLogout, betaDeleteAccount, betaChangePassword } from './ui/betaGateUI.js';
import { openFeedback } from './ui/feedbackUI.js';
import { founderLobbyNode } from './ui/founderUI.js';
import { openProfile } from './ui/profileUI.js';
import { beta } from './firebase/betaShared.js';
import { devSlot } from './devHooks.js';
import { openWorldMap, closeWorldMap } from './worldMap.js';
import { STAGES, stageById, stageMode } from './data/stages.js';
import { MASTERY_LV, MASTERY_WORLDS, worldOfMode, stars, maxLevel, selLevel, setLevel, nextMilestone, nightmareOpen } from './mastery.js';

// Ícono de Esencia con respaldo (moneda CSS) si la imagen falta
const ESS_IMG = `<img src="${ESSENCE_URL}" alt="" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'coin-fb'}))">`;
// (las url() en variables CSS se resuelven contra la hoja de estilos: por eso van absolutas)
// Medidas de la interfaz en unidades --u (deben coincidir con lobby.css)
const TOP_H = 52, SIDE_W = 84, HOME_W = 312;

// ---------- Modos de juego ----------
// v1.0 Campaña Parte 2: AVENTURA abre el Mapa Vivo de Cromalia (9 etapas). Los modos de mundo siguen
// existiendo (card: false) para el mapa y el panel DEV, pero ya no tienen tarjeta propia.
const MODES = [
  { id: 'adventure', name: 'AVENTURA', desc: 'Mapa de Cromalia · 9 etapas', img: 'adventure/map_boss_node.webp', bg: 'tile-grass.webp', c: '#57D9A3' },
  { id: 'explore', name: 'PRADERA LIBRE', desc: 'Explora y purifica Grietas', img: 'crystal-cyan.webp', bg: 'tile-stone.webp', c: '#FF9F43' },
  { id: 'assault', name: 'ASALTO RÁPIDO', desc: 'Incursión · 7 salas', img: 'enemy-gotero.webp', bg: 'tile-stone.webp', c: '#FF9F43', card: false },
  { id: 'boss', name: 'JEFE: TINTERO', desc: 'El Tintero Mayor', img: 'boss-tintero.webp', c: '#9B5DE5', card: false,
    lock: () => (save.purified.length < 2 ? 'Purifica las 2 Grietas' : '') },
  { id: 'abyss', name: 'ABISMO INFINITO', desc: '', img: 'portal-grieta.webp', c: '#3B2D54',
    lock: () => (!save.boss ? 'Vence al Tintero Mayor' : '') },
  // Mundo 2: incursión de 7 salas (Ajustes › "Probar Mundo 2" lo abre sin vencer al Tintero)
  { id: 'garden', name: 'JARDÍN DE CRISTAL', desc: 'Mundo 2 · 7 salas', img: 'prop-crystal.webp', bg: 'tile-crystal.webp', c: '#8E7CE0', card: false,
    lock: () => (!save.boss && !save.tryW2 ? 'Vence a El Tintero Mayor' : '') },
  // v1.0 — Mundo 3: Fortaleza de Obsidiana (se abre al vencer a la Reina, o con el panel DEV en local)
  { id: 'fortress', name: 'FORTALEZA DE OBSIDIANA', desc: 'Mundo 3 · 7 salas', img: 'season/rank_1_aprendiz.webp', c: '#2B2140', card: false,
    lock: () => (!save.reina && !save.tryW3 ? 'Vence a La Reina de Cristal' : '') },
];
const modeLock = (m) => m.lock?.() || '';
const W2_REQ = 'Completa Pradera Prisma derrotando a El Tintero Mayor';

// v3.8 — Próxima Meta: el siguiente objetivo claro, con botón directo al modo que lo cumple
function nextGoal() {
  // Campaña: la siguiente etapa sin completar del Mapa de Cromalia
  const S = STAGES.find((x) => !save.stages.includes(x.id));
  if (S) {
    const boss = S.plan[S.plan.length - 1] === 'boss';
    return { tag: `PRÓXIMA META · MUNDO ${S.world}`, txt: `Etapa ${S.id} · ${S.name}`, sub: boss ? `Vence a ${S.boss}` : S.info, mode: 'adventure', stage: S.id, go: 'IR AL MAPA' };
  }
  const ms = nextMilestone();
  const star = (w, l) => stars(w) < l && { tag: 'MAESTRÍA', txt: `Consigue ${MASTERY_LV[l].stars} en ${MASTERY_WORLDS[w].name}`, sub: `Vence a ${MASTERY_WORLDS[w].boss} con ${MASTERY_LV[l].stars} · ${MASTERY_LV[l].txt}`, mode: MASTERY_WORLDS[w].win, lvl: l, go: 'JUGAR' };
  return star('pradera', 2) || star('jardin', 2) || star('fortaleza', 2)
    || (ms && { tag: 'HITO DEL ABISMO', txt: `Alcanza la oleada ${ms.wave} del Abismo`, sub: `Récord ${save.abyssBest} · +${ms.ess} Esencia · +${ms.gems} Gemas Beta`, mode: 'abyss', go: 'IR AL ABISMO' })
    || star('pradera', 3) || star('jardin', 3) || star('fortaleza', 3)
    || { tag: 'PRÓXIMA META', txt: '¡Cromalia está a salvo!', sub: 'Sube de Rango en el Abismo y repite con ★★★', mode: 'abyss', go: 'JUGAR' };
}

// ---------- Íconos SVG (contorno grueso, colores planos) ----------
const O = COLORS.outline;
const SVG = {
  flame: `<svg viewBox="-20 -24 40 46"><path d="M0-20C6-10 14-6 14 6A14 14 0 0 1-14 6C-14-2-8-6-6-14C-4-8-2-6 0-6C2-10 1-15 0-20Z" fill="#FF9F43" stroke="${O}" stroke-width="3.5" stroke-linejoin="round"/><path d="M0-2C4 3 7 5 7 9A7 7 0 0 1-7 9C-7 5-3 3 0-2Z" fill="#FFD23F"/></svg>`,
  gear: `<svg viewBox="-20 -20 40 40"><path d="M-3-17H3L4-12L8-10L12-13L16-9L13-5L15-1L19 0V5L14 6L12 10L15 14L11 18L7 15L3 17L2 21H-3L-4 17L-8 15L-12 18L-16 14L-13 10L-15 6L-19 5V0L-15-1L-13-5L-16-9L-12-13L-8-10L-4-12Z" transform="scale(.9) translate(0 -2)" fill="#fff" stroke="${O}" stroke-width="3.5" stroke-linejoin="round"/><circle cx="0" cy="0" r="5.5" fill="#9B5DE5" stroke="${O}" stroke-width="3"/></svg>`,
  book: `<svg viewBox="-22 -20 44 40"><path d="M0-12C-6-16-14-16-19-13V15C-14 12-6 12 0 16C6 12 14 12 19 15V-13C14-16 6-16 0-12Z" fill="#FFF3C4" stroke="${O}" stroke-width="3.5" stroke-linejoin="round"/><path d="M0-12V16" stroke="${O}" stroke-width="3"/><path d="M-14-6H-5M-14 0H-5M5-6H14M5 0H11" stroke="#9B5DE5" stroke-width="2.6" stroke-linecap="round"/></svg>`,
  home: `<svg viewBox="-20 -20 40 40"><path d="M-15 0L0-15L15 0V15H5V5H-5V15H-15Z" fill="#57D9A3" stroke="${O}" stroke-width="3.5" stroke-linejoin="round"/><path d="M-3-6A3 3 0 0 1 3-6" stroke="#fff" stroke-width="3" fill="none"/></svg>`,
  shirt: `<svg viewBox="-20 -20 40 40"><path d="M-6-15C-4-11 4-11 6-15L17-9L12 0L8-2V15H-8V-2L-12 0L-17-9Z" fill="#FF6B81" stroke="${O}" stroke-width="3.5" stroke-linejoin="round"/><circle cx="0" cy="4" r="3.5" fill="#FFD23F" stroke="${O}" stroke-width="2.5"/></svg>`,
  up: `<svg viewBox="-20 -20 40 40"><path d="M0-17L15 0H6V15H-6V0H-15Z" fill="#FFD23F" stroke="${O}" stroke-width="3.5" stroke-linejoin="round"/><path d="M-2-8L4-8" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>`,
  scroll: `<svg viewBox="-20 -20 40 40"><rect x="-13" y="-15" width="26" height="30" rx="4" fill="#29C5F6" stroke="${O}" stroke-width="3.5"/><path d="M-7-6L-4-3L1-9M-7 5L-4 8L1 2" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M4-5H8M4 6H8" stroke="${O}" stroke-width="3" stroke-linecap="round"/></svg>`,
  lock: `<svg viewBox="-20 -20 40 40"><path d="M-8-3V-8A8 8 0 0 1 8-8V-3" fill="none" stroke="${O}" stroke-width="5"/><path d="M-8-3V-8A8 8 0 0 1 8-8V-3" fill="none" stroke="#C9C3DA" stroke-width="2"/><rect x="-12" y="-4" width="24" height="19" rx="4" fill="#FFD23F" stroke="${O}" stroke-width="3.5"/><circle cx="0" cy="5" r="2.6" fill="${O}"/></svg>`,
  check: `<svg viewBox="-20 -20 40 40"><path d="M-11 0L-3 8L12-9" fill="none" stroke="${O}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path d="M-11 0L-3 8L12-9" fill="none" stroke="#57D9A3" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  none: `<svg viewBox="-20 -20 40 40"><circle r="13" fill="#fff" stroke="${O}" stroke-width="3.5"/><path d="M-9 9L9-9" stroke="#FF4D6D" stroke-width="4" stroke-linecap="round"/></svg>`,
};
const MISSION_ICON = { kill: 'swords', crystal: 'gem', beam: 'rainbow', arena: 'flag', clean: 'brush', brute: 'fist', essence: 'sparkle', react: 'flask', shield: 'shield' };   // ui/icons.js
// v1.0 · Íconos ilustrados por categoría (ui-icons/, hoja ui-missions-icons); si faltan, quedan los de siempre
const missionIcon = (m) => { const c = missionCat(m), fb = svgIcon(MISSION_ICON[m.kind] || 'star'); return c ? imgOr(UI_ICON[c], fb) : fb; };

// Columna vertical de accesos (izquierda). Tocar el acceso abierto vuelve al Santuario.
const TABS = [
  { id: 'season', name: 'TEMPORADA', icon: imgOr(SEASON_IMG.shield, svgIcon('shield')) },
  { id: 'wardrobe', name: 'VESTIDOR', icon: imgOr(UI_ICON.wardrobe, SVG.shirt) },
  { id: 'upgrades', name: 'MEJORAS', icon: imgOr(UI_ICON.upgrades, SVG.up) },
  { id: 'missions', name: 'MISIONES', icon: imgOr(UI_ICON.missions, SVG.scroll) },
  { id: 'codex', name: 'CÓDICE', icon: imgOr(UI_ICON.codex, SVG.book) },
];

// ---------- Estado ----------
const L = {
  open: false, tab: 'home', mode: 'adventure', t: 0,
  kromi: makeKromiState({ r: 58, lookY: 0.2, facing: 1 }),
  z: 0, vz: 0, k: 1, base: 0, stageY: -1, sx: 0, turnT: 5, timerT: 0,
  wkind: 'set', sel: { set: 'none', trail: '' }, fresh: [], freshT: [], sure: '',
};
let hooks = {}, player = null, root = null;
const el = {};
const motes = [];

export function initLobby(o) {
  hooks = o;
  player = o.player;
  for (let i = 0; i < 26; i++) motes.push({ x: Math.random(), y: Math.random(), s: rand(2.2, 5.5), sp: rand(10, 26), ph: rand(0, TAU), c: RAINBOW[i % RAINBOW.length], star: i % 5 === 0 });
  build();
  o.canvas.addEventListener('pointerdown', onCanvasTap);
}

// ---------- DOM ----------
function build() {
  root = document.createElement('div');
  root.id = 'lobby';
  root.className = 'hidden';
  root.innerHTML = `
    <div class="lb-top">
      <button class="lv candy" type="button" aria-label="Perfil de Pintor">
        <span class="badge"><small>NV</small><b>1</b><span class="crown">${imgOr(SEASON_IMG.crown, svgIcon('crown'))}</span></span>
        <span class="info"><small>NIVEL DE PINTOR</small><span class="xpbar"><i></i></span><em>0 / 150 XP</em></span>
        <span class="pfi" aria-hidden="true">${svgIcon('chevR')}<small>PERFIL</small></span>
      </button>
      <button class="rank candy" type="button" aria-label="Medalla de Rango"><img alt="" src=""><b></b></button>
      <button class="streak candy" type="button" aria-label="Racha diaria">${SVG.flame}<b>1</b></button>
      <div class="ess candy">${ESS_IMG}<b>0</b></div>
      <button class="gems candy" type="button" aria-label="Gemas Prisma">${imgOr(SEASON_IMG.gem, svgIcon('gem'))}<b>0</b><i class="plus">+</i></button>
      <button class="fbk candy" type="button" aria-label="Reportar Bug / Opinión">${svgIcon('bug')}</button>
      <button class="gear candy" type="button" aria-label="Ajustes">${SVG.gear}</button>
    </div>
    <nav class="lb-nav lb-side">
      ${TABS.map((t) => `<button class="tab candy" type="button" data-tab="${t.id}"><span class="ic">${t.icon}</span><span class="nm">${t.name}</span><i class="dot"></i></button>`).join('')}
    </nav>
    <div class="lb-home">
      <button class="lz-ch candy hidden" type="button" aria-label="Desafío Secreto: Lienzo Cero (Probada Beta)"><span class="lzi">${imgOr(SEAL_IMG, svgIcon('seal'))}</span><span class="lzt"><b>Desafío Secreto: Lienzo Cero</b><small>(Probada Beta)</small></span>${svgIcon('chevR', null, 'chev')}</button>
      <div class="modes">
        ${MODES.filter((m) => m.card !== false).map((m) => `
          <button class="mode candy" type="button" data-m="${m.id}" style="--c:${m.c};${m.bg ? `--bg:url('${new URL(spriteUrl(m.bg), location.href).href}')` : ''}">
            <span class="pic">${m.id === 'abyss' ? VORTEX : `<img src="${spriteUrl(m.img)}" alt="" onerror="this.remove()">`}</span>
            <b>${m.name}</b><span class="d">${m.desc}</span>
            <span class="lockv">${SVG.lock}<span class="why"></span></span>
          </button>`).join('')}
      </div>
      <div class="mast hidden"><span class="ml">MAESTRÍA</span>${[1, 2, 3, 4].map((l) => `<button class="mst" type="button" data-l="${l}">${MASTERY_LV[l].stars}</button>`).join('')}<span class="mt"></span></div>
      <button class="play btn-big candy" type="button"><span>JUGAR</span><small>Aventura</small></button>
    </div>
    <div class="lb-goal candy"><div class="gi"><small></small><b></b><span></span></div><button class="go candy" type="button"></button></div>
    <div class="sheet candy wardrobe hidden">
      <div class="sh-head"><b class="toon-text">VESTIDOR</b><div class="seg candy"><button type="button" data-k="set">ASPECTOS</button><button type="button" data-k="trail">${imgOr(UI_ICON.trails, '', 'segic')}ESTELAS</button></div><div class="bal">${ESS_IMG}<b>0</b></div><button class="x candy" type="button" aria-label="Cerrar">✕</button></div>
      <div class="grid scroll"></div>
      <div class="pas"><b>PASIVA</b><span></span></div>
      <button class="act btn-big candy" type="button"><span>EQUIPADO</span></button>
    </div>
    <div class="sheet candy missions hidden">
      <div class="sh-head"><b class="toon-text">MISIONES DIARIAS</b><span class="timer"></span><button class="x candy" type="button" aria-label="Cerrar">✕</button></div>
      <div class="cols">
        <div class="mlist scroll"></div>
        <div class="bonus candy">
          <img src="${spriteUrl('prop-chest.webp')}" alt="" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'chest-fb'}))">
          <div class="bi"><b>COFRE DIARIO</b><span class="bt"></span><span class="pips"><i></i><i></i><i></i></span></div>
          <button class="open candy" type="button">${ESS_IMG}<b>+${bonusEss()}</b></button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(root);
  root.addEventListener('pointerdown', (e) => { if (e.target !== root) e.stopPropagation(); });
  // Beta Cerrada: @usuario + insignia de Fundador y acceso al feedback (solo en la pestaña de inicio)
  el.beta = founderBadge(() => openFeedback({ contexto: 'Otro' }));
  el.founder = founderLobbyNode();   // Beta Final: banner de vinculación + Bóveda de Fundadores
  el.beta.appendChild(el.founder);
  el.beta.classList.add('off-home');   // se queda montado (refresca/sincroniza la Bóveda) pero ya no tapa el pedestal
  root.appendChild(el.beta);
  // TEMPORADA (Pase de Batalla): hoja panorámica propia (season.js)
  el.season = buildSeasonSheet(root, {
    player,
    close: () => setTab('home'),
    refresh: () => refreshLobby(),
    openGems: () => openGems(),
    celebrate: () => { hop(true); sparkAround(null, 30); },
    preview: (id) => { L.wkind = 'set'; setTab('wardrobe'); selectItem(id); },
  });

  el.lvBadge = root.querySelector('.lv .badge b');
  el.xpFill = root.querySelector('.lv .xpbar i');
  el.xpTxt = root.querySelector('.lv em');
  el.streak = root.querySelector('.streak b');
  el.ess = root.querySelector('.lb-top .ess b');
  el.gems = root.querySelector('.lb-top .gems b');
  el.rank = root.querySelector('.lb-top .rank');
  el.lv = root.querySelector('.lb-top .lv');
  root.querySelector('.lb-top .gems').onclick = () => { sfxTap(); openGems(); };
  el.rank.onclick = () => {
    sfxTap();
    const R = rankInfo();
    showToast(`@medal RANGO ${R.roman} · ${R.name.toUpperCase()}`, R.next ? `${R.pts} Puntos de Rango · ${R.next.min - R.pts} para ${R.next.name}. Suma con salas, jefes y oleadas del Abismo.` : `${R.pts} Puntos de Rango · ¡el rango más alto de Cromalia!`, 3.2);
  };
  el.essBox = root.querySelector('.lb-top .ess');
  el.play = root.querySelector('.play');
  el.playSub = el.play.querySelector('small');
  el.home = root.querySelector('.lb-home');
  el.wardrobe = root.querySelector('.sheet.wardrobe');
  el.missions = root.querySelector('.sheet.missions');
  el.tabs = {};
  for (const b of root.querySelectorAll('.lb-nav .tab')) {
    el.tabs[b.dataset.tab] = b;
    b.onclick = () => {
      sfxTap();
      const id = b.dataset.tab;
      if (id === 'codex') { openCodex(() => { if (L.open) refreshLobby(); }); return; }
      setTab(L.tab === id ? 'home' : id);
    };
  }
  for (const x of root.querySelectorAll('.sheet .x')) x.onclick = () => { sfxTap(); setTab('home'); };
  // Jefe Secreto (Probada Beta): visible tras vencer a Lord Monocromo (3-3). No toca los 9 nodos del Mapa.
  el.lzch = root.querySelector('.lz-ch');
  el.lzch.onclick = () => {
    if (!L.open || !save.monocromo) return;
    sfxTap(); haptic(12); hop(true);
    const p = L.kromi;
    hooks.onPlay?.('lienzo', { x: p.x * view.scale, y: (kromiBaseY(p) - 50 * L.k) * view.scale });
  };
  el.modes = {};
  for (const b of root.querySelectorAll('.mode')) { el.modes[b.dataset.m] = b; b.onclick = () => pickMode(b.dataset.m); }
  // Maestría ★/★★/★★★ del mundo del modo elegido
  el.mast = root.querySelector('.lb-home .mast');
  for (const b of el.mast.querySelectorAll('.mst')) b.onclick = () => {
    const w = worldOfMode(L.mode), l = +b.dataset.l;
    if (!w) return;
    if (!setLevel(w, l)) {
      sfxDeny();
      showToast('@lock MAESTRÍA ' + MASTERY_LV[l].stars, `Vence a ${MASTERY_WORLDS[w].boss} con ${MASTERY_LV[l - 1].stars} para abrir este nivel.`, 2.6);
      return;
    }
    sfxTap(); refreshLobby();
  };
  // Próxima Meta
  el.goal = root.querySelector('.lb-goal');
  el.goal.querySelector('.go').onclick = () => {
    const G = nextGoal(), m = MODES.find((x) => x.id === G.mode);
    if (modeLock(m)) { pickMode(G.mode); return; }
    sfxTap();
    if (G.lvl) setLevel(worldOfMode(G.mode), G.lvl);
    if (G.stage) { L.mode = 'adventure'; refreshLobby(); openMap({ select: G.stage }); return; }
    L.mode = G.mode;
    refreshLobby();
    play();
  };

  el.play.onclick = play;
  root.querySelector('.gear').onclick = () => { sfxTap(); openSettings(); };
  // Beta · Perfil de Pintor: @usuario, Bóveda de Fundadores y vinculación viven ahí (el pedestal queda libre)
  root.querySelector('.lv').onclick = () => { sfxTap(); openProfile({ onClose: refreshLobby }); };
  root.querySelector('.fbk').onclick = () => { sfxTap(); openFeedback({ contexto: 'Otro' }); };
  root.querySelector('.streak').onclick = () => {
    sfxTap();
    const n = save.streak.count;
    showToast('RACHA DIARIA', `${n} ${n === 1 ? 'día' : 'días'} seguidos pintando Cromalia. ¡Vuelve mañana para sumar!`, 3);
  };
  for (const b of el.wardrobe.querySelectorAll('.seg button')) b.onclick = () => { sfxTap(); L.wkind = b.dataset.k; L.anomSel = false; renderWardrobe(); };
  el.wardrobe.querySelector('.act').onclick = wardrobeAction;
  el.missions.querySelector('.open').onclick = openBonus;
  buildSettings();
}

// Tienda Prisma (Gemas): al acreditar, se refrescan contadores, punto rojo y la hoja de TEMPORADA
function openGems() {
  openGemShop(() => { refreshLobby(); hop(true); sparkAround(null, 18); });
}

// ---------- Apertura / cierre ----------
export function openLobby(tab = 'home') {
  L.open = true;
  document.body.classList.add('lobby');
  clearFx();
  ensureToday();
  root.classList.remove('hidden');
  L.stageY = -1;
  L.z = 0; L.vz = 0;
  setTab(tab);
  refreshLobby();
  const fresh = checkRescues((k, m) => showToast(k, m, 3));   // Santuario Vivo: aviso del primer rescate
  if (fresh?.length) buddyIntro(fresh[0].id);
  if (save.pshield) unlockGuide.trigger('prismatic_shield_unlock');   // perfiles migrados que ya tenían el 1-2
}
export function closeLobby() {
  L.open = false;
  closeWorldMap();
  document.body.classList.remove('lobby');
  clearPreview();
  closeShop();
  root.classList.add('hidden');
  clearFx();
}
export const lobbyOpen = () => L.open;

function setTab(id) {
  if (id === 'upgrades') {
    // MEJORAS: la tienda de mejoras de siempre, sobre el Santuario
    L.tab = 'upgrades';
    paintTabs();
    openShop(() => { if (L.open) { setTab('home'); refreshLobby(); } }, { lobby: true });
    return;
  }
  if (L.tab === 'wardrobe' && id !== 'wardrobe') clearPreview();
  L.tab = id;
  paintTabs();
  root.dataset.tab = id;
  el.home.classList.toggle('hidden', id !== 'home');
  el.wardrobe.classList.toggle('hidden', id !== 'wardrobe');
  el.missions.classList.toggle('hidden', id !== 'missions');
  el.season.classList.toggle('hidden', id !== 'season');
  if (id === 'season') openSeason();
  if (id === 'wardrobe') {
    L.sel.set = save.cos.set; L.sel.trail = save.cos.trail; L.sure = '';
    // Aspecto o Estela nuevos: se abre en su pestaña con la insignia ¡NUEVO! (el punto rojo se apaga)
    L.fresh = [...save.cos.fresh]; L.freshT = [...save.cos.freshTrails];
    if (L.fresh.length || L.freshT.length) { L.wkind = L.fresh.length ? 'set' : 'trail'; seeCostumes(); refreshLobby(); }
    renderWardrobe();
  }
  if (id === 'missions') renderMissions();
}
function paintTabs() { for (const [k, b] of Object.entries(el.tabs)) b.classList.toggle('on', k === L.tab); }

// Contadores, barra de XP, candados y puntos rojos
export function refreshLobby() {
  if (!root) return;
  const I = levelInfo();
  el.lvBadge.textContent = I.lv;
  el.xpFill.style.width = (I.frac * 100).toFixed(1) + '%';
  el.xpTxt.textContent = `${I.cur} / ${I.need} XP`;
  el.streak.textContent = save.streak.count || 1;
  el.ess.textContent = player.essence;
  el.gems.textContent = save.gems;
  el.wardrobe.querySelector('.bal b').textContent = player.essence;
  // Perfil: medalla de Rango, Insignia VIP (Marco Dorado) y Corona de Temporada
  el.beta.refresh();
  el.founder.refresh();
  const R = rankInfo();
  if (el.rank.dataset.n !== String(R.n)) { el.rank.dataset.n = R.n; el.rank.querySelector('img').src = spriteUrl(R.img); }
  el.rank.querySelector('b').textContent = R.roman;
  el.rank.style.setProperty('--c', R.c);
  el.lv.classList.toggle('vip', save.vanity.vip);
  el.lv.classList.toggle('crowned', save.vanity.crown);
  el.tabs.season.classList.toggle('notify', seasonClaimable() > 0);
  if (L.tab === 'season') renderSeason();
  for (const m of MODES) {
    const b = el.modes[m.id], why = modeLock(m);
    if (!b) continue;
    b.classList.toggle('locked', !!why);
    b.querySelector('.why').textContent = why;
    if (m.id === 'abyss') b.querySelector('.d').textContent = save.abyssBest ? `Récord: oleada ${save.abyssBest}` : 'Oleadas sin fin';
    if (m.id === 'garden') b.querySelector('.d').textContent = save.reina ? 'Mundo 2 · Reina vencida ✓' : 'Mundo 2 · 7 salas · Jefa: la Reina';
    if (m.id === 'fortress') b.querySelector('.d').textContent = save.monocromo ? 'Mundo 3 · Lord vencido ✓' : 'Mundo 3 · 7 salas · Jefe: Lord Monocromo';
  }
  if (modeLock(MODES.find((m) => m.id === L.mode))) L.mode = 'adventure';
  el.lzch.classList.toggle('hidden', !save.monocromo);
  // Abismo: próximo hito
  const ms = nextMilestone();
  el.modes.adventure.querySelector('.d').textContent = `Mapa de Cromalia · ${save.stages.length}/9 etapas`;
  if (save.boss) el.modes.abyss.querySelector('.d').textContent = (save.abyssBest ? `Récord ${save.abyssBest}` : 'Oleadas sin fin') + (ms ? ` · Hito ${ms.wave}` : '');
  // Maestría del mundo del modo elegido
  const w = worldOfMode(L.mode);
  el.mast.classList.toggle('hidden', !w);
  if (w) {
    const sel = selLevel(w), mx = maxLevel(w), got = stars(w);
    for (const b of el.mast.querySelectorAll('.mst')) {
      const l = +b.dataset.l;
      b.classList.toggle('on', l === sel); b.classList.toggle('lock', l > mx); b.classList.toggle('won', l <= got);
      if (l === 4) b.classList.toggle('hidden', !nightmareOpen(w));   // ★★★★ Pesadilla: solo tras vencer a Lord con ★★★
    }
    el.mast.querySelector('.mt').textContent = sel > 1 ? MASTERY_LV[sel].txt : got ? `${MASTERY_WORLDS[w].name} ${MASTERY_LV[got].stars}` : `Vence a ${MASTERY_WORLDS[w].boss}: ★`;
  }
  const G = nextGoal();
  el.goal.querySelector('small').textContent = G.tag;
  el.goal.querySelector('b').textContent = G.txt;
  el.goal.querySelector('.gi span').textContent = G.sub;
  el.goal.querySelector('.go').innerHTML = `${G.go} ${svgIcon('chevR', null, 'chev')}`;
  for (const [k, b] of Object.entries(el.modes)) b.classList.toggle('sel', k === L.mode || (k === 'adventure' && !el.modes[L.mode]));
  el.playSub.textContent = MODES.find((m) => m.id === L.mode).name + (w && selLevel(w) > 1 ? ' · ' + MASTERY_LV[selLevel(w)].stars : '');
  // Puntos rojos: algo para reclamar o comprar
  el.tabs.missions.classList.toggle('notify', claimableCount() > 0);
  el.tabs.upgrades.classList.toggle('notify', UPGRADE_IDS.some((id) => { const c = nextCost(id); return c !== null && player.essence >= c; }));
  const affordable = COSTUMES.some((C) => !owned('set', C.id) && !locked('set', C.id) && C.cost > 0 && player.essence >= C.cost);
  el.tabs.wardrobe.classList.toggle('notify', affordable || freshCostumes());
  if (L.tab === 'missions') renderMissions();
}

function pickMode(id) {
  const m = MODES.find((x) => x.id === id), why = modeLock(m);
  if (m.teaser) {
    sfxTap();
    const b = el.modes[id];
    if (b) { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); }
    showToast('@castle ' + NEXT_WORLD.name.toUpperCase(), NEXT_WORLD.note + '. ¡La aventura sigue creciendo!', 2.8);
    return;
  }
  if (why) {
    sfxDeny();
    const b = el.modes[id];
    if (b) { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); }
    if (id === 'garden') {   // Mundo 2: requisito claro y atajo directo al combate que lo cumple
      const to = modeLock(MODES.find((m) => m.id === 'boss')) ? 'adventure' : 'boss';
      L.mode = to; refreshLobby();
      showToast('@lock MUNDO 2 · JARDÍN DE CRISTAL', `${W2_REQ}. Elegimos «${MODES.find((m) => m.id === to).name}» para ti: toca JUGAR.`, 3.4);
      el.goal.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)' }], { duration: 420, easing: 'cubic-bezier(.3,1.9,.45,1)' });
      return;
    }
    showToast('BLOQUEADO', why + ' para desbloquear este modo.', 2.2);
    return;
  }
  sfxTap();
  L.mode = id;
  refreshLobby();
  if (id === 'adventure') { haptic(12); hop(true); openMap(); return; }
  el.modes[id]?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)' }], { duration: 300, easing: 'cubic-bezier(.3,1.9,.45,1)' });
}

function play() {
  if (!L.open || modeLock(MODES.find((m) => m.id === L.mode))) return;
  sfxTap();
  haptic(12);
  hop(true);
  if (L.mode === 'adventure') { openMap(); return; }   // AVENTURA: Mapa Vivo de Cromalia
  const p = L.kromi;
  hooks.onPlay?.(L.mode === 'explore' ? 'adventure' : L.mode, { x: p.x * view.scale, y: (kromiBaseY(p) - 50 * L.k) * view.scale });
}

// ---------- Mapa Vivo de Cromalia (worldMap.js) ----------
// o: { select, walkTo } (al volver de una etapa: Kromi camina al nodo recién abierto)
export function openMap(o = {}) {
  if (!L.open) return;
  openWorldMap({
    ...o,
    onExplore: (id, at) => { const S = stageById(id); hooks.onPlay?.(stageMode(S), at, { stage: id }); },
    onAbyss: (at) => hooks.onPlay?.('abyss', at),
    onClose: () => refreshLobby(),
  });
}

// ---------- Vestidor (v1.0 · Opción A: ASPECTOS agrupados por rareza + ESTELAS DE LUZ) ----------
const RARITY_ORDER = ['common', 'epic', 'season', 'mythic', 'founder'];   // Legendario va con los Míticos · Fundador: Beta Final
const GEM_IMG = imgOr(SEASON_IMG.gem, svgIcon('gem'));
function renderWardrobe() {
  const kind = L.wkind;
  for (const b of el.wardrobe.querySelectorAll('.seg button')) b.classList.toggle('on', b.dataset.k === kind);
  const grid = el.wardrobe.querySelector('.grid');
  grid.classList.add('sets');
  let html = '';
  if (kind === 'set') {
    for (const r of RARITY_ORDER) {
      const list = COSTUMES.filter((C) => C.rarity === r || (r === 'mythic' && C.rarity === 'legendary'));
      if (!list.length) continue;
      const R = RARITY[r];
      html += `<div class="rh" style="--c:${R.c}"><b>${r === 'mythic' ? 'MÍTICO · LEGENDARIO' : R.name}</b><i></i></div>` + list.map(setCard).join('');
    }
    html += anomaliaCard();   // Beta: vistazo bloqueado de la v1.0 (solo visual)
  } else {
    html = `<div class="rh" style="--c:#4CD4FF"><b>ESTELAS DE LUZ</b><i></i></div><p class="wnote">Combina cualquier Estela con cualquier Aspecto. Se luce al correr y estalla al hacer Dash.</p>` + TRAILS.map(trailCard).join('');
  }
  grid.innerHTML = html;
  for (const b of grid.querySelectorAll('.item:not(.teaser)')) b.onclick = () => selectItem(b.dataset.id);
  const tz = grid.querySelector('.item.teaser');
  if (tz) tz.onclick = () => {
    sfxTap(); tz.classList.remove('no'); void tz.offsetWidth; tz.classList.add('no');
    L.anomSel = true;   // la acción de abajo muestra «BLOQUEADA · v1.0», nunca el texto de otra skin
    for (const b of grid.querySelectorAll('.item')) b.classList.toggle('sel', b === tz);
    paintAction(); anomaliaPreview();
  };
  el.wardrobe.querySelector('.bal b').textContent = player.essence;
  paintAction();
}
// Tarjeta de Aspecto: retrato, rareza, nombre, ventaja (píldora) y estado
function setCard(C) {
  const own = owned('set', C.id), eq = equipped('set', C.id), lk = locked('set', C.id), g = gemPrice('set', C.id);
  const src = C.id === 'none' ? '' : aspectSrc(C.id);
  const pic = src ? `<span class="por ${C.mythic ? 'myth' : ''}"><img src="${src}" alt="" draggable="false" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'hat-fb'}))"></span>`
    : '<span class="por none"><i class="mint"></i></span>';
  let st, chip;
  if (eq) { st = '<span class="st eq">EQUIPADO</span>'; chip = `<span class="chip eq">${SVG.check}</span>`; }
  else if (own) { st = '<span class="st own">TUYO · EQUIPAR</span>'; chip = '<span class="chip own">EQUIPAR</span>'; }
  else if (g) { st = `<span class="st cost">${C.reward ? 'VENCE A LORD MONOCROMO O ' : ''}COMPRAR CON GEMAS</span>`; chip = `<span class="chip cost gem">${GEM_IMG}<b>${g}</b></span>`; }
  else if (lk && C.season) {
    st = `<span class="st season">TEMPORADA · NIVEL ${C.season.lv}${C.season.lane === 'prem' ? ' ★' : ''}</span>`;
    chip = `<span class="chip lock">${SVG.lock}</span>`;
  } else if (lk && C.goal) {
    const v = goalProgress(C);
    st = `<span class="st goal"><span class="gt">${v}/${C.goal.n} ${C.goal.label}</span><i style="--f:${(v / C.goal.n).toFixed(3)}"></i></span>`;
    chip = `<span class="chip lock">${SVG.lock}</span>`;
  } else if (lk) { st = `<span class="st season">${lockHint('set', C.id).toUpperCase()}</span>`; chip = `<span class="chip lock">${SVG.lock}</span>`; }
  else { st = '<span class="st cost">COMPRAR CON ESENCIA</span>'; chip = `<span class="chip cost">${ESS_IMG}<b>${C.cost}</b></span>`; }
  const isNew = L.fresh.includes(C.id) ? '<span class="new">¡NUEVO!</span>' : '';
  const rr = RARITY[C.rarity] || RARITY.common;
  return `<button class="item set candy r-${C.rarity} ${L.sel.set === C.id ? 'sel' : ''} ${own ? 'own' : ''} ${lk && !g ? 'lk' : ''} ${C.season ? 'sn' : ''}" type="button" data-id="${C.id}" style="--rc:${rr.c}">${pic}${isNew}<span class="info"><span class="nm">${C.name}</span><span class="pill">${C.pill}</span>${st}</span>${chip}</button>`;
}
// Beta · Teaser de Kromi Lienzo Cero: tarjeta fija bloqueada (no es un Aspecto: no se selecciona, no se
// prueba en el pedestal y no tiene botón de acción). Barra fija en 0 / 5 Sellos del Lienzo.
const sealIco = () => imgOr(SEAL_IMG, svgIcon('seal'), 'dimg');
function anomaliaCard() {
  const Z = ANOMALIA;
  const pic = `<span class="por teaser-por anom">${imgOr(Z.img, svgIcon('seal'))}</span>`;
  // 3 zonas: retrato fijo · columna de texto flexible · candado compacto
  return `<div class="rh" style="--c:#C9A13B"><b>JEFE SECRETO · v1.0</b><i></i></div>`
    + `<button class="item set teaser candy lk ${L.anomSel ? 'sel' : ''}" type="button" data-id="${Z.id}" style="--rc:#C9A13B">${pic}<span class="lockstar">${svgIcon('lockStar')}</span>`
    + `<span class="info"><span class="nm">${Z.name}</span><span class="desc">${Z.label}</span>`
    + `<span class="st goal"><span class="gt">${sealIco()}${Z.seals} / ${Z.goal} ${Z.unit}</span><i style="--f:0"></i></span>`
    + `<span class="src">${Z.src}</span></span>`
    + `<span class="chip lock">${svgIcon('lockStar')}</span></button>`;
}
// Vista previa limpia de Kromi Anomalía: solo mirar. Sin botón de equipar ni de comprar (bloqueada en la Beta).
function anomaliaPreview() {
  const Z = ANOMALIA;
  let m = document.getElementById('anom-preview');
  if (!m) {
    m = document.createElement('div');
    m.id = 'anom-preview';
    m.innerHTML = `<div class="ap-card">
      <div class="ap-pic">${imgOr(Z.img, svgIcon('seal'))}<span class="ap-lock">${svgIcon('lockStar')}</span></div>
      <div class="ap-info">
        <small>JEFE SECRETO · VISTA PREVIA</small>
        <b class="ap-name">${Z.name}</b>
        <p>${Z.label}</p>
        <span class="st goal"><span class="gt">${sealIco()}${Z.seals} / ${Z.goal} ${Z.unit}</span><i style="--f:0"></i></span>
        <span class="src">${Z.src}</span>
        <span class="ap-note">${svgIcon('lockStar')} Bloqueada en la Beta: no se puede desbloquear ni equipar.</span>
        <button class="ap-x btn-big candy" type="button"><span>CERRAR</span></button>
      </div></div>`;
    m.addEventListener('pointerdown', (e) => e.stopPropagation());
    document.body.appendChild(m);
    const close = () => { sfxTap(); m.classList.remove('on'); };
    m.querySelector('.ap-x').onclick = close;
    m.onclick = (e) => { if (e.target === m) close(); };
  }
  m.classList.add('on');
}
// Beta · Drops de Jefes: estado de una Estela de Jefe aún no reclamada
function dropTrailState(D) {
  if (dropReady(D)) return { st: `<span class="st own">${D.goal} / ${D.goal} ${D.many} · ¡RECLÁMALA!</span>`, chip: '<span class="chip own claim">RECLAMAR</span>' };
  const n = dropCount(D);
  return { st: `<span class="st goal"><span class="gt">${imgOr(D.img, svgIcon(D.icon), 'dimg')}${dropLabel(D)}</span><i style="--f:${Math.min(1, n / D.goal).toFixed(3)}"></i></span><span class="src">${D.src}</span>`, chip: `<span class="chip lock">${SVG.lock}</span>` };
}
// Tarjeta de Estela de Luz: ícono, nombre, descripción y estado
function trailCard(T) {
  const own = owned('trail', T.id), eq = equipped('trail', T.id), D = dropByTrail(T.id);
  let st, chip;
  if (eq) { st = '<span class="st eq">EQUIPADA · TOCA PARA QUITAR</span>'; chip = `<span class="chip eq">${SVG.check}</span>`; }
  else if (own) { st = '<span class="st own">TUYA · EQUIPAR</span>'; chip = '<span class="chip own">EQUIPAR</span>'; }
  else if (D) ({ st, chip } = dropTrailState(D));
  else {
    st = `<span class="st season">${lockHint('trail', T.id).toUpperCase()}${T.pack ? ' · O PAQUETE DE BIENVENIDA' : ''}</span>`;
    chip = `<span class="chip lock">${SVG.lock}</span>`;
  }
  const isNew = L.freshT.includes(T.id) ? '<span class="new">¡NUEVO!</span>' : '';
  const ico = D ? imgOr(D.img, svgIcon(D.icon)) : imgOr(trailIcon(T.id), '✦');
  return `<button class="item set trail candy ${D ? 'drop' : ''} ${L.sel.trail === T.id ? 'sel' : ''} ${own ? 'own' : 'lk sn'}" type="button" data-id="${T.id}" style="--rc:${T.c}"><span class="por tr">${ico}</span>${isNew}<span class="info"><span class="nm">${T.name}</span><span class="pill">${T.desc}</span>${st}</span>${chip}</button>`;
}

function selectItem(id) {
  const kind = L.wkind;
  sfxTap();
  if (L.sel[kind] !== id) L.sure = '';
  L.anomSel = false;
  L.sel[kind] = id;
  setPreview(kind, id);   // Kromi se lo prueba al instante (la Estela gira alrededor del pedestal)
  hop(false);
  sparkAround(kind === 'trail' ? trailById(id)?.c : null, 10);
  for (const b of el.wardrobe.querySelectorAll('.item')) b.classList.toggle('sel', b.dataset.id === id);
  paintAction();
}

function paintAction() {
  const kind = L.wkind, id = L.sel[kind], btn = el.wardrobe.querySelector('.act'), span = btn.querySelector('span');
  el.wardrobe.querySelector('.pas').classList.add('hidden');   // la ventaja va completa en cada tarjeta
  btn.className = 'act btn-big candy';
  if (kind === 'set' && L.anomSel) { span.innerHTML = `${svgIcon('lockStar')} BLOQUEADA · v1.0`; btn.classList.add('lk'); return; }
  if (!id) { span.textContent = kind === 'trail' ? 'SIN ESTELA' : 'EQUIPADO'; btn.classList.add('done'); return; }
  if (equipped(kind, id)) {
    span.textContent = kind === 'trail' ? 'QUITAR ESTELA' : 'EQUIPADO';
    btn.classList.add(kind === 'trail' ? 'equip' : 'done');
  } else if (owned(kind, id)) { span.textContent = 'EQUIPAR'; btn.classList.add('equip'); }
  else if (kind === 'trail' && dropByTrail(id)) {   // Beta · Estela de Jefe: reclamo o progreso
    const D = dropByTrail(id);
    if (dropReady(D)) { span.textContent = 'RECLAMAR ESTELA'; btn.classList.add('equip'); }
    else { span.textContent = dropLabel(D).toUpperCase(); btn.classList.add('lk'); }
  }
  else if (kind === 'set' && gemPrice('set', id)) {
    const g = gemPrice('set', id);
    span.innerHTML = L.sure === id ? `¿COMPRAR? TOCA DE NUEVO · ${GEM_IMG} ${g}` : `COMPRAR ${GEM_IMG} ${g}`;
    btn.classList.add('buy', 'gem');
    btn.classList.toggle('sure', L.sure === id);
    btn.classList.toggle('poor', save.gems < g);
  } else if (locked(kind, id)) { span.textContent = lockHint(kind, id).toUpperCase(); btn.classList.add('lk'); }
  else {
    const cost = price(kind, id);
    span.innerHTML = `COMPRAR ${ESS_IMG} ${cost}`;
    btn.classList.add('buy');
    btn.classList.toggle('poor', player.essence < cost);
  }
}

function celebrateBuy(name) {
  sfxFanfare(true); haptic([15, 30, 15]);
  hop(true);
  sparkAround(null, 26);
  showToast('¡NUEVO ASPECTO!', `${name} equipado`, 2);
  renderWardrobe(); refreshLobby();
}

function wardrobeAction() {
  const kind = L.wkind, id = L.sel[kind], btn = el.wardrobe.querySelector('.act');
  if (kind === 'set' && L.anomSel) { sfxDeny(); btn.classList.remove('no'); void btn.offsetWidth; btn.classList.add('no'); return; }   // Anomalía: nunca equipable en la Beta
  if (!id) return;
  const deny = () => { sfxDeny(); btn.classList.remove('no'); void btn.offsetWidth; btn.classList.add('no'); };
  if (kind === 'trail') {
    const D = dropByTrail(id);
    if (!owned('trail', id) && D) {   // Beta · Drops de Jefes: reclamo único al llegar a la meta
      if (claimBossReward(D.boss) !== 'ok') { deny(); showToast('@lock ' + trailById(id).name.toUpperCase(), `${dropLabel(D)} · ${D.bossName} suelta ${D.many} al caer (más con ★★ y ★★★)`, 2.8); return; }
      equip('trail', id);
      setPreview('trail', null);
      L.freshT = L.freshT.filter((t) => t !== id);
      sfxFanfare(true); haptic([15, 30, 15]); hop(true); sparkAround(D.c, 26);
      showToast('@sparkle ESTELA DE JEFE', `${trailById(id).name} desbloqueada y equipada`, 2.2);
      renderWardrobe(); refreshLobby();
      return;
    }
    if (!owned('trail', id)) { if (seasonLock('trail', id)) { sfxTap(); setTab('season'); } else deny(); return; }
    const on = !equipped('trail', id);
    equip('trail', id);
    setPreview('trail', null);
    if (on) { sfxFanfare(); haptic(15); hop(true); showToast('@sparkle ESTELA DE LUZ', `${trailById(id).name} equipada`, 1.8); }
    else sfxTap();
    renderWardrobe(); refreshLobby();
    return;
  }
  if (equipped(kind, id)) return;
  if (owned(kind, id)) {
    equip(kind, id);
    setPreview(kind, null);
    sfxFanfare(); haptic(15);
    hop(true);
    renderWardrobe(); refreshLobby();
    return;
  }
  // Formas Míticas con Gemas Prisma: doble toque para confirmar
  const g = gemPrice('set', id);
  if (g) {
    if (save.gems < g) { deny(); showToast('@gem GEMAS PRISMA', `Te faltan ${g - save.gems} Gemas · ábrelas en la Tienda Prisma`, 2.4); return; }
    if (L.sure !== id) { sfxTap(); L.sure = id; paintAction(); return; }
    L.sure = '';
    if (buyWithGems(id) === 'ok') { setPreview(kind, null); celebrateBuy(costumeById(id).name); }
    return;
  }
  if (seasonLock(kind, id)) { sfxTap(); setTab('season'); return; }   // se reclama en el Pase
  const C = costumeById(id);
  if (C.pack === 'welcome') { sfxTap(); setTab('home'); openGems(); return; }   // Paquete de Bienvenida
  const r = buy(kind, id, player);
  if (r === 'ok') { setPreview(kind, null); celebrateBuy(C.name); return; }
  deny();
  if (r === 'poor') showToast('', `Te faltan ${price(kind, id) - player.essence} de Esencia`, 1.8);
  else if (r === 'locked') {
    if (C.goal) showToast('@lock ' + C.name.toUpperCase(), `Logro: ${C.goal.hint} · ${goalProgress(C)}/${C.goal.n}`, 2.6);
    else showToast('@lock ' + C.name.toUpperCase(), lockHint(kind, id), 2.6);
  }
}

// ---------- Misiones ----------
function renderMissions() {
  ensureToday();
  const list = el.missions.querySelector('.mlist');
  list.innerHTML = save.missions.list.map((m, i) => {
    const done = missionDone(m), r = missionReward(m), f = Math.min(1, m.prog / m.n);
    const btn = m.claimed ? `<span class="claimed">${SVG.check}</span>`
      : done ? `<button class="claim candy" type="button" data-i="${i}"><span>RECLAMAR</span></button>`
      : `<span class="prog">${m.prog}/${m.n}</span>`;
    return `<div class="mis candy ${done ? 'done' : ''} ${m.claimed ? 'claimed' : ''}">
      <span class="mi">${missionIcon(m)}</span>
      <div class="mt"><b>${missionText(m)}</b><span class="bar"><i style="width:${(f * 100).toFixed(1)}%"></i></span>
        <span class="rw">${ESS_IMG}+${r.ess} · <em>+${r.xp} XP</em></span></div>
      ${btn}</div>`;
  }).join('');
  for (const b of list.querySelectorAll('.claim')) b.onclick = () => claim(+b.dataset.i, b);
  const claimed = save.missions.list.filter((m) => m.claimed).length;
  const B = el.missions.querySelector('.bonus');
  B.classList.toggle('ready', bonusReady());
  B.classList.toggle('opened', save.missions.bonus);
  B.querySelector('.bt').textContent = save.missions.bonus ? '¡Abierto! Vuelve mañana' : bonusReady() ? '¡Listo para abrir!' : 'Reclama las 3 misiones';
  B.querySelectorAll('.pips i').forEach((p, k) => p.classList.toggle('on', k < claimed));
  paintTimer();
}

function paintTimer() {
  const ms = msToMidnight(), h = Math.floor(ms / 3.6e6), m = Math.floor((ms % 3.6e6) / 6e4), s = Math.floor((ms % 6e4) / 1000);
  el.missions.querySelector('.timer').textContent = `Nuevas en ${h}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

function claim(i, btn) {
  const r = claimMission(i, player);
  if (!r) return;
  sfxFanfare(); haptic([12, 25, 12]);
  flyCoins(btn, 6);
  hop(true);
  renderMissions(); refreshLobby();
}

function openBonus() {
  const btn = el.missions.querySelector('.open');
  const got = claimBonus(player);
  if (!got) {
    sfxDeny();
    btn.classList.remove('no'); void btn.offsetWidth; btn.classList.add('no');
    return;
  }
  sfxFanfare(true); haptic([20, 30, 20, 30, 60]);
  flyCoins(btn, 10);
  sparkAround(null, 30);
  hop(true);
  showToast('¡COFRE DIARIO!', `+${got} de Esencia`, 2);
  renderMissions(); refreshLobby();
}

// Monedas de Esencia que vuelan del botón al contador (DOM, solo transform)
function flyCoins(from, n) {
  const a = from.getBoundingClientRect(), b = el.essBox.getBoundingClientRect();
  for (let i = 0; i < n; i++) {
    const c = document.createElement('img');
    c.src = ESSENCE_URL; c.className = 'fly-coin';
    const x0 = a.left + a.width / 2 + rand(-20, 20), y0 = a.top + a.height / 2 + rand(-10, 10);
    c.style.left = x0 + 'px'; c.style.top = y0 + 'px';
    document.body.appendChild(c);
    const dx = b.left + b.width * 0.25 - x0, dy = b.top + b.height / 2 - y0;
    const anim = c.animate([
      { transform: 'translate(-50%,-50%) scale(.4)', opacity: 0 },
      { transform: `translate(calc(-50% + ${rand(-40, 40)}px), calc(-50% + ${rand(-60, -20)}px)) scale(1.1)`, opacity: 1, offset: 0.3 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.7)`, opacity: 1 },
    ], { duration: 650 + i * 60, easing: 'cubic-bezier(.5,0,.6,1)' });
    anim.onfinish = () => { c.remove(); sfxCoin(); if (i === n - 1) { el.essBox.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.2)' }, { transform: 'scale(1)' }], { duration: 300 }); } };
  }
}

// ---------- Ajustes ----------
let set = null;
function buildSettings() {
  set = document.createElement('div');
  set.id = 'settings';
  set.className = 'lb-modal hidden';
  set.innerHTML = `
    <div class="panel candy">
      <div class="head"><div class="ttl toon-text">AJUSTES</div><button class="x candy" type="button" aria-label="Cerrar">✕</button></div>
      <div class="set-col set-l">
        <div class="set-h">SONIDO Y CONTROLES</div>
        <button class="tog candy" type="button" data-k="music"><span class="l">Música (BGM)</span><span class="sw"><i></i></span></button>
        <button class="tog candy" type="button" data-k="sfx"><span class="l">Efectos (SFX)</span><span class="sw"><i></i></span></button>
        <button class="tog candy" type="button" data-k="vib"><span class="l">Vibración</span><span class="sw"><i></i></span></button>
        <div class="tog pad mvrow candy" data-k="pad"><span class="l">Control de movimiento</span>${moveSegHtml()}</div>
      </div>
      <div class="set-col set-r">
        <div class="acct beta-acct">
          <div class="bk-h">CUENTA</div>
          <div class="ac-who"><b class="ba-user"></b><small class="ba-mail"></small></div>
          <div class="two"><button class="btn-big candy beta-out" type="button"><span>CERRAR SESIÓN</span></button><button class="btn-big candy ac-del" type="button"><span>ELIMINAR CUENTA</span></button></div>
          <div class="ac-confirm hidden">
            <div class="q">Se borrarán para siempre tu cuenta, tu @usuario, tus recompensas de Fundador y el progreso de este dispositivo.</div>
            <input class="ac-pw" type="password" autocomplete="current-password" maxlength="128" placeholder="Escribe tu contraseña para confirmar">
            <div class="two"><button class="btn-big candy ac-yes" type="button"><span>ELIMINAR</span></button><button class="btn-big candy ac-no" type="button"><span>CANCELAR</span></button></div>
            <div class="ac-msg"></div>
          </div>
          <button class="btn-big candy cp-open" type="button"><span>CAMBIAR CONTRASEÑA</span></button>
          <form class="ac-confirm cp-box hidden">
            <input class="ac-pw cp-old" type="password" autocomplete="current-password" maxlength="128" placeholder="Contraseña actual" aria-label="Contraseña actual">
            <input class="ac-pw cp-new" type="password" autocomplete="new-password" maxlength="128" placeholder="Contraseña nueva (mínimo 8)" aria-label="Contraseña nueva">
            <input class="ac-pw cp-rep" type="password" autocomplete="new-password" maxlength="128" placeholder="Repite la contraseña nueva" aria-label="Repite la contraseña nueva">
            <div class="two"><button class="btn-big candy cp-save" type="submit"><span>GUARDAR</span></button><button class="btn-big candy cp-no" type="button"><span>CANCELAR</span></button></div>
            <div class="ac-msg cp-msg" role="status"></div>
          </form>
        </div>
        <div class="backup">
          <div class="bk-h">RESPALDO DE PARTIDA</div>
          <div class="two"><button class="btn-big candy bk-copy" type="button"><span>COPIAR CÓDIGO</span></button><button class="btn-big candy bk-imp" type="button"><span>IMPORTAR CÓDIGO</span></button></div>
          <textarea class="bk-txt hidden" rows="2" spellcheck="false" autocomplete="off" placeholder="Pega aquí tu código KROMI1:…"></textarea>
          <button class="btn-big candy bk-go hidden" type="button"><span>VALIDAR E IMPORTAR</span></button>
          <div class="bk-msg"></div>
        </div>
        <div class="story-box">
          <div class="bk-h">HISTORIA</div>
          <div class="storyrow"><button class="btn-big candy story" type="button"><span>VER PRÓLOGO</span></button><button class="btn-big candy retut" type="button"><span>REPETIR TUTORIAL</span></button></div>
        </div>
        <button class="reset" type="button">Reiniciar progreso</button>
        <div class="confirm hidden">
          <div class="q">¿Borrar TODO el progreso? No se puede deshacer.</div>
          <div class="two"><button class="btn-big candy yes" type="button"><span>SÍ, BORRAR</span></button><button class="btn-big candy no" type="button"><span>CANCELAR</span></button></div>
        </div>
        <div class="dev-slot"></div>
      </div>
      <div class="ver">KROMI · ${VERSION_LABEL} · Arkaden Games<small>${EDITION_LABEL}</small><span class="legal"><a href="/privacidad" target="_blank" rel="noopener">Privacidad</a> · <a href="/terminos" target="_blank" rel="noopener">Términos</a></span></div>
    </div>`;
  document.body.appendChild(set);
  set.addEventListener('pointerdown', (e) => e.stopPropagation());
  const close = () => { set.classList.add('hidden'); document.body.classList.remove('modal'); };
  set.querySelector('.x').onclick = () => { sfxTap(); close(); };
  set.addEventListener('click', (e) => { if (e.target === set) close(); });
  set.querySelector('[data-k="music"]').onclick = () => { save.music = !save.music; setMusicOn(save.music); writeSave(); sfxTap(); paintSettings(); };
  set.querySelector('[data-k="sfx"]').onclick = () => { save.sfx = !save.sfx; setSfxOn(save.sfx); writeSave(); sfxTap(); paintSettings(); };
  set.querySelector('[data-k="vib"]').onclick = () => { save.vibration = !save.vibration; writeSave(); sfxTap(); haptic(20); paintSettings(); };
  bindMoveSeg(set.querySelector('[data-k="pad"]'), () => sfxTap());
  set.querySelector('.story').onclick = () => { sfxTap(); close(); hooks.onPrologue?.(); };
  set.querySelector('.retut').onclick = () => { sfxTap(); close(); hooks.onTutorial?.(); };
  // Panel DEV v1.0 (solo Sandbox Local)
  devSlot(set, {
    play: (mode, extra) => {
      close();
      L.mode = mode; refreshLobby();
      if (!L.open) return;
      haptic(12); hop(true);
      const p = L.kromi;
      hooks.onPlay?.(mode, { x: p.x * view.scale, y: (kromiBaseY(p) - 50 * L.k) * view.scale }, extra);
    },
    toast: (t, m) => showToast(t, m, 2.6),
    refresh: () => refreshLobby(),
    tutorial: () => { close(); hooks.onTutorial?.(); },
    close,
  });
  const conf = set.querySelector('.confirm'), rs = set.querySelector('.reset');
  rs.onclick = () => { sfxTap(); conf.classList.remove('hidden'); rs.classList.add('hidden'); };
  set.querySelector('.no').onclick = () => { sfxTap(); conf.classList.add('hidden'); rs.classList.remove('hidden'); };
  set.querySelector('.yes').onclick = () => resetSave();
  // Cerrar sesión de la Beta (2 toques): al recargar vuelve la pantalla de acceso; el guardado local se queda
  const out = set.querySelector('.beta-out'), outL = out.querySelector('span');
  out.onclick = () => {
    sfxTap();
    if (out.dataset.sure !== '1') { out.dataset.sure = '1'; outL.textContent = '¿SEGURO? TOCA DE NUEVO'; return; }
    outL.textContent = 'CERRANDO…';
    betaLogout();
  };
  // Eliminar cuenta: contraseña + confirmación → borra la cuenta en la nube y el progreso local
  const del = set.querySelector('.ac-del'), acc = set.querySelector('.ac-confirm'), pw = set.querySelector('.ac-pw'), am = set.querySelector('.ac-msg'), yes = set.querySelector('.ac-yes');
  del.onclick = () => { sfxTap(); acc.classList.remove('hidden'); del.parentElement.classList.add('hidden'); am.textContent = ''; pw.value = ''; setTimeout(() => pw.focus({ preventScroll: true }), 50); };
  set.querySelector('.ac-no').onclick = () => { sfxTap(); acc.classList.add('hidden'); del.parentElement.classList.remove('hidden'); };
  pw.addEventListener('input', () => { am.textContent = ''; });
  yes.onclick = async () => {
    if (yes.disabled) return;
    sfxTap(); yes.disabled = true; yes.querySelector('span').textContent = 'ELIMINANDO…';
    const r = await betaDeleteAccount(pw.value);
    if (r.ok) { am.textContent = 'Cuenta eliminada. ¡Gracias por jugar KROMI!'; setTimeout(resetSave, 900); return; }
    yes.disabled = false; yes.querySelector('span').textContent = 'ELIMINAR';
    sfxDeny(); am.textContent = r.error;
  };
  // Cambiar contraseña: la actual + la nueva dos veces
  const cpo = set.querySelector('.cp-open'), cpb = set.querySelector('.cp-box'), cpm = set.querySelector('.cp-msg'), cps = set.querySelector('.cp-save');
  const [cOld, cNew, cRep] = ['.cp-old', '.cp-new', '.cp-rep'].map((q) => set.querySelector(q));
  cpo.onclick = () => { sfxTap(); cpb.reset(); cpm.textContent = ''; cpb.classList.remove('hidden'); cpo.classList.add('hidden'); };
  set.querySelector('.cp-no').onclick = () => { sfxTap(); cpb.reset(); cpb.classList.add('hidden'); cpo.classList.remove('hidden'); };
  cpb.addEventListener('input', () => { cpm.textContent = ''; });
  cpb.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (cps.disabled) return;
    sfxTap();
    if (cNew.value !== cRep.value) { sfxDeny(); cpm.textContent = 'Las contraseñas nuevas no coinciden.'; return; }
    cps.disabled = true; cps.querySelector('span').textContent = 'GUARDANDO…';
    const r = await betaChangePassword(cOld.value, cNew.value);
    cps.disabled = false; cps.querySelector('span').textContent = 'GUARDAR';
    if (!r.ok) { sfxDeny(); cpm.textContent = r.error; return; }
    cpb.reset(); cpb.classList.add('hidden'); cpo.classList.remove('hidden');
    showToast('CONTRASEÑA CAMBIADA', 'Úsala la próxima vez que entres a KROMI.', 2.6);
  });
  // Respaldo de Partida
  const txt = set.querySelector('.bk-txt'), go = set.querySelector('.bk-go'), msg = set.querySelector('.bk-msg');
  const say = (m, bad) => { msg.textContent = m; msg.classList.toggle('bad', !!bad); };
  set.querySelector('.bk-copy').onclick = async () => {
    sfxTap();
    const code = exportCode();
    txt.classList.remove('hidden'); go.classList.add('hidden'); txt.readOnly = true;
    const ok = await copyText(code, txt);
    txt.value = code;
    say(ok ? '¡Código copiado! Guárdalo en un lugar seguro.' : 'Selecciona el código y cópialo a mano.');
  };
  set.querySelector('.bk-imp').onclick = () => {
    sfxTap();
    txt.readOnly = false; txt.value = ''; txt.classList.remove('hidden'); go.classList.remove('hidden');
    say('Pega tu código: se valida antes de reemplazar tu partida actual.');
    txt.focus();
  };
  go.onclick = () => {
    const chk = checkCode(txt.value);
    if (!chk.ok) { sfxDeny(); say(chk.why, true); return; }
    if (go.dataset.sure !== '1') { go.dataset.sure = '1'; go.querySelector('span').textContent = '¿REEMPLAZAR? TOCA DE NUEVO'; say('Código válido ✓ Tu partida actual se reemplazará.'); return; }
    const r = importCode(txt.value);
    if (!r.ok) { sfxDeny(); say(r.why, true); return; }
    sfxFanfare(); say('¡Partida importada! Recargando…');
  };
  txt.addEventListener('input', () => { go.dataset.sure = ''; go.querySelector('span').textContent = 'VALIDAR E IMPORTAR'; });
}
function paintSettings() {
  set.querySelector('[data-k="music"]').classList.toggle('on', save.music);
  set.querySelector('[data-k="sfx"]').classList.toggle('on', save.sfx);
  set.querySelector('[data-k="vib"]').classList.toggle('on', save.vibration);
  paintMoveSeg(set.querySelector('[data-k="pad"]'));
  set.querySelector('.beta-acct').classList.toggle('hidden', !beta.username);
  set.querySelector('.ba-user').textContent = '@' + beta.username;
  set.querySelector('.ba-mail').textContent = beta.email || '';
  const out = set.querySelector('.beta-out');
  out.dataset.sure = ''; out.querySelector('span').textContent = 'CERRAR SESIÓN';
  set.querySelector('.ac-confirm').classList.add('hidden');
  set.querySelector('.ac-del').parentElement.classList.remove('hidden');
  set.querySelector('.cp-box').reset();
  set.querySelector('.cp-box').classList.add('hidden');
  set.querySelector('.cp-open').classList.remove('hidden');
}
function openSettings() {
  paintSettings();
  for (const n of set.querySelectorAll('.bk-txt, .bk-go')) n.classList.add('hidden');
  set.querySelector('.bk-msg').textContent = '';
  set.querySelector('.confirm').classList.add('hidden');
  set.querySelector('.reset').classList.remove('hidden');
  set.classList.remove('hidden');
  document.body.classList.add('modal');
}

// ---------- Escena en Canvas ----------
// Zona libre para Kromi (unidades lógicas del canvas): entre la columna de accesos y el panel de la derecha
// (modos + JUGAR, o el Vestidor que ocupa el 58 % derecho), bajo la barra superior.
function stageBounds() {
  const U = view.ui / view.scale, sf = view.safe;
  const l = sf.l + SIDE_W * U;
  const r = L.tab === 'wardrobe' ? view.w * 0.42 : view.w - sf.r - HOME_W * U;
  return { l, r: Math.max(r, l + 160), top: sf.t + TOP_H * U, bot: view.h - sf.b - 8 * U };
}

// Datos de escena para el Santuario Vivo (compañeros a la izquierda del pedestal)
const stInfo = { x: 0, base: 0, k: 1, l: 0, r: 0, t: 0 };
function stageInfo(l, r) {
  if (l !== undefined) { stInfo.l = l; stInfo.r = r; }
  stInfo.x = L.sx; stInfo.base = L.stageY; stInfo.k = L.k; stInfo.t = L.t;
  return stInfo;
}

function hop(big) {
  if (L.z > 4 && !big) return;
  L.vz = big ? 640 : 420;
  L.kromi.attackT = big ? 0.5 : 0.3;
  L.kromi.squashV -= 6;
  L.moveT = big ? 1.1 : 0.6;            // al tocarlo: animación de move (rebote feliz) un momento
}

function sparkAround(color, n) {
  const p = L.kromi, y = kromiBaseY(p) - L.z - 60 * L.k;
  for (let i = 0; i < 6; i++) burst(p.x, y, color || RAINBOW[i], Math.ceil(n / 6), 300, { size: 4.5, life: 0.7 });
  sparkles(p.x, y, 4, 260);
}

// Compañero Activo: tocarlo en el Santuario lo equipa; si ya está equipado, salta y abre el selector
// visual de compañeros (el mismo de la ranura COMPAÑERO del Mapa)
function buddyIntro(id) {
  const B = BUDDIES[id];
  if (B) unlockGuide.trigger('active_companion_intro', { name: B.name, img: buddyImg(id) ? spriteUrl(buddyImg(id)) : '', short: B.short });
}
function tapBuddy(id) {
  const B = BUDDIES[id];
  if (!B || !equippable().includes(id)) return;
  if (buddyEquipped() === id) { sfxJoy(); openBuddyPicker(); return; }   // tapSanctuary ya lo hizo saltar/celebrar
  equipBuddy(id);
  showToast('@paw ¡COMPAÑERO ACTIVO!', `${B.name} te acompaña: ${B.short}.`, 2.6);
  sfxJoy();
  buddyIntro(id);
}

function onCanvasTap(e) {
  if (!L.open) return;
  const x = e.clientX / view.scale, y = e.clientY / view.scale;
  const tapped = L.tab === 'home' && tapSanctuary(x, y);   // compañeros del Santuario Vivo
  if (tapped) { tapBuddy(tapped); return; }
  const p = L.kromi, W = p.r * 2.55, base = kromiBaseY(p) - L.z;
  if (Math.abs(x - p.x) < W * 0.55 && y > base - W * 1.05 && y < base + 14) {
    // ¡Toque a Kromi! salto con squash & stretch, cara de ataque, chispas de color y sonido feliz
    p.facing = x >= p.x ? 1 : -1;
    hop(true);
    sfxJoy();
    haptic(15);
    sparkAround(null, 24);
    L.turnT = rand(5, 8);
  } else {
    sparkles(x, y, 3, 140);
  }
}

const LOBBY_ANIM = { beam: false, moving: false, slide: false, speedK: 1, fluid: false };
// Vista previa de la Estela de Luz (emisor que orbita el pedestal) y aura del Aspecto Mítico
const lobbyTrail = makeTrail(), lobbyAura = { acc: 0 };
let lastTrail = '';

export function updateLobby(dt) {
  if (!L.open) return;
  L.t += dt;
  const { l, r, top, bot } = stageBounds();
  // Tamaño de Kromi según el espacio libre; posición suavizada al abrir/cerrar el Vestidor
  const k = clamp(Math.min((bot - top) / 330, (r - l) / 300), 0.5, 1.25);
  const total = 300 * k;
  const targetBase = top + Math.max(0, (bot - top - total) / 2) + 170 * k;
  const targetX = (l + r) / 2;
  if (L.stageY < 0) { L.stageY = targetBase; L.k = k; L.sx = targetX; }
  const f = Math.min(1, dt * 9);
  L.stageY += (targetBase - L.stageY) * f;
  L.sx += (targetX - L.sx) * f;
  L.k += (k - L.k) * f;
  const p = L.kromi;
  p.r = 58 * L.k;
  p.x = L.sx;
  p.y = L.stageY - p.r * 0.74;          // kromiBaseY(p) = base del pedestal
  // Salto
  if (L.z > 0 || L.vz > 0) {
    L.vz -= 1900 * dt;
    L.z += L.vz * dt * L.k;
    if (L.z <= 0) { L.z = 0; if (L.vz < -200) { p.squashV += 9; haptic(8); } L.vz = 0; }
  }
  // Muelle de squash
  p.squashV += (-120 * p.squash - 9 * p.squashV) * dt;
  p.squash = clamp(p.squash + p.squashV * dt, -0.3, 0.35);
  p.moveAngle = -Math.PI / 2;
  p.stretch = L.z > 0 ? 1 + clamp(L.vz / 2600, -0.12, 0.2) : 1;
  if (p.attackT > 0) p.attackT -= dt;
  // Pedestal: idle con pausas entre parpadeos; move mientras salta tras tocarlo
  L.moveT = Math.max(0, (L.moveT || 0) - dt);
  LOBBY_ANIM.moving = L.moveT > 0;
  LOBBY_ANIM.fluid = hasFluid();
  animate(p.anim, dt, LOBBY_ANIM);
  // De vez en cuando se da la vuelta (los accesorios siguen el volteo)
  L.turnT -= dt;
  if (L.turnT <= 0) { L.turnT = rand(5, 9); p.facing *= -1; p.squashV -= 4; }
  if (L.tab === 'home') updateSanctuary(dt, stageInfo(l, r));
  const tr = shownTrail();
  if (tr !== lastTrail) { lastTrail = tr; clearTrail(lobbyTrail); }
  const oa = L.t * 2.4, orx = p.r * 1.9, ory = p.r * 0.5;
  L.trailFront = Math.sin(oa) > 0;   // el emisor pasa por delante de Kromi: la cinta se dibuja encima
  updateTrail(lobbyTrail, dt, tr, p.x + Math.cos(oa) * orx, L.stageY - p.r * 0.45 + Math.sin(oa) * ory, 2.4 * orx, false);
  mythicAmbient(lobbyAura, dt, p.x, p.y - L.z - p.r * 0.2, p.r * 1.1, shownCostume());
  updateParticles(dt);
  // Contador de misiones
  if (L.tab === 'missions' && (L.timerT -= dt) <= 0) { L.timerT = 1; paintTimer(); }
}

let pat = null, patSrc = null, over = null, overKey = '';
// Capa de luz (cielo, halo detrás del pedestal, rayos y viñeta) horneada a media resolución:
// un solo drawImage por frame en vez de varios rellenos a pantalla completa.
function lightOverlay(W, H, cx, cy) {
  const q = Math.max(0.5, view.scale * view.dpr * 0.5);
  const cw = Math.ceil(W * q), ch = Math.ceil(H * q);
  if (!over) over = document.createElement('canvas');
  if (over.width !== cw || over.height !== ch) { over.width = cw; over.height = ch; }
  const c = over.getContext('2d');
  c.setTransform(q, 0, 0, q, 0, 0);
  c.clearRect(0, 0, W, H);
  const g1 = c.createLinearGradient(0, 0, 0, H);
  g1.addColorStop(0, 'rgba(143,227,245,0.78)'); g1.addColorStop(0.32, 'rgba(143,227,245,0.22)');
  g1.addColorStop(0.7, 'rgba(110,200,94,0.05)'); g1.addColorStop(1, 'rgba(35,33,54,0.35)');
  c.fillStyle = g1; c.fillRect(0, 0, W, H);
  const g2 = c.createRadialGradient(cx, cy - 70, 10, cx, cy - 70, 260);
  g2.addColorStop(0, 'rgba(255,255,240,0.55)'); g2.addColorStop(1, 'rgba(255,255,240,0)');
  c.fillStyle = g2; c.fillRect(0, 0, W, H);
  // Rayos de luz suaves detrás de Kromi
  c.save();
  c.translate(cx, cy - 80);
  const g3 = c.createRadialGradient(0, 0, 40, 0, 0, 430);
  g3.addColorStop(0, 'rgba(255,255,255,0.16)'); g3.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g3;
  for (let i = 0; i < 9; i++) {
    c.rotate(TAU / 9);
    c.beginPath(); c.moveTo(0, 0); c.lineTo(-44, -430); c.lineTo(44, -430); c.closePath(); c.fill();
  }
  c.restore();
}

function background(ctx) {
  const W = view.w, H = view.h;
  if (grassTile) {
    if (patSrc !== grassTile) { pat = ctx.createPattern(grassTile, 'repeat'); patSrc = grassTile; }
    const s = GRASS_TILE_SIZE / grassTile.width, o = (L.t * 9) % GRASS_TILE_SIZE;   // la pradera "respira"
    pat.setTransform?.(new DOMMatrix([s, 0, 0, s, -o, -o * 0.6]));
    ctx.fillStyle = pat;
  } else ctx.fillStyle = COLORS.grass;
  ctx.fillRect(0, 0, W, H);
  const cy = Math.round(L.stageY / 6) * 6, cx = Math.round(L.sx / 6) * 6;
  const key = `${W}|${H}|${cx}|${cy}|${view.dpr}`;
  if (key !== overKey) { overKey = key; lightOverlay(W, H, cx, cy); }
  ctx.drawImage(over, 0, 0, W, H);
}

function drawMotes(ctx) {
  const W = view.w, H = view.h;
  for (const m of motes) {
    const y = ((m.y * H - L.t * m.sp) % H + H) % H;
    const x = m.x * W + Math.sin(L.t * 0.7 + m.ph) * 18;
    const a = 0.45 + 0.45 * Math.sin(L.t * 2 + m.ph);
    ctx.globalAlpha = a;
    ctx.fillStyle = m.c;
    if (m.star) {
      const s = m.s * 1.6;
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.28, y - s * 0.28); ctx.lineTo(x + s, y); ctx.lineTo(x + s * 0.28, y + s * 0.28);
      ctx.lineTo(x, y + s); ctx.lineTo(x - s * 0.28, y + s * 0.28); ctx.lineTo(x - s, y); ctx.lineTo(x - s * 0.28, y - s * 0.28); ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(x, y, m.s, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath(); ctx.arc(x - m.s * 0.3, y - m.s * 0.3, m.s * 0.35, 0, TAU); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawPedestal(ctx, x, base, k) {
  const s = sprites.pedestal;
  const PW = 270 * k;
  if (s) {
    const PH = PW / s.aspect;
    floorShadow(ctx, x, base + PH * 0.7, PW * 0.5, PH * 0.12);
    ctx.drawImage(s.cv, x - PW / 2, base - PH * 0.28, PW, PH);
    return;
  }
  // Respaldo procedural: pedestal de piedra con runa arcoíris
  const rx = PW * 0.46, ry = rx * 0.32, h = PW * 0.26;
  floorShadow(ctx, x, base + h + ry * 0.4, rx * 1.05, ry * 0.5);
  ctx.lineWidth = OUTLINE_W * 1.2; ctx.strokeStyle = OUT; ctx.lineJoin = 'round';
  ctx.fillStyle = '#8E86A8';
  ctx.beginPath(); ctx.ellipse(x, base + h, rx, ry, 0, 0, Math.PI); ctx.lineTo(x - rx, base); ctx.ellipse(x, base, rx, ry, 0, Math.PI, 0, true); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#B7AFCF';
  ctx.beginPath(); ctx.ellipse(x, base, rx, ry, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.lineWidth = 3;
  RAINBOW.forEach((c, i) => { ctx.strokeStyle = c; ctx.globalAlpha = 0.5 + 0.3 * Math.sin(L.t * 2 + i); ctx.beginPath(); ctx.ellipse(x, base, rx * (0.72 - i * 0.04), ry * (0.72 - i * 0.04), 0, 0, TAU); ctx.stroke(); });
  ctx.globalAlpha = 1;
}

export function drawLobby(ctx) {
  background(ctx);
  drawMotes(ctx);
  const p = L.kromi, base = L.stageY;
  drawPedestal(ctx, p.x, base, L.k);
  // Brillo de la runa del pedestal
  ctx.globalAlpha = 0.25 + 0.15 * Math.sin(L.t * 2.4);
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath(); ctx.ellipse(p.x, base + 2, 66 * L.k, 18 * L.k, 0, 0, TAU); ctx.fill();
  ctx.globalAlpha = 1;
  // Sombra que se encoge con el salto
  if (L.tab === 'home') drawSanctuary(ctx, stageInfo());
  const zk = 1 - Math.min(0.5, L.z / 220);
  floorShadow(ctx, p.x, base + 2, p.r * (1.0 + p.squash * 0.8) * zk, p.r * 0.24 * zk);
  if (!L.trailFront) drawTrail(ctx, lobbyTrail, shownTrail());
  const y0 = p.y;
  p.y = y0 - L.z;
  drawKromi(ctx, p, L.t);
  p.y = y0;
  if (L.trailFront) drawTrail(ctx, lobbyTrail, shownTrail());
  drawParticles(ctx);
}
