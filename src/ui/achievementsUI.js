// v1.0 · Logros: aviso superior no intrusivo (3 s, trofeo del Abismo, sin emojis) y pestaña LOGROS del Códice
// (contador X/16, filtros, barras de progreso, RECLAMAR y RECLAMAR TODO).
import { ACHIEVEMENTS, ACH_TOTAL, ACH_CATS, achCount, achClaimable, achProgress, achUnlocked, achClaimed, rewardText, claimAchievement, claimAllAchievements } from '../achievements.js';
import { spriteUrl, PROP_IMG } from '../assets.js';
import { svgIcon } from './icons.js';
import './abyss.css';

// ---------- Aviso (cola, 3 s cada uno) ----------
const q = [];
let el = null;
export function achToast(a) {
  q.push(a);
  if (q.length === 1) next();
}
function next() {
  const a = q[0];
  if (!a) return;
  if (!el) {
    el = document.createElement('div');
    el.id = 'logro-toast';
    el.className = 'candy';
    el.innerHTML = `<span class="por"><img alt="" draggable="false"></span><div class="tx"><b class="k">LOGRO DESBLOQUEADO</b><span class="n"></span><small class="r"></small></div>`;
    document.body.appendChild(el);
    const img = el.querySelector('img');
    img.onerror = () => { img.style.display = 'none'; };
    img.src = spriteUrl(PROP_IMG.trophy);
  }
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
  const list = ACHIEVEMENTS.filter((A) => filter === 'all' || (filter === 'todo' ? achUnlocked(A.id) && !achClaimed(A.id) : A.cat === filter));
  const ready = achClaimable();
  return `<div class="ach-top"><div class="count">Logros <b>${achCount()}/${ACH_TOTAL}</b></div>
      <div class="ach-filters">${Object.entries({ ...ACH_CATS, todo: 'Por reclamar' }).map(([k, n]) => `<button type="button" class="pf-chip ${filter === k ? 'on' : ''}" data-af="${k}">${n}</button>`).join('')}</div>
      <button type="button" class="ach-all candy ${ready ? '' : 'off'}" data-claimall ${ready ? '' : 'disabled'}>RECLAMAR TODO${ready ? ` (${ready})` : ''}</button></div>
    <div class="ach-grid">${list.map((A) => {
      const p = achProgress(A), got = achUnlocked(A.id), cl = achClaimed(A.id);
      return `<div class="ach ${got ? 'got' : 'lock'} ${cl ? 'done' : ''}">
        <span class="ai">${got ? svgIcon('trophy') : svgIcon('lock')}</span>
        <div class="at"><b>${esc(A.name)}</b><span>${esc(A.desc)}</span>
          <div class="bar"><i style="width:${Math.round((p / A.goal) * 100)}%"></i><em>${p}/${A.goal}</em></div>
          <small>${rewardText(A)}</small></div>
        ${cl ? `<span class="ok">${svgIcon('check')}</span>` : `<button type="button" class="claim candy" data-claim="${A.id}" ${got ? '' : 'disabled'}>RECLAMAR</button>`}
      </div>`;
    }).join('') || '<div class="count">Nada por aquí todavía.</div>'}</div>`;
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
