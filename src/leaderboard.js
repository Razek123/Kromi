// Ranking SEMANAL del Abismo Infinito (Kromi v1.0): Top 20 de la semana ISO + tu posición.
// Firestore: abyss_weekly_leaderboard/{YYYY-Www}/entries/{uid} (firebase/leaderboardService.js). Se reinicia
// solo cada lunes (semana nueva = colección nueva). Solo se sube un puntaje si supera tu récord de la semana
// (save.lb: se comprueba en local antes de tocar la red y otra vez en el servicio).
// En el Sandbox Local / simulador (MOCK) todo vive en localStorage: nada viaja a Firebase.
import { save, writeSave } from './storage.js';
import { beta, betaReady, MOCK } from './firebase/betaShared.js';
import { LOCAL_DEV } from './firebase/localDev.js';
import { PROP_IMG, imgOr, aspectSrc, spriteUrl } from './assets.js';
import { svgIcon } from './ui/icons.js';
import { sfxTap } from './audio.js';
import { isFounder } from './founders.js';
import { profileTitle, pinnedBadges, bannerKey, BANNERS } from './profile.js';
import { levelInfo } from './progress.js';
import { badgeChips } from './ui/profileUI.js';
import { costumeById } from './customization.js';

// Semana ISO 8601: el jueves de la semana decide el año
export function isoWeek(d = new Date()) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const w = Math.ceil(((t - y0) / 86400000 + 1) / 7);
  return `${t.getUTCFullYear()}-W${String(w).padStart(2, '0')}`;
}
// Perfil de Pintor en cada fila: aspecto favorito (equipado), título e insignias fijadas (≤ 3)
const me = () => ({ username: beta.username || 'Kromi', founder: isFounder(), challenger: !!save.lienzo,
  favoriteSkinId: save.cos?.set || 'none', equippedTitleId: String(profileTitle() || '').slice(0, 40),
  pinnedBadges: pinnedBadges().slice(0, 3), level: levelInfo().lv | 0, banner: bannerKey() });

// ---------- Simulador (localStorage) ----------
const MKEY = 'kromi_lb_mock_v2';
const BOTS = [['PrismaRex', 31, 31840, 'skin_anomalia', 'Retador del Lienzo', ['fundador', 'retador', 'anomalia'], 'violet'], ['TintaLoca', 27, 27510, 'skin_proto', 'Domador del Tintero', ['domador'], 'red'],
  ['Cromalia_MX', 24, 24390, 'king', 'Beta Tester Fundador', ['fundador'], 'gold'], ['Gelatina_88', 21, 21720, 'none', 'Aprendiz', [], 'mint'], ['VioletaFan', 18, 18300, 'crystal', 'Cristalero Real', ['cristalero'], 'violet'],
  ['Arkadero', 15, 15420, 'skin_prisma01', 'Aprendiz', [], 'cyan'], ['SolDorado', 12, 12260, 'none', 'Aprendiz', [], 'gold'], ['CianCiano', 9, 9180, 'none', 'Aprendiz', [], 'cyan']];
function mockDb(week) {
  let d; try { d = JSON.parse(localStorage.getItem(MKEY) || 'null'); } catch { d = null; }
  if (!d || d.week !== week) d = { week, list: BOTS.map(([username, wave, score, favoriteSkinId, equippedTitleId, pinnedBadges, banner], i) => ({ uid: 'bot' + i, username, wave, score, founder: pinnedBadges.includes('fundador'), challenger: i === 0, favoriteSkinId, equippedTitleId, pinnedBadges, level: 4 + wave, banner })) };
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
    <div class="ttl toon-text">RANKING DEL ABISMO</div><small class="wk"></small><button class="x candy" type="button" aria-label="Cerrar">${X_SVG}</button></div>
    <div class="body scroll"></div><div class="mine"></div></div>`;
  document.body.appendChild(root);
  root.addEventListener('pointerdown', (e) => e.stopPropagation());
  root.querySelector('.x').onclick = () => { sfxTap(); closeLeaderboard(); };
  root.addEventListener('click', (e) => {
    if (e.target === root) { closeLeaderboard(); return; }
    const r = e.target.closest?.('.lrow[data-r]');
    if (r && rows[+r.dataset.r]) { sfxTap(); quickCard(rows[+r.dataset.r].x, rows[+r.dataset.r].i); }
  });
}
// Insignias de la fila: las fijadas en el Perfil; filas antiguas (sin pinnedBadges) usan founder/challenger
const rowBadges = (x) => (Array.isArray(x.pinnedBadges) ? x.pinnedBadges : [x.founder && 'fundador', x.challenger && 'retador'].filter(Boolean)).slice(0, 3);
// Retrato: aspecto favorito o, por defecto, el sprite real de Kromi Clásico (nunca un aro vacío)
export const CLASSIC_KROMI = () => spriteUrl('kromi-idle.webp');
const thumb = (x) => { const src = (x.favoriteSkinId && x.favoriteSkinId !== 'none' && aspectSrc(x.favoriteSkinId)) || CLASSIC_KROMI(); return `<img src="${src}" alt="" draggable="false" onerror="if(!this.dataset.f){this.dataset.f=1;this.src='${CLASSIC_KROMI()}'}">`; };
// Medallas SVG cel-shaded del podio: #1 con corona de oro, #2 plata y #3 bronce con listón
const MEDAL = [['#FFD23F', '#D99A00', '#FFE98F'], ['#D6DEEB', '#8E99B3', '#F1F4FA'], ['#E08E52', '#A55A28', '#F4B888']];
export function medalSvg(n) {
  const [c, d, l] = MEDAL[n - 1];
  const top = n === 1
    ? '<path d="M6 13 8 3l5 5 3-7 3 7 5-5 2 10z" fill="#FFD23F" stroke="#232136" stroke-width="2.2" stroke-linejoin="round"/><path d="M9 11h14" stroke="#D99A00" stroke-width="2" stroke-linecap="round"/>'
    : `<path d="M8 1h7l3 13h-7z" fill="${n === 2 ? '#5B8CFF' : '#E84A5F'}" stroke="#232136" stroke-width="2" stroke-linejoin="round"/><path d="M17 1h7l-3 13h-7z" fill="${n === 2 ? '#3E63C9' : '#B8324A'}" stroke="#232136" stroke-width="2" stroke-linejoin="round"/>`;
  return `<svg class="medal m${n}" viewBox="0 0 32 38" aria-label="Puesto ${n}">${top}<circle cx="16" cy="25" r="11" fill="${c}" stroke="#232136" stroke-width="2.5"/><circle cx="16" cy="25" r="7.4" fill="${d}"/><path d="M10.4 22.5a6.4 6.4 0 0 1 5.6-4" stroke="${l}" stroke-width="2" fill="none" stroke-linecap="round"/><text x="16" y="29.2" text-anchor="middle" font-size="11" font-weight="900" font-family="system-ui,sans-serif" fill="#fff" stroke="#232136" stroke-width="2.4" paint-order="stroke">${n}</text></svg>`;
}
// Color del Título por rareza: oro (Fundador/Retador), violeta (rangos), cian (logros)
const titleColor = (t) => (/fundador|retador/i.test(t) ? '#FFD23F' : /aprendiz|alquimista|maestro|leyenda|pintor/i.test(t) || !t ? '#B9A6FF' : '#6FE3F0');
let rows = [];
const row = (x, i, mine) => { rows.push({ x, i }); const t = x.equippedTitleId || ''; return `<button type="button" class="lrow ${mine ? 'me' : ''} ${i < 3 ? 'p' + (i + 1) : ''}" data-r="${rows.length - 1}"><span class="pos">${i < 3 ? medalSvg(i + 1) : `<b>${i + 1}</b>`}</span><span class="kt">${thumb(x)}</span>
  <span class="who"><span class="nm"><b class="un">@${esc(x.username)}</b>${mine ? '<em class="you">TÚ</em>' : ''}</span><small class="tt" style="color:${titleColor(t)}">${esc(t)}</small><span class="bds">${badgeChips(rowBadges(x))}</span></span>
  <span class="wv"><small>OLEADA</small><b>${x.wave | 0}</b></span><span class="sc"><small>PUNTAJE</small><b>${(x.score | 0).toLocaleString('es')}</b></span></button>`; };

// Tarjeta pública rápida (tocar una fila): solo datos de la propia fila del Ranking
function quickCard(x, i) {
  const B = BANNERS[x.banner] || BANNERS.mint, skin = costumeById(x.favoriteSkinId);
  const q = document.createElement('div');
  q.className = 'lb-card';
  const bd = rowBadges(x), t = x.equippedTitleId || 'Pintor de Cromalia';
  const slots = [0, 1, 2].map((k) => (bd[k] ? `<span class="slot">${badgeChips([bd[k]])}</span>` : '<span class="slot empty"></span>')).join('');
  q.innerHTML = `<div class="qc" style="--bn:${B.c}"><button class="x candy" type="button" aria-label="Cerrar">${X_SVG}</button>
    <div class="qhead"><span class="qrank">${i < 3 ? medalSvg(i + 1) : `<b>#${i + 1}</b>`}</span><span class="qid"><b class="un">@${esc(x.username)}</b><span class="tt" style="color:${titleColor(t)}">${esc(t)}</span></span></div>
    <div class="qb"><span class="qk">${thumb(x)}</span>${x.level ? `<span class="qlv"><small>NV</small><b>${x.level | 0}</b></span>` : ''}</div>
    <div class="qi">
      <div class="qs"><span><small>PUESTO</small><b>#${i + 1}</b></span><span><small>OLEADA</small><b>${x.wave | 0}</b></span><span><small>PUNTAJE</small><b>${(x.score | 0).toLocaleString('es')}</b></span></div>
      <div class="qv"><small>INSIGNIAS</small><div class="slots">${slots}</div></div>
      <span class="qa">Aspecto <b>${esc(skin?.name || 'Kromi Clásico')}</b></span></div></div>`;
  const close = () => { q.remove(); };
  q.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (e.target === q) close(); });
  q.querySelector('.x').onclick = () => { sfxTap(); close(); };
  root.appendChild(q);
}

const X_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/></svg>';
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
    rows = [];
    body.innerHTML = top.length ? top.map((x, i) => row(x, i, x.uid === uid)).join('') : '<div class="count">Nadie ha bajado al Abismo esta semana. ¡Sé el primero!</div>';
    mine.innerHTML = m ? `<span>Tu posición</span>${row(m, rank - 1, true)}` : `<span>Aún no tienes puntaje esta semana. Tu mejor run sube sola al terminar.</span>`;
  } catch { body.innerHTML = '<div class="count">No se pudo cargar el Ranking. Inténtalo de nuevo más tarde.</div>'; }
}
export function closeLeaderboard() {
  if (!root || root.classList.contains('hidden')) return;
  root.querySelector('.lb-card')?.remove();
  root.classList.add('hidden'); document.body.classList.remove('modal');
}
