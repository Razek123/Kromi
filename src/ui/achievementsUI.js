// v1.0 · Logros: aviso superior no intrusivo (3 s, trofeo del Abismo, sin emojis) y pestaña LOGROS del Códice
// (contador X/16, filtros, barras de progreso, RECLAMAR y RECLAMAR TODO).
import { ACHIEVEMENTS, ACH_TOTAL, ACH_CATS, achIcon, achCount, achClaimable, achProgress, achUnlocked, achClaimed, rewardText, claimAchievement, claimAllAchievements } from '../achievements.js';
import { spriteUrl, imgOr, ACH_IMG } from '../assets.js';
import { svgIcon } from './icons.js';
import './abyss.css';

// ---------- Aviso (cola, 3 s cada uno) ----------
const q = [];
let el = null;
export function achToast(a) {
  q.push(a);
  if (q.length === 1) next();
}
// FASE 3: el aviso espera a que se cierren los modales grandes (Tienda, Estación, Preparación, Perfil)
const BLOCKERS = '#gemshop:not(.hidden), #ab-station:not(.hidden), #ab-prep:not(.hidden), #profile:not(.hidden)';
function next() {
  const a = q[0];
  if (!a) return;
  if (document.querySelector(BLOCKERS)) { setTimeout(next, 700); return; }
  if (!el) {
    el = document.createElement('div');
    el.id = 'logro-toast';
    el.innerHTML = `<span class="por"><img alt="" draggable="false"></span><div class="tx"><b class="k">LOGRO DESBLOQUEADO</b><span class="n"></span><small class="r"></small></div>`;
    document.body.appendChild(el);
    el.querySelector('img').onerror = function () { this.style.visibility = 'hidden'; };
  }
  const img = el.querySelector('img');
  img.style.visibility = '';
  img.src = spriteUrl(ACH_IMG[achIcon(a)]);
  el.querySelector('.n').textContent = a.name;
  el.querySelector('.r').textContent = `${rewardText(a)} · Reclámalo en Códice › Logros`;
  el.classList.remove('show'); void el.offsetWidth;
  el.classList.add('show');
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => { q.shift(); next(); }, 260); }, 3000);
}

// ---------- Pestaña LOGROS del Códice ----------
let filter = 'all';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function achievementsHtml() {
  const list = ACHIEVEMENTS.filter((A) => filter === 'all' || A.cat === filter);
  const ready = achClaimable(), n = achCount();
  return `<div class="ach-wrap">
    <aside class="ach-side">
      <div class="ach-total"><small>LOGROS</small><b>${n}<i> / ${ACH_TOTAL}</i></b>
        <div class="ach-tbar"><i style="width:${Math.round((n / ACH_TOTAL) * 100)}%"></i></div></div>
      <div class="ach-filters">${Object.entries(ACH_CATS).map(([k, t]) => `<button type="button" class="ach-f ${filter === k ? 'on' : ''}" data-af="${k}">${t}</button>`).join('')}</div>
      <button type="button" class="ach-all ${ready ? '' : 'off'}" data-claimall ${ready ? '' : 'disabled'}>RECLAMAR TODO${ready ? ` · ${ready}` : ''}</button>
    </aside>
    <div class="ach-grid">${list.map((A) => {
      const p = achProgress(A), got = achUnlocked(A.id), cl = achClaimed(A.id);
      return `<div class="ach ${got ? 'got' : 'pend'} ${cl ? 'done' : ''}">
        <span class="ai">${imgOr(ACH_IMG[achIcon(A)], svgIcon('trophy'))}</span>
        <div class="at"><b>${esc(A.name)}</b><span>${esc(A.desc)}</span>
          <div class="prog"><div class="bar"><i style="width:${Math.round((p / A.goal) * 100)}%"></i></div><em>${p}/${A.goal}</em></div>
          <small>${rewardText(A)}</small></div>
        ${cl ? `<span class="ok">${svgIcon('check')}</span>` : `<button type="button" class="claim" data-claim="${A.id}" ${got ? '' : 'disabled'}>RECLAMAR</button>`}
      </div>`;
    }).join('') || '<div class="ach-empty">Nada por aquí todavía.</div>'}</div>
  </div>`;
}
// Delegado de clics de la pestaña (devuelve true si hay que redibujar)
export function achievementsClick(e, player, onGain) {
  const f = e.target.closest('[data-af]');
  if (f) { filter = f.dataset.af; return true; }
  const c = e.target.closest('[data-claim]');
  if (c && claimAchievement(c.dataset.claim, player)) { onGain?.(1); return true; }
  if (e.target.closest('[data-claimall]')) { const n = claimAllAchievements(player); if (n) onGain?.(n); return true; }
  return false;
}
