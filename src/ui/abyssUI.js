// v1.0 · Abismo PRO (UI DOM): Estación de descanso tras cada jefe y Preparación de la incursión.
//  · Estación: Mercader del Abismo (Esencia de la incursión) · Guardar y Salir · Extraer Botín / Descender.
//  · Preparación: CONTINUAR INCURSIÓN (si hay una guardada) · Pactos de Riesgo · Bendiciones Pre-Run ·
//    Altar del Abismo (mejoras permanentes con Ecos). Paneles anchos a 2 columnas (landscape).
import './abyss.css';
import { svgIcon } from './icons.js';
import { save } from '../storage.js';
import { PACTS, PACT_IDS, MERCHANT, scoreMul } from '../abyssPro.js';
import { ECHO_UP, ECHO_UP_IDS, echoLevel, echoCost, buyEchoUp, ECHO_BLESS, MAX_BLESS, toggleBless } from '../abyssEchoes.js';
import { sfxTap, sfxDeny, sfxFanfare } from '../audio.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function modal(id) {
  let r = document.getElementById(id);
  if (!r) {
    r = document.createElement('div');
    r.id = id;
    r.className = 'ab-modal hidden';
    r.addEventListener('pointerdown', (e) => e.stopPropagation());
    document.body.appendChild(r);
  }
  return r;
}
const deny = (b) => { sfxDeny(); b?.classList.remove('no'); void b?.offsetWidth; b?.classList.add('no'); };

// ---------- Estación de descanso ----------
// o = { wave, runEss(), prices:{heal,slot,level,epic}, can(id), cards():[{id,name,lv,max}], mult, nextMult, pending,
//       onBuy(id, arg) → bool, onSave(), onExtract(), onDescend() }
let st = null;
export function showStation(o) {
  st = o;
  const r = modal('ab-station');
  r.classList.remove('hidden');
  document.body.classList.add('modal');
  renderStation();
}
export function hideStation() { const r = document.getElementById('ab-station'); r?.classList.add('hidden'); document.body.classList.remove('modal'); }
export const stationShown = () => !!document.getElementById('ab-station') && !document.getElementById('ab-station').classList.contains('hidden');
function renderStation(pickLevel = false) {
  const o = st, r = modal('ab-station');
  const ess = o.runEss();
  r.innerHTML = `<div class="ab-panel candy">
    <div class="ab-head"><div class="ttl toon-text">ESTACIÓN DEL ABISMO</div><span class="ab-sub">Oleada ${o.wave} superada · Puntaje ×${scoreMul().toFixed(2)}</span>
      <span class="ab-bal">${svgIcon('drop')}<b>${ess}</b><small>Esencia de incursión</small></span></div>
    <div class="ab-cols">
      <div class="ab-col">
        <div class="ab-k">${svgIcon('bag')} MERCADER DEL ABISMO</div>
        ${pickLevel ? `<div class="ab-pick">${o.cards().map((c) => `<button type="button" class="ab-chip" data-lv="${c.id}">${esc(c.name)} <i>Nv ${c.lv}→${c.lv + 1}</i></button>`).join('') || '<small>No hay cartas para subir.</small>'}<button type="button" class="ab-chip back" data-back>VOLVER</button></div>`
        : Object.entries(MERCHANT).map(([id, M]) => {
          const p = o.prices[id], ok = o.can(id);
          return `<button type="button" class="ab-item candy ${ok && ess >= p ? '' : 'off'}" data-buy="${id}"><span class="ic">${svgIcon(M.icon)}</span>
            <span class="tx"><b>${M.name}</b><small>${ok ? M.txt : 'No disponible'}</small></span><span class="pr">${svgIcon('drop')}${p}</span></button>`;
        }).join('')}
      </div>
      <div class="ab-col">
        <button type="button" class="ab-big save candy" data-save><span class="ic">${svgIcon('flag')}</span><span class="tx"><b>GUARDAR Y SALIR</b><small>Congela la incursión. Continúa desde el Santuario.</small></span></button>
        <button type="button" class="ab-big extract candy" data-extract><span class="ic">${svgIcon('chest')}</span><span class="tx"><b>EXTRAER BOTÍN</b><small>Termina vivo: 100 % de recompensas · +${o.pending} Ecos</small></span></button>
        <button type="button" class="ab-big descend candy" data-descend><span class="ic">${svgIcon('spiral')}</span><span class="tx"><b>DESCENDER ×${o.nextMult.toFixed(2)}</b><small>Sigue bajando: más puntaje y más Ecos</small></span></button>
      </div>
    </div></div>`;
  r.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.buy) {
      if (b.dataset.buy === 'level') { if (!o.can('level') || o.runEss() < o.prices.level) { deny(b); return; } sfxTap(); renderStation(true); return; }
      if (o.onBuy(b.dataset.buy)) { sfxFanfare(); if (stationShown()) renderStation(); } else deny(b);
      return;
    }
    if (b.dataset.lv) { if (o.onBuy('level', b.dataset.lv)) { sfxFanfare(); renderStation(); } else deny(b); return; }
    if ('back' in b.dataset) { sfxTap(); renderStation(); return; }
    if ('save' in b.dataset) { sfxTap(); hideStation(); o.onSave(); return; }
    if ('extract' in b.dataset) { sfxTap(); hideStation(); o.onExtract(); return; }
    if ('descend' in b.dataset) { sfxTap(); hideStation(); o.onDescend(); }
  };
}

// ---------- Preparación de la incursión (Santuario → Abismo) ----------
// o = { onStart(pacts), onResume(), onClose() }
let prepTab = 'bless', pacts = [];
export function showAbyssPrep(o) {
  pacts = save.abyssPacts.filter((p) => PACTS[p]);
  const r = modal('ab-prep');
  r.classList.remove('hidden');
  document.body.classList.add('modal');
  const close = () => { r.classList.add('hidden'); document.body.classList.remove('modal'); };
  const render = () => {
    const S = save.abyssSuspend;
    const mul = 1 + pacts.reduce((a, p) => a + PACTS[p].score, 0);
    r.innerHTML = `<div class="ab-panel candy">
      <div class="ab-head"><div class="ttl toon-text">ABISMO INFINITO</div><span class="ab-sub">Récord: oleada ${save.abyssBest}</span>
        <span class="ab-bal echo">${svgIcon('spiral')}<b>${save.abyssEchoes}</b><small>Ecos del Abismo</small></span>
        <button class="x candy" type="button" data-close aria-label="Cerrar">${svgIcon('close')}</button></div>
      <div class="ab-cols">
        <div class="ab-col">
          ${S ? `<button type="button" class="ab-big resume candy" data-resume><span class="ic">${svgIcon('door')}</span><span class="tx"><b>CONTINUAR INCURSIÓN (OLEADA ${S.wave + 1})</b><small>Puntaje guardado ${S.score | 0} · ${S.pacts?.length || 0} pacto(s)</small></span></button>` : ''}
          <div class="ab-k">${svgIcon('skull')} PACTOS DE RIESGO <small>elige 0–3 · ×${mul.toFixed(2)} Ranking${pacts.length ? ' · +30 % Ecos' : ''}</small></div>
          ${PACT_IDS.map((id) => { const P = PACTS[id], on = pacts.includes(id); return `<button type="button" class="ab-item candy pact ${on ? 'on' : ''}" data-pact="${id}"><span class="ic">${svgIcon(P.icon)}</span><span class="tx"><b>${P.name}</b><small>${P.txt}</small></span><span class="pr">+${Math.round(P.score * 100)}%</span></button>`; }).join('')}
          <button type="button" class="ab-big start candy" data-start><span class="ic">${svgIcon('swords')}</span><span class="tx"><b>${S ? 'NUEVA INCURSIÓN' : 'COMENZAR'}</b><small>${S ? 'Descarta la incursión guardada' : 'Ciclos de 20 oleadas · Estación tras cada jefe'}</small></span></button>
        </div>
        <div class="ab-col">
          <div class="ab-tabs"><button type="button" class="${prepTab === 'bless' ? 'on' : ''}" data-tab="bless">BENDICIONES ${save.abyssBless.length}/${MAX_BLESS}</button><button type="button" class="${prepTab === 'altar' ? 'on' : ''}" data-tab="altar">ALTAR DEL ABISMO</button></div>
          <div class="ab-list">
          ${prepTab === 'bless' ? Object.entries(ECHO_BLESS).map(([id, B]) => { const on = save.abyssBless.includes(id); return `<button type="button" class="ab-item candy ${on ? 'on' : ''}" data-bless="${id}"><span class="ic">${svgIcon(B.icon)}</span><span class="tx"><b>${B.name}</b><small>${B.txt}</small></span><span class="pr">${on ? svgIcon('check') : `${svgIcon('spiral')}${B.cost}`}</span></button>`; }).join('') + '<small class="ab-note">Una sola incursión · se consumen al entrar.</small>'
          : ECHO_UP_IDS.map((id) => { const U = ECHO_UP[id], l = echoLevel(id), c = echoCost(id); return `<button type="button" class="ab-item candy ${c === null ? 'max' : save.abyssEchoes >= c ? '' : 'off'}" data-up="${id}"><span class="ic">${svgIcon('up')}</span><span class="tx"><b>${U.name} <i>Nv ${l}/${U.max}</i></b><small>${c === null ? U.fx(l) : '→ ' + U.fx(l + 1)}</small></span><span class="pr">${c === null ? 'MÁX' : `${svgIcon('spiral')}${c}`}</span></button>`; }).join('') + '<small class="ab-note">Mejoras permanentes: solo valen dentro del Abismo.</small>'}
          </div>
        </div>
      </div></div>`;
  };
  r.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) { if (e.target === r) { close(); o.onClose?.(); } return; }
    const d = b.dataset;
    if ('close' in d) { sfxTap(); close(); o.onClose?.(); return; }
    if (d.tab) { sfxTap(); prepTab = d.tab; render(); return; }
    if (d.pact) { sfxTap(); pacts = pacts.includes(d.pact) ? pacts.filter((p) => p !== d.pact) : [...pacts, d.pact].slice(-3); render(); return; }
    if (d.bless) { if (toggleBless(d.bless)) { sfxTap(); render(); } else deny(b); return; }
    if (d.up) { if (buyEchoUp(d.up)) { sfxFanfare(); render(); } else deny(b); return; }
    if ('resume' in d) { sfxTap(); close(); o.onResume(); return; }
    if ('start' in d) { sfxTap(); save.abyssPacts = pacts.slice(); close(); o.onStart(pacts.slice()); }
  };
  render();
}
