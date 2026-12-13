// v1.0 — Panel «DEV v1.0» (Ajustes del Santuario) y chip DEV en partida.
// SOLO existe con el Sandbox Local activo (firebase/localDev.js: VITE_LOCAL_DEV_MODE=true + localhost/LAN).
// Todo lo que toca es el guardado LOCAL de este navegador: Firebase ni se inicializa en este modo.
//  · Ir directo al Mundo 1 (Asalto), Mundo 2 (Jardín) o Mundo 3 (Fortaleza).
//  · Desbloquear los 15 Aspectos y las 6 Estelas de Luz para probarlos en el Vestidor y en combate.
//  · Lord Monocromo directo en Fase 1, 2, 3 o justo antes del Colapso de Color.
//  · En partida: Ulti instantánea, Lord −15 % y vida llena.
import { LOCAL_DEV } from './firebase/localDev.js';
import { save, writeSave } from './storage.js';
import { COSTUMES, TRAILS } from './data/costumes.js';
import { player, addRainbowCharge } from './player.js';
import { enemies, damageEnemy } from './enemies.js';
import { sfxTap } from './audio.js';
import { devShowSpirit } from './sanctuary.js';
import { unlockGuide } from './unlockGuide.js';
import { maybeLobbyTour } from './tutorial.js';

export const devOn = () => LOCAL_DEV;

export function devPanelHtml() {
  if (!LOCAL_DEV) return '';
  return `<div class="dev-v1">
    <b>🛠 DEV v1.0 · sandbox local (@DevArkaden)</b>
    <div class="row"><button type="button" data-dev="w1">IR AL MUNDO 1</button><button type="button" data-dev="w2">IR AL MUNDO 2</button><button type="button" data-dev="w3">IR AL MUNDO 3</button></div>
    <div class="row"><button type="button" data-dev="lord1">LORD · FASE 1</button><button type="button" data-dev="lord2">LORD · FASE 2</button><button type="button" data-dev="lord3">LORD · FASE 3</button><button type="button" data-dev="lordc">LORD · COLAPSO</button></div>
    <div class="row"><button type="button" data-dev="tut">PROBAR TUTORIAL</button><button type="button" data-dev="bintro">PROBAR INTRO DE JEFE</button><button type="button" data-dev="uguide">VER EJEMPLO DE DESBLOQUEO</button><button type="button" data-dev="tour">VER RECORRIDO SANTUARIO</button></div>
    <div class="row"><button type="button" class="alt" data-dev="aspects">DESBLOQUEAR 15 ASPECTOS</button><button type="button" class="alt" data-dev="trails">DESBLOQUEAR 6 ESTELAS</button><button type="button" class="alt" data-dev="w3open">ABRIR MUNDO 3 EN EL MENÚ</button><button type="button" class="alt" data-dev="spirit">VER ESPÍRITU PRISMA</button></div>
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
    w3open: () => { save.tryW3 = true; writeSave(); refresh(); toast('DEV', 'Fortaleza de Obsidiana abierta en el selector de modos.'); },
  };
  for (const b of root.querySelectorAll('[data-dev]')) b.onclick = () => { sfxTap(); acts[b.dataset.dev]?.(); };
}

// Chip DEV en partida (arriba a la izquierda, bajo la vida: lejos de los sticks y del cartel de sala): visible solo fuera del Santuario
let chip = null;
// inPlay(): true solo durante una partida (no en título, intro ni Santuario)
export function initDevChip(inPlay = () => true) {
  if (!LOCAL_DEV || chip) return;
  chip = document.createElement('div');
  chip.id = 'dev-chip';
  chip.className = 'hidden';
  chip.innerHTML = '<button type="button" data-c="ulti">🌈 ULTI</button><button type="button" data-c="lord">LORD −15 %</button><button type="button" data-c="hp">♥ VIDA</button>';
  chip.style.cssText = 'bottom:auto;top:calc(var(--u) * 78 + env(safe-area-inset-top))';   // bajo la píldora de sala y el combo
  document.body.appendChild(chip);
  chip.addEventListener('pointerdown', (e) => e.stopPropagation());
  chip.onclick = (e) => {
    const c = e.target.closest('button')?.dataset.c;
    if (!c) return;
    if (c === 'ulti') { player.rbCd = 0; addRainbowCharge(1); }
    if (c === 'hp') player.hp = player.maxHp;
    if (c === 'lord') {
      const l = enemies.find((q) => q.alive && q.type === 'lord_monocromo');
      if (l) { l.invul = false; damageEnemy(l, l.max * 0.15, 0, 1, { quiet: true }); }
    }
  };
  setInterval(() => {
    const lobby = document.getElementById('lobby');
    chip.classList.toggle('hidden', !inPlay() || !lobby || !lobby.classList.contains('hidden'));
  }, 500);
}
