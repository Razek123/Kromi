// ASALTO DE JEFES (Kromi v1.0): 4 rondas seguidas contra el reloj y SIN revivir.
//   1 · Tintero Mayor Furioso · 2 · Reina de Cristal Furiosa · 3 · Lord Monocromo Furioso · 4 · Lienzo Cero
// Entre rondas, 2 pedestales reales (events.js): «Pedestal de Vida» (cura 40 %) o «Pedestal del Riesgo»
// (1 mejora de alto riesgo). Cronómetro MM:SS.cc arriba al centro; el mejor tiempo (MM:SS) se ve en el
// Mapa de Cromalia y en el Santuario. Se desbloquea al vencer a Lord Monocromo (3-3).
// La pelea la dirige dungeon.js (modo 'bossrush'); aquí viven las rondas, el reloj y el récord.
import { save, writeSave } from './storage.js';
import { TINTERO, REINA } from './data/bosses.js';
import { LORD } from './data/fortress.js';
import { LIENZO_CERO as LIENZO } from './data/lienzoCero.js';
import { PROP_IMG, imgOr } from './assets.js';
import { svgIcon } from './ui/icons.js';

// Furiosos: +25 % de vida y la Maestría ★★★ de ritmo (dungeon.js › setDifficulty(3))
export const RUSH = { hpMul: 1.25, diff: 3, between: 1.6 };
export const ROUNDS = [
  { type: 'tintero', skin: 'pradera', bar: 'TINTERO MAYOR FURIOSO', intro: { ...TINTERO.intro, title: 'Tintero Mayor Furioso', color: '#B57BFF' } },
  { type: 'reina', skin: 'crystal', bar: 'REINA DE CRISTAL FURIOSA', intro: { ...REINA.intro, title: 'Reina de Cristal Furiosa' } },
  { type: 'lord_monocromo', skin: 'obsidian', bar: 'LORD MONOCROMO FURIOSO', intro: { ...LORD.intro, title: 'Lord Monocromo Furioso' } },
  { type: 'lienzo_cero', skin: 'obsidian', bar: LIENZO.hpBarName, intro: LIENZO.intro },
];
export const rush = { on: false, round: 0, t: 0, dev: false };

export const rushUnlocked = () => save.monocromo || save.stages.includes('3-3');
// Centésimas → MM:SS.cc (reloj) · MM:SS (récord en botones)
export function fmtRush(cs, short = false) {
  const t = Math.max(0, Math.round(cs)), m = Math.floor(t / 6000), s = Math.floor((t % 6000) / 100), c = t % 100;
  const mm = String(Math.min(99, m)).padStart(2, '0'), ss = String(s).padStart(2, '0');
  return short ? `${mm}:${ss}` : `${mm}:${ss}.${String(c).padStart(2, '0')}`;
}
export const rushBestTxt = () => (save.rush.best ? fmtRush(save.rush.best, true) : '--:--');

// Botón «ASALTO DE JEFES» (Mapa de Cromalia y Santuario): insignia del Retador + mejor tiempo
export function rushButtonHtml(cls = '') {
  const lock = !rushUnlocked();
  return `<button type="button" class="rush-btn candy ${cls} ${lock ? 'lk' : ''}" data-rush="1">
    <span class="ri">${imgOr(PROP_IMG.challenger, svgIcon('trophy'))}</span>
    <span class="rt"><b>ASALTO DE JEFES</b><small>${lock ? `${svgIcon('lock')} Vence a Lord Monocromo (3-3)` : `Récord ${rushBestTxt()}`}</small></span></button>`;
}

export function startRush(round = 0, dev = false) {
  Object.assign(rush, { on: true, round, t: 0, dev });
  save.rush.runs++; writeSave();
  timerEl(true);
}
export const rushRound = () => ROUNDS[rush.round] || ROUNDS[0];
export const rushLast = () => rush.round >= ROUNDS.length - 1;
export function rushNext() { rush.round = Math.min(ROUNDS.length - 1, rush.round + 1); }
export function rushTick(dt) { if (rush.on) rush.t += dt; paintTimer(); }
// Fin: { cs, record } (record solo si ganó la carrera completa; las de DEV desde otra ronda no cuentan)
export function stopRush(win) {
  if (!rush.on) return null;
  rush.on = false;
  timerEl(false);
  const cs = Math.round(rush.t * 100);
  if (!win) return { cs, record: false };
  save.rush.wins++;
  const record = !rush.dev && (!save.rush.best || cs < save.rush.best);   // las carreras del panel DEV no marcan récord
  if (record) save.rush.best = cs;
  writeSave();
  return { cs, record };
}
export function abortRush() { if (rush.on) { rush.on = false; timerEl(false); } }

// ---------- Cronómetro (DOM) ----------
let el = null, lastTxt = '';
function timerEl(on) {
  if (!el) {
    el = document.createElement('div');
    el.id = 'rush-timer';
    el.className = 'hidden';
    el.innerHTML = `<span class="ri">${imgOr(PROP_IMG.challenger, svgIcon('trophy'))}</span><b class="rr"></b><span class="rc"></span>`;
    document.body.appendChild(el);
  }
  el.classList.toggle('hidden', !on);
  lastTxt = '';
  paintTimer();
}
function paintTimer() {
  if (!el || !rush.on) return;
  const txt = fmtRush(rush.t * 100);
  if (txt === lastTxt) return;
  lastTxt = txt;
  el.querySelector('.rr').textContent = `RONDA ${rush.round + 1}/${ROUNDS.length}`;
  el.querySelector('.rc').textContent = txt;
}
