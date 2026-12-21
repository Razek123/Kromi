// v1.0 · Abismo PRO (UI DOM): Estación de descanso tras cada jefe y Preparación de la incursión.
//  · Estación: Mercader del Abismo (Esencia de la incursión) · Guardar y Salir · Extraer Botín / Descender.
//  · Preparación: CONTINUAR INCURSIÓN (si hay una guardada) · Pactos de Riesgo · Bendiciones Pre-Run ·
//    Altar del Abismo (mejoras permanentes con Ecos). Paneles anchos a 2 columnas (landscape).
import './abyss.css';
import { svgIcon } from './icons.js';
import { imgOr, PROP_IMG, ESSENCE_URL } from '../assets.js';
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
  document.body.classList.add('modal', 'st-on');
  renderStation();
}
export function hideStation() { const r = document.getElementById('ab-station'); r?.classList.add('hidden'); document.body.classList.remove('modal', 'st-on'); }
export const stationShown = () => !!document.getElementById('ab-station') && !document.getElementById('ab-station').classList.contains('hidden');
// Props reales (npm run slice-v1-assets): sprite con respaldo SVG si el archivo no carga
const PROP_OF = { heal: 'heal', slot: 'slot', level: 'level', epic: 'epic' };
const prop = (k, fb, cls = 'pi') => imgOr(PROP_IMG[k], svgIcon(fb), cls);
export const echoIcon = (cls = 'ei') => prop('echo', 'spiral', cls);
function renderStation(pickLevel = false) {
  const o = st, r = modal('ab-station');
  const ess = o.runEss(), cycle = Math.max(1, Math.ceil(o.wave / 20));
  r.innerHTML = `<div class="ab-panel st-panel">
    <div class="st-head"><div class="ttlw"><div class="ttl toon-text">ESTACIÓN DEL ABISMO</div>
      <span class="st-pill">Oleada ${o.wave} superada · Ciclo ${cycle} · Puntaje ×${scoreMul().toFixed(2)}</span></div>
      <span class="st-bals"><span class="st-bal ess"><img src="${ESSENCE_URL}" alt="" draggable="false"><b>${ess}</b><small>Esencia de incursión</small></span>
      <span class="st-bal echo">${echoIcon()}<b>${o.pending}</b><small>Ecos del Abismo</small></span></span></div>
    <div class="ab-cols st-cols">
      <div class="ab-col">
        <div class="st-k">MERCADER DEL ABISMO</div>
        ${pickLevel ? `<div class="ab-pick">${o.cards().map((c) => `<button type="button" class="ab-chip" data-lv="${c.id}">${esc(c.name)} <i>Nv ${c.lv}→${c.lv + 1}</i></button>`).join('') || '<small>No hay cartas para subir.</small>'}<button type="button" class="ab-chip back" data-back>VOLVER</button></div>`
        : Object.entries(MERCHANT).map(([id, M]) => {
          const p = o.prices[id], ok = o.can(id), afford = ess >= p;
          return `<button type="button" class="st-item ${ok && afford ? '' : 'off'}" data-buy="${id}"><span class="pic">${prop(PROP_OF[id], M.icon)}</span>
            <span class="tx"><b>${M.name}</b><small>${ok ? M.txt : 'Ya comprado o no aplica'}</small></span>
            <span class="pr ${ok && !afford ? 'short' : ''}"><img src="${ESSENCE_URL}" alt="" draggable="false">${p}</span></button>`;
        }).join('')}
      </div>
      <div class="ab-col">
        <div class="st-k">DECISIONES DE INCURSIÓN</div>
        <button type="button" class="st-dec save" data-save><span class="pic">${prop('waystone', 'flag')}</span><span class="tx"><b>GUARDAR Y SALIR</b><small>Congela la incursión para continuar desde el Santuario.</small></span></button>
        <button type="button" class="st-dec extract" data-extract><span class="pic">${prop('chest', 'chest')}</span><span class="tx"><b>EXTRAER BOTÍN</b><small>Termina vivo: 100 % de recompensas y +${o.pending} Ecos asegurados.</small></span></button>
        <button type="button" class="st-dec descend" data-descend><span class="pic">${prop('portal', 'spiral')}</span><span class="tx"><b>DESCENDER ×${o.nextMult.toFixed(2)}</b><small>Baja al siguiente tramo: mayor multiplicador y mejores botines.</small></span></button>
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
    r.innerHTML = `<div class="ab-panel hub-panel">
      <div class="hub-head"><div class="ttl toon-text">ABISMO INFINITO</div><span class="hub-rec">Récord: Oleada ${save.abyssBest}</span>
        ${S ? `<span class="hub-saved">INCURSIÓN GUARDADA · OL. ${S.wave + 1}</span>` : ''}<span class="hub-gap"></span>
        <span class="st-bal echo">${echoIcon()}<b>${save.abyssEchoes}</b><small>Ecos del Abismo</small></span>
        <button class="hub-x" type="button" data-close aria-label="Cerrar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/></svg></button></div>
      <div class="ab-cols hub-cols">
        <div class="ab-col">
          ${S ? `<button type="button" class="hub-card resume" data-resume><span class="pic">${prop('waystone', 'door')}</span><span class="tx"><b>CONTINUAR INCURSIÓN (OLEADA ${S.wave + 1})</b><small>Puntaje guardado ${S.score | 0} · ${S.pacts?.length || 0} pacto(s)</small></span></button>` : ''}
          <div class="hub-k">PACTOS DE RIESGO <small>0–3 · ×${mul.toFixed(2)} Ranking${pacts.length ? ' · +30 % Ecos' : ''}</small></div>
          ${PACT_IDS.map((id) => { const P = PACTS[id], on = pacts.includes(id); return `<button type="button" class="hub-card pact ${on ? 'on' : ''}" data-pact="${id}"><span class="pic">${prop('pact_' + id, P.icon)}</span><span class="tx"><b>${P.name}</b><small>${P.txt}</small></span><span class="hub-badge">+${Math.round(P.score * 100)}%</span></button>`; }).join('')}
          <button type="button" class="hub-card start" data-start><span class="pic">${prop('newRun', 'swords')}</span><span class="tx"><b>${S ? 'NUEVA INCURSIÓN' : 'COMENZAR INCURSIÓN'}</b><small>${S ? 'Descarta la incursión guardada' : 'Ciclos de 20 oleadas · Estación tras cada jefe'}</small></span></button>
        </div>
        <div class="ab-col">
          <div class="hub-seg"><button type="button" class="${prepTab === 'bless' ? 'on' : ''}" data-tab="bless">BENDICIONES ${save.abyssBless.length}/${MAX_BLESS}</button><button type="button" class="${prepTab === 'altar' ? 'on' : ''}" data-tab="altar">ALTAR DEL ABISMO</button></div>
          <div class="ab-list">
          ${prepTab === 'bless' ? Object.entries(ECHO_BLESS).map(([id, B]) => { const on = save.abyssBless.includes(id); return `<button type="button" class="hub-card bless ${on ? 'on' : ''}" data-bless="${id}"><span class="pic">${prop('bless_' + id, B.icon)}</span><span class="tx"><b>${B.name}</b><small>${B.txt}</small></span><span class="hub-cost ${on ? 'ok' : ''}">${on ? '<b>ACTIVA</b>' : `${echoIcon()}<b>${B.cost}</b>`}</span></button>`; }).join('') + '<small class="hub-note">Una sola incursión · se consumen al entrar.</small>'
          : ECHO_UP_IDS.map((id) => { const U = ECHO_UP[id], l = echoLevel(id), c = echoCost(id); return `<button type="button" class="hub-card altar ${c === null ? 'max' : save.abyssEchoes >= c ? '' : 'off'}" data-up="${id}"><span class="pic">${prop('altar_' + id, 'up')}</span><span class="tx"><b>${U.name} <i>Nv ${l}/${U.max}</i></b><small>${c === null ? U.fx(l) : '→ ' + U.fx(l + 1)}</small></span><span class="hub-cost">${c === null ? '<b>MÁX</b>' : `${echoIcon()}<b>${c}</b>`}</span></button>`; }).join('') + '<small class="hub-note">Mejoras permanentes: solo valen dentro del Abismo.</small>'}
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
