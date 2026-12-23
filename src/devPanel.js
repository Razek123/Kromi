// v1.0 — Panel «DEV v1.0» (Ajustes del Santuario) y chip DEV en partida.
// SOLO existe con el Sandbox Local activo (firebase/localDev.js: VITE_LOCAL_DEV_MODE=true + localhost/LAN).
// Todo lo que toca es el guardado LOCAL de este navegador: Firebase ni se inicializa en este modo.
//  · Ir directo al Mundo 1 (Asalto), Mundo 2 (Jardín) o Mundo 3 (Fortaleza).
//  · Desbloquear los 15 Aspectos y las 6 Estelas de Luz para probarlos en el Vestidor y en combate.
//  · Lord Monocromo directo en Fase 1, 2, 3 o justo antes del Colapso de Color.
//  · En partida: Ulti instantánea, Lord −15 % y vida llena.
//  · Campaña Parte 2: los 9 nodos del Mapa abiertos, probar cada geometría de arena y saltar a las Puertas de Ruta.
import { checkAchievements } from './achievements.js';
import { svgIcon } from './ui/icons.js';
import { LOCAL_DEV } from './firebase/localDev.js';
import { save, writeSave } from './storage.js';
import { COSTUMES, TRAILS } from './data/costumes.js';
import { player, addRainbowCharge } from './player.js';
import { enemies, damageEnemy } from './enemies.js';
import { sfxTap } from './audio.js';
import { devShowSpirit } from './sanctuary.js';
import { unlockGuide } from './unlockGuide.js';
import { maybeLobbyTour } from './tutorial.js';
import { devClearRoom, spectrumOn } from './dungeon.js';
import { ULTRA } from './blessings.js';
import { runXp } from './abyssXp.js';
import { stageById, stageMode } from './data/stages.js';
import { LAYOUTS, LAYOUT_NAMES } from './arenaLayouts.js';
import { BUDDY_IDS } from './companions.js';
import { devMastery } from './alchemyMastery.js';

export const devOn = () => LOCAL_DEV;

export function devPanelHtml() {
  if (!LOCAL_DEV) return '';
  return `<div class="dev-v1">
    <b>DEV v1.0 · sandbox local (@DevArkaden)</b>
    <div class="row"><button type="button" data-dev="w1">IR AL MUNDO 1</button><button type="button" data-dev="w2">IR AL MUNDO 2</button><button type="button" data-dev="w3">IR AL MUNDO 3</button></div>
    <div class="row"><button type="button" data-dev="lord1">LORD · FASE 1</button><button type="button" data-dev="lord2">LORD · FASE 2</button><button type="button" data-dev="lord3">LORD · FASE 3</button><button type="button" data-dev="lordc">LORD · COLAPSO</button></div>
    <div class="row"><button type="button" data-dev="tut">PROBAR TUTORIAL</button><button type="button" data-dev="bintro">PROBAR INTRO DE JEFE</button><button type="button" data-dev="uguide">VER EJEMPLO DE DESBLOQUEO</button><button type="button" data-dev="tour">VER RECORRIDO SANTUARIO</button></div>
    <div class="row"><button type="button" class="alt" data-dev="map9">DESBLOQUEAR LOS 9 NODOS DEL MAPA</button><button type="button" data-dev="doors">SALTAR A PUERTAS DE RUTA</button></div>
    <div class="row"><b class="lbl">PROBAR GEOMETRÍA DE ARENA:</b>${LAYOUTS.map((l) => `<button type="button" data-dev="lay" data-l="${l}">${LAYOUT_NAMES[l].toUpperCase()}</button>`).join('')}</div>
    <div class="row"><button type="button" class="alt" data-dev="aspects">DESBLOQUEAR 15 ASPECTOS</button><button type="button" class="alt" data-dev="trails">DESBLOQUEAR 6 ESTELAS</button><button type="button" class="alt" data-dev="w3open">ABRIR MUNDO 3 EN EL MENÚ</button><button type="button" class="alt" data-dev="spirit">VER ESPÍRITU PRISMA</button></div>
    <b class="lbl">— PARTE 3 · ESCUDO · COMPAÑEROS · MAESTRÍA · JEFES —</b>
    <div class="row"><button type="button" class="alt" data-dev="p3kit">DESBLOQUEAR ESCUDO PRISMÁTICO (NV. 3) + 5 COMPAÑEROS</button></div>
    <div class="row"><button type="button" class="alt" data-dev="mast" data-l="2">REACCIONES DE ALQUIMIA A NV. 2</button><button type="button" class="alt" data-dev="mast" data-l="3">REACCIONES DE ALQUIMIA A NV. 3</button></div>
    <div class="row"><b class="lbl">SALTAR AL DUELO DE JEFE:</b><button type="button" data-dev="duel" data-s="1-3">M1 · TINTERO</button><button type="button" data-dev="duel" data-s="2-3">M2 · REINA</button><button type="button" data-dev="duel" data-s="3-3">M3 · LORD</button></div>
    <div class="row"><button type="button" class="alt" data-dev="spectrum">ABISMO · OLEADA 4 CON ESPECTRO TOTAL GARANTIZADO</button></div>
    <b class="lbl">— v1.0 BLOQUE A · JEFE SECRETO Y ASALTO DE JEFES —</b>
    <div class="row"><button type="button" data-dev="lz" data-h="1">LIENZO CERO · DIRECTO</button><button type="button" data-dev="lz" data-h="0.74">LIENZO · FASE 2</button><button type="button" data-dev="lz" data-h="0.44">LIENZO · FASE 3</button><button type="button" data-dev="lz" data-h="0.19">LIENZO · FASE 4</button><button type="button" data-dev="lz" data-h="0.3">LIENZO · TORBELLINO</button></div>
    <div class="row"><button type="button" data-dev="rush">ASALTO DE JEFES COMPLETO</button><button type="button" data-dev="ab20">ABISMO · OLEADA 20 (LIENZO)</button><button type="button" class="alt" data-dev="seals">+5 SELLOS DEL LIENZO</button></div>
    <div class="row"><b class="lbl">ABISMO PRO:</b><button type="button" data-dev="abw" data-w="3">OL. 3 · ESPECTRO</button><button type="button" data-dev="abw" data-w="5">OL. 5 · TINTERO</button><button type="button" data-dev="abw" data-w="10">OL. 10 · REINA</button><button type="button" data-dev="abw" data-w="15">OL. 15 · LORD</button><button type="button" data-dev="abw" data-w="7">OL. 7 · ANOMALÍA</button><button type="button" data-dev="abw" data-w="23">OL. 23 · ESPECTRO NV2</button><button type="button" data-dev="abw" data-w="45">OL. 45 · TINTERO NV3</button></div>
    <div class="row"><button type="button" class="alt" data-dev="nmopen">DESBLOQUEAR MODO PESADILLA</button><button type="button" class="alt" data-dev="echoes">+500 ECOS DEL ABISMO</button><button type="button" class="alt" data-dev="achk">REVISAR LOGROS</button></div>
    <div class="row"><b class="lbl">SALTAR AL MINI-JEFE:</b><button type="button" data-dev="duel" data-s="1-1">1-1 · BRUTO</button><button type="button" data-dev="duel" data-s="2-1">2-1 · PRISMATO</button><button type="button" data-dev="duel" data-s="3-1">3-1 · CENTINELA</button></div>
  </div>`;
}

// play(mode, extra): cierra Ajustes y lanza el modo (lobby.js). toast(t, s): aviso. refresh(): repinta el Santuario.
const GUIDE_DEMO = ['reaction_steam', 'color_violet', 'first_card', 'first_evolution', 'world_2', 'world_3', 'abyss', 'companion', 'trails', 'mythic'];
let guideI = 0;
export function bindDevPanel(root, { play, toast, refresh, tutorial, close }) {
  if (!LOCAL_DEV) return;
  const go = (mode, extra) => {
    if (mode === 'garden') save.tryW2 = true;
    if (mode === 'fortress') save.tryW3 = true;
    writeSave();
    play(mode, extra);
  };
  const lord = (hp) => go('fortress', { dev: { room: 6, lordHp: hp } });
  const acts = {
    w1: () => go('assault'),
    w2: () => go('garden'),
    w3: () => go('fortress'),
    lord1: () => lord(1),
    lord2: () => lord(0.6),
    lord3: () => lord(0.28),
    lordc: () => lord(0.16),
    aspects: () => {
      for (const c of COSTUMES) if (c.id !== 'none' && !save.cos.sets.includes(c.id)) save.cos.sets.push(c.id);
      writeSave(); refresh();
      toast('DEV', `${COSTUMES.length} Aspectos desbloqueados (solo en este navegador).`);
    },
    trails: () => {
      for (const t of TRAILS) if (!save.cos.trails.includes(t.id)) save.cos.trails.push(t.id);
      if (!save.cos.trail) save.cos.trail = TRAILS[0].id;
      writeSave(); refresh();
      toast('DEV', `${TRAILS.length} Estelas de Luz desbloqueadas (solo en este navegador).`);
    },
    tut: () => tutorial?.(),
    bintro: () => play('boss'),
    uguide: () => { close?.(); unlockGuide.preview(GUIDE_DEMO[guideI++ % GUIDE_DEMO.length]); },
    tour: () => { close?.(); maybeLobbyTour(true); },
    spirit: () => { devShowSpirit(); refresh(); toast('DEV', 'Espíritu Prisma (Compañero #5) visible en el Santuario. Tócalo para que celebre.'); },
    map9: () => { save.mapAll = true; writeSave(); refresh(); toast('DEV', 'Los 9 nodos del Mapa de Cromalia están abiertos (solo en este navegador).'); },
    // Etapa x-2 del mundo del nodo elegido en el mapa, con todas sus salas en la geometría pedida
    lay: (b) => {
      const w = (stageById(save.stageSel) || stageById('1-1')).world, S = stageById(`${w}-2`);
      go(stageMode(S), { stage: S.id, dev: { layout: b.dataset.l } });
    },
    // Lanza la etapa 1-1 y despeja la Sala 1 en cuanto empieza: aparecen las 2 Puertas de Ruta
    doors: () => {
      const S = stageById(save.stageSel) || stageById('1-1');
      go(stageMode(S), { stage: S.id });
      const t0 = Date.now(), iv = setInterval(() => { if (devClearRoom() || Date.now() - t0 > 15000) clearInterval(iv); }, 300);
    },
    // Parte 3: Escudo Prismático al máximo + los 5 compañeros rescatados (el 5.º equipado para probarlo ya)
    p3kit: () => {
      save.pshield = true; save.upgrades.shield = 3;
      for (const id of BUDDY_IDS) if (!save.rescued.includes(id)) save.rescued.push(id);
      save.companion = BUDDY_IDS[0];
      devShowSpirit(); writeSave(); refresh();
      toast('DEV', 'Escudo Prismático Nv. 3 y 5 compañeros listos. Toca uno en el Santuario para equiparlo.');
    },
    mast: (b) => { devMastery(+b.dataset.l); refresh(); toast('DEV', `Las 7 Reacciones de Alquimia en Nv. ${b.dataset.l}.`); },
    // Duelo directo: la sala del Jefe de la etapa (última del plan), con el kit desbloqueado
    duel: (b) => {
      const S = stageById(b.dataset.s);
      go(stageMode(S), { stage: S.id, dev: { room: S.plan.length - 1 } });
    },
    // Abismo desde la oleada 4 con la Ultra Rara al 100 %: se despeja la sala sola y el selector la muestra
    spectrum: () => {
      ULTRA.force = true;
      go('abyss', { dev: { room: 3 } });
      // En el Abismo la carta sale al subir de nivel de Incursión: se deja 1 subida pendiente y se despeja la oleada 4
      const t0 = Date.now(), iv = setInterval(() => { player.hp = player.maxHp; if (devClearRoom()) { runXp.pending = Math.max(1, runXp.pending); clearInterval(iv); } else if (Date.now() - t0 > 15000) clearInterval(iv); }, 300);
    },
    // Lienzo Cero: última ronda del Asalto de Jefes (las carreras DEV no marcan récord)
    lz: (b) => go('bossrush', { dev: { round: 3, ...(+b.dataset.h < 1 ? { lienzoHp: +b.dataset.h } : {}) } }),
    rush: () => go('bossrush', { dev: { round: 0 } }),
    ab20: () => go('abyss', { dev: { room: 19 } }),
    abw: (b) => go('abyss', { dev: { room: +b.dataset.w - 1 } }),
    nmopen: () => { save.nightmare.open = true; writeSave(); refresh(); toast('DEV', 'Modo Pesadilla ★★★★ abierto en los 3 mundos (Mapa › nivel de la etapa).'); },
    echoes: () => { save.abyssEchoes += 500; writeSave(); refresh(); toast('DEV', '+500 Ecos del Abismo: gástalos en el Altar (Abismo › Preparación).'); },
    achk: () => { const n = checkAchievements(); refresh(); toast('DEV', n ? 'Logros nuevos desbloqueados: míralos en Códice › Logros.' : 'Sin logros nuevos por ahora.'); },
    seals: () => { save.drops.sellos = Math.max(save.drops.sellos || 0, 5); writeSave(); refresh(); toast('DEV', '5 Sellos del Lienzo: reclama a Kromi Anomalía en el Vestidor.'); },
    w3open: () => { save.tryW3 = true; writeSave(); refresh(); toast('DEV', 'Fortaleza de Obsidiana abierta en el selector de modos.'); },
  };
  for (const b of root.querySelectorAll('[data-dev]')) b.onclick = () => { sfxTap(); acts[b.dataset.dev]?.(b); };
}

// Menú DEV en partida (Pulido Isaac: fuera del HUD de combate). Aparece SOLO con la Pausa abierta, o con el
// atajo de teclado ` (o F2) en local. Pantalla de combate limpia.
let chip = null, forced = false;
// inPlay(): true solo durante una partida · paused(): la Pausa está abierta
export function initDevChip(inPlay = () => true, paused = () => false) {
  if (!LOCAL_DEV || chip) return;
  chip = document.createElement('div');
  chip.id = 'dev-chip';
  chip.className = 'hidden';
  chip.innerHTML = `<b>DEV</b><button type="button" data-c="ulti">${svgIcon('rainbow')} ULTI</button><button type="button" data-c="lord">JEFE −15 %</button><button type="button" data-c="hp">${svgIcon('heart')} VIDA</button><button type="button" data-c="doors">${svgIcon('door')} PUERTAS</button><button type="button" data-c="spec">${svgIcon('spectrum')} 5 COLORES</button>`;
  chip.style.cssText = 'bottom:auto;top:calc(var(--u) * 8 + env(safe-area-inset-top))';
  document.body.appendChild(chip);
  chip.addEventListener('pointerdown', (e) => e.stopPropagation());
  chip.onclick = (e) => {
    const c = e.target.closest('button')?.dataset.c;
    if (!c) return;
    if (c === 'ulti') { player.rbCd = 0; addRainbowCharge(1); }
    if (c === 'hp') player.hp = player.maxHp;
    if (c === 'spec') spectrumOn();   // Espectro Total al instante (cualquier modo, solo DEV)
    if (c === 'doors') devClearRoom();   // despeja la sala: Puertas de Ruta (etapas) o portales
    if (c === 'lord') {
      const l = enemies.find((q) => q.alive && (q.type === 'lord_monocromo' || q.type === 'lienzo_cero'));
      if (l) { l.invul = false; damageEnemy(l, l.max * 0.15, 0, 1, { quiet: true }); }
    }
  };
  // Consola: kromiDev.espectro() activa los 5 colores ya · kromiDev.ultra(true) garantiza la carta en el Abismo (oleada 4+)
  window.kromiDev = { espectro: () => spectrumOn(), ultra: (on = true) => { ULTRA.force = !!on; return ULTRA; } };
  addEventListener('keydown', (e) => { if (e.key === '`' || e.key === 'F2') { forced = !forced; e.preventDefault(); } });
  setInterval(() => {
    const lobby = document.getElementById('lobby');
    chip.classList.toggle('hidden', !inPlay() || !lobby || !lobby.classList.contains('hidden') || !(paused() || forced));
  }, 250);
}
