// Beta · PERFIL DE PINTOR (se abre tocando «NV X · NIVEL DE PINTOR» en el Santuario).
// Panorámico en 2 columnas: a la izquierda la tarjeta pública (renderProfileCard, la misma que pintará el
// futuro Ranking leyendo users/{uid}/publicProfile/card) con título y estandarte editables; a la derecha
// las estadísticas y los accesos que antes tapaban el pedestal (@usuario, Bóveda, vincular correo, bugs).
import { svgIcon } from './icons.js';
import './profile.css';
import { save, writeSave } from '../storage.js';
import { levelInfo } from '../progress.js';
import { rankInfo } from '../ranks.js';
import { beta } from '../firebase/betaShared.js';
import { aspectSrc, spriteUrl, imgOr } from '../assets.js';
const CLASSIC = () => spriteUrl('kromi-idle.webp');
import { costumeById, trailById } from '../customization.js';
import { BOSS_DROPS } from '../data/bossDrops.js';
import { BANNERS, BADGES, MAX_BADGES, publicProfile, profileTitles, earnedBadges, toggleBadge } from '../profile.js';
import { queueProgressSync } from '../firebase/progressSync.js';
import { isLinked } from '../founder.js';
import { openVault, openLinkModal } from './founderUI.js';
import { openFeedback } from './feedbackUI.js';
import { sfxTap } from '../audio.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// v1.0 · chips de insignia (los usa también el Ranking)
// Placa metálica compacta (escudo) con degradado por rareza: el color base viene de BADGES[k].c
export const badgeChips = (list) => (list || []).filter((k) => BADGES[k]).map((k) => `<i class="bdg b-${k}" style="--bc:${BADGES[k].c}"><span class="bi">${svgIcon(BADGES[k].icon)}</span><span class="bn">${BADGES[k].name}</span></i>`).join('');
const stars = (n) => '★'.repeat(Math.min(3, n)) + (n > 3 ? '+' : '') || '—';

// Tarjeta pública: solo usa los campos de publicProfile() (sirve igual para otro jugador del Ranking)
export function renderProfileCard(p) {
  const B = BANNERS[p.banner] || BANNERS.mint;
  const R = rankInfo(p.rank?.pts || 0);
  const skin = (p.skin && p.skin !== 'none' && aspectSrc(p.skin)) || CLASSIC();
  const pic = `<img src="${skin}" alt="" draggable="false" onerror="if(!this.dataset.f){this.dataset.f=1;this.src='${CLASSIC()}'}">`;
  return `<div class="pf-card" style="--bn:${B.c}">
    <div class="pf-banner"><span class="pf-por">${pic}</span><span class="pf-lv"><small>NV</small><b>${p.level | 0}</b></span></div>
    <div class="pf-id">
      <b class="pf-user">${p.username ? '@' + esc(p.username) : 'Pintor sin cuenta'}</b>
      <span class="pf-title">${p.founder && p.title === 'Beta Tester Fundador' ? svgIcon('medal') : ''}${esc(p.title)}</span>
      ${p.badges?.length ? `<span class="pf-bdgs">${badgeChips(p.badges)}</span>` : ''}
      <span class="pf-rank" style="--rc:${R.c}"><img src="${spriteUrl(R.img)}" alt="" draggable="false" onerror="this.remove()"><em>${R.roman} · ${esc(p.rank?.name || R.name)}</em><small>${p.rank?.pts | 0} pts</small></span>
    </div>
  </div>`;
}

let root = null;
function host() {
  if (root) return root;
  root = document.createElement('div');
  root.id = 'profile';
  root.className = 'hidden';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (e.target === root) closeProfile(); });
  document.body.appendChild(root);
  return root;
}
let onClosed = null;
export function closeProfile() {
  if (!root || root.classList.contains('hidden')) return;
  root.classList.add('hidden');
  root.innerHTML = '';
  const f = onClosed; onClosed = null; f?.();
}
export const profileOpen = () => !!root && !root.classList.contains('hidden');

function statRows(p) {
  const I = levelInfo(p.xp);
  const drops = BOSS_DROPS.map((D) => `<span class="pf-drop">${imgOr(D.img, svgIcon(D.icon))}<b>${p.drops?.[D.key] | 0}</b></span>`).join('');
  const boss = (on, name) => `<span class="pf-boss ${on ? 'on' : ''}">${svgIcon(on ? 'check' : 'lock')}${name}</span>`;
  const T = p.trail ? trailById(p.trail) : null;
  return `
    <div class="pf-xp"><span>Nivel de Pintor <b>${I.lv}</b></span><span class="pf-bar"><i style="width:${(I.frac * 100).toFixed(1)}%"></i></span><em>${I.cur} / ${I.need} XP</em></div>
    <div class="pf-grid">
      <div class="pf-st"><small>MAESTRÍA</small><span>Pradera <b>${stars(p.mastery.pradera)}</b></span><span>Jardín <b>${stars(p.mastery.jardin)}</b></span><span>Fortaleza <b>${stars(p.mastery.fortaleza)}</b></span></div>
      <div class="pf-st"><small>JEFES</small>${boss(p.bosses.tintero, 'Tintero Mayor')}${boss(p.bosses.reina, 'Reina de Cristal')}${boss(p.bosses.lord, 'Lord Monocromo')}</div>
      <div class="pf-st"><small>RÉCORDS</small><span>Abismo <b>oleada ${p.abyssBest}</b></span><span>Enemigos <b>${p.stats.kills}</b></span><span>Incursiones <b>${p.stats.raids}</b></span><span>Reacciones <b>${p.stats.reacts}</b></span></div>
      <div class="pf-st"><small>DROPS DE JEFES</small><div class="pf-drops">${drops}</div><span>Aspecto <b>${esc(costumeById(p.skin)?.name || 'Kromi')}</b></span><span>Estela <b>${esc(T?.name || 'Ninguna')}</b></span></div>
    </div>`;
}

export function openProfile(o = {}) {
  host();
  onClosed = o.onClose || null;
  const paint = () => {
    const p = publicProfile();
    const titles = profileTitles(), earned = earnedBadges();
    const linked = isLinked(), hasUser = !!(beta.username || save.founderLink?.username);
    root.className = '';
    root.innerHTML = `<div class="pf-sheet">
      <div class="pf-head"><b class="toon-text">PERFIL DE PINTOR</b><button class="pf-x candy" type="button" aria-label="Cerrar">${svgIcon('close')}</button></div>
      <div class="pf-body">
        <div class="pf-left">
          ${renderProfileCard(p)}
          <div class="pf-pick"><small>TÍTULO</small><div class="pf-titles">${titles.map((t) => `<button type="button" class="pf-chip ${t === p.title ? 'on' : ''}" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div></div>
          ${earned.length ? `<div class="pf-pick"><small>INSIGNIAS DEL RANKING · hasta ${MAX_BADGES}</small><div class="pf-titles">${earned.map((k) => `<button type="button" class="pf-chip bd ${p.badges.includes(k) ? 'on' : ''}" data-bd="${k}">${badgeChips([k])}</button>`).join('')}</div></div>` : ''}
          <div class="pf-pick"><small>ESTANDARTE</small><div class="pf-banners">${Object.entries(BANNERS).map(([k, B]) => `<button type="button" class="pf-sw ${k === p.banner ? 'on' : ''}" data-b="${k}" style="--c:${B.c}" aria-label="${B.name}"></button>`).join('')}</div></div>
        </div>
        <div class="pf-right">
          ${statRows(p)}
          <div class="pf-acts">
            ${hasUser ? `<button class="pf-btn vault" type="button">${svgIcon('chest')}Bóveda de Fundadores</button>` : ''}
            ${linked ? '' : `<button class="pf-btn link" type="button">${svgIcon('envelope')}Vincular correo</button>`}
            <button class="pf-btn bug" type="button">${svgIcon('bug')}Reportar Bug / Opinión</button>
          </div>
          <p class="pf-note">${beta.offline ? 'Sin conexión: tu tarjeta se publica al volver la red.' : 'Así te verán los demás Pintores en el Ranking.'}</p>
        </div>
      </div>
    </div>`;
    root.querySelector('.pf-x').onclick = () => { sfxTap(); closeProfile(); };
    for (const b of root.querySelectorAll('.pf-chip:not(.bd)')) b.onclick = () => { sfxTap(); save.profile.title = b.dataset.t; writeSave(); paint(); queueProgressSync(true); };
    for (const b of root.querySelectorAll('.pf-chip.bd')) b.onclick = () => { sfxTap(); toggleBadge(b.dataset.bd); writeSave(); paint(); queueProgressSync(true); };
    for (const b of root.querySelectorAll('.pf-sw')) b.onclick = () => { sfxTap(); save.profile.banner = b.dataset.b; writeSave(); paint(); queueProgressSync(true); };
    const go = (sel, fn) => { const b = root.querySelector(sel); if (b) b.onclick = () => { sfxTap(); closeProfile(); fn(); }; };
    go('.pf-btn.vault', openVault);
    go('.pf-btn.link', () => openLinkModal());
    go('.pf-btn.bug', () => openFeedback({ contexto: 'Otro' }));
  };
  paint();
}
