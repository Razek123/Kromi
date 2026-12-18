// Ranking SEMANAL del Abismo Infinito (Kromi v1.0): Top 20 de la semana ISO + tu posición.
// Firestore: abyss_weekly_leaderboard/{YYYY-Www}/entries/{uid} (firebase/leaderboardService.js). Se reinicia
// solo cada lunes (semana nueva = colección nueva). Solo se sube un puntaje si supera tu récord de la semana
// (save.lb: se comprueba en local antes de tocar la red y otra vez en el servicio).
// En el Sandbox Local / simulador (MOCK) todo vive en localStorage: nada viaja a Firebase.
import { save, writeSave } from './storage.js';
import { beta, betaReady, MOCK } from './firebase/betaShared.js';
import { LOCAL_DEV } from './firebase/localDev.js';
import { PROP_IMG, imgOr } from './assets.js';
import { svgIcon } from './ui/icons.js';
import { sfxTap } from './audio.js';
import { isFounder } from './founders.js';

// Semana ISO 8601: el jueves de la semana decide el año
export function isoWeek(d = new Date()) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const w = Math.ceil(((t - y0) / 86400000 + 1) / 7);
  return `${t.getUTCFullYear()}-W${String(w).padStart(2, '0')}`;
}
const me = () => ({ username: beta.username || 'Kromi', founder: isFounder(), challenger: !!save.lienzo });

// ---------- Simulador (localStorage) ----------
const MKEY = 'kromi_lb_mock_v1';
const BOTS = [['PrismaRex', 31, 31840], ['TintaLoca', 27, 27510], ['Cromalia_MX', 24, 24390], ['Gelatina_88', 21, 21720], ['VioletaFan', 18, 18300], ['Arkadero', 15, 15420], ['SolDorado', 12, 12260], ['CianCiano', 9, 9180]];
function mockDb(week) {
  let d; try { d = JSON.parse(localStorage.getItem(MKEY) || 'null'); } catch { d = null; }
  if (!d || d.week !== week) d = { week, list: BOTS.map(([username, wave, score], i) => ({ uid: 'bot' + i, username, wave, score, founder: i % 3 === 0, challenger: i === 0 })) };
  return d;
}
const mockApi = {
  async submitWeekly(week, e) {
    const d = mockDb(week), uid = beta.uid || 'local-dev', cur = d.list.find((x) => x.uid === uid);
    if (cur && cur.score >= e.score) return false;
    if (cur) Object.assign(cur, e); else d.list.push({ uid, ...e });
    localStorage.setItem(MKEY, JSON.stringify(d));
    return true;
  },
  async loadWeekly(week, n = 20) {
    const d = mockDb(week), uid = beta.uid || 'local-dev', all = [...d.list].sort((a, b) => b.score - a.score);
    const i = all.findIndex((x) => x.uid === uid);
    return { top: all.slice(0, n), me: i >= 0 ? all[i] : null, rank: i + 1 };
  },
};
const api = () => (MOCK || LOCAL_DEV ? Promise.resolve(mockApi) : import('./firebase/leaderboardService.js'));
const online = () => MOCK || LOCAL_DEV || (betaReady() && !beta.offline);

// Al terminar una run del Abismo (dungeon.js): solo si mejora el récord semanal
export async function submitAbyssScore(wave, score) {
  const week = isoWeek();
  if (save.lb.week !== week) save.lb = { week, best: 0, wave: 0 };
  if (!(score > save.lb.best)) return false;
  save.lb.best = score; save.lb.wave = wave; writeSave();
  if (!online()) return false;
  try { return await (await api()).submitWeekly(week, { ...me(), wave, score }); } catch { return false; }
}

// ---------- Panel ----------
let root = null;
function build() {
  root = document.createElement('div');
  root.id = 'lboard';
  root.className = 'lb-modal hidden';
  root.innerHTML = `<div class="panel candy"><div class="head"><span class="lbt">${imgOr(PROP_IMG.trophy, svgIcon('trophy'))}</span>
    <div class="ttl toon-text">RANKING DEL ABISMO</div><small class="wk"></small><button class="x candy" type="button" aria-label="Cerrar">${svgIcon('close')}</button></div>
    <div class="body scroll"></div><div class="mine"></div></div>`;
  document.body.appendChild(root);
  root.addEventListener('pointerdown', (e) => e.stopPropagation());
  root.querySelector('.x').onclick = () => { sfxTap(); closeLeaderboard(); };
  root.addEventListener('click', (e) => { if (e.target === root) closeLeaderboard(); });
}
const badges = (x) => `${x.founder ? '<i class="bdg f">FUNDADOR</i>' : ''}${x.challenger ? '<i class="bdg c">RETADOR</i>' : ''}`;
const row = (x, i, mine) => `<div class="lrow ${mine ? 'me' : ''} ${i < 3 ? 'p' + (i + 1) : ''}"><b class="pos">${i + 1}</b><span class="who">@${esc(x.username)}${badges(x)}</span><span class="wv">Oleada <b>${x.wave | 0}</b></span><span class="sc">${(x.score | 0).toLocaleString('es')}</span></div>`;
const esc = (s) => String(s ?? '').replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));

export async function openLeaderboard() {
  if (!root) build();
  const week = isoWeek();
  root.querySelector('.wk').textContent = `Semana ${week} · se reinicia el lunes`;
  const body = root.querySelector('.body'), mine = root.querySelector('.mine');
  body.innerHTML = '<div class="count">Cargando…</div>'; mine.innerHTML = '';
  root.classList.remove('hidden');
  document.body.classList.add('modal');
  if (!online()) { body.innerHTML = '<div class="count">Inicia sesión y conéctate a internet para ver el Ranking semanal.</div>'; return; }
  try {
    const { top, me: m, rank } = await (await api()).loadWeekly(week, 20);
    const uid = beta.uid || 'local-dev';
    body.innerHTML = top.length ? top.map((x, i) => row(x, i, x.uid === uid)).join('') : '<div class="count">Nadie ha bajado al Abismo esta semana. ¡Sé el primero!</div>';
    mine.innerHTML = m ? `<span>Tu posición</span>${row(m, rank - 1, true)}` : `<span>Aún no tienes puntaje esta semana. Tu mejor run sube sola al terminar.</span>`;
  } catch { body.innerHTML = '<div class="count">No se pudo cargar el Ranking. Inténtalo de nuevo más tarde.</div>'; }
}
export function closeLeaderboard() {
  if (!root || root.classList.contains('hidden')) return;
  root.classList.add('hidden'); document.body.classList.remove('modal');
}
