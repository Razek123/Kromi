// Selector visual de Compañeros (Mapa de Cromalia y Santuario): modal mate cel-shaded con todos los
// compañeros de companions.js. Tocar uno rescatado lo equipa al instante (save + copia en la nube);
// los bloqueados muestran su silueta y la pista exacta de dónde rescatarlos (sanctuary.js › NPCS.how).
import { BUDDIES, BUDDY_IDS, ROLE_COLOR, equipBuddy, equipped, equippable, buddyImg } from '../companions.js';
import { NPCS } from '../sanctuary.js';
import { spriteUrl, w3Props } from '../assets.js';
import { sfxTap, sfxJoy, sfxDeny } from '../audio.js';
import { haptic } from '../fx.js';
import { unlockGuide } from '../unlockGuide.js';
import { queueProgressSync } from '../firebase/progressSync.js';
import { LOCK, SWAP, BUDDY_SIL } from './matIcons.js';

// ---------- Miniatura real del compañero (o silueta) ----------
let spiritUrl = '';
function thumbUrl(id) {
  const f = buddyImg(id);
  if (f) return spriteUrl(f);
  // Espíritu Prisma: su cuadro vive en el atlas del Mundo 3 → se copia una vez a una imagen
  if (id === 'npc_prism_spirit' && !spiritUrl) {
    const fr = w3Props?.npc_prism_spirit?.idle;
    if (fr?.cv) {
      try {
        const c = document.createElement('canvas');
        c.width = fr.w; c.height = fr.h;
        c.getContext('2d').drawImage(fr.cv, 0, 0);
        spiritUrl = c.toDataURL('image/webp');
      } catch { spiritUrl = ''; }
    }
  }
  return id === 'npc_prism_spirit' ? spiritUrl : '';
}
// HTML del medallón: sprite real · silueta si no hay imagen · locked oscurece el sprite
export function buddyThumb(id, locked = false) {
  const u = id ? thumbUrl(id) : '';
  if (!u) return `<span class="bp-med sil">${BUDDY_SIL}${locked ? LOCK : ''}</span>`;
  return `<span class="bp-med${locked ? ' locked' : ''}"><img src="${u}" alt="" draggable="false" onerror="this.remove()">${locked ? LOCK : ''}</span>`;
}
export const rescueHint = (id) => NPCS.find((n) => n.id === id)?.how || 'Sigue avanzando por Cromalia';
export const buddyCount = () => `${equippable().length}/${BUDDY_IDS.length}`;

// ---------- Ranura de compañero (tarjeta de etapa del Mapa) ----------
export function slotHTML() {
  const id = equipped(), B = BUDDIES[id], any = equippable().length;
  if (!any) {
    return `${buddyThumb('')}<span class="cs-txt"><small>COMPAÑERO</small><b>Sin compañero</b><span class="cs-fx">Rescata aliados en Cromalia</span></span>
      <span class="cs-pill">VER ${SWAP}<em>${buddyCount()}</em></span>`;
  }
  return `${B ? buddyThumb(id) : `<span class="bp-med sil">${BUDDY_SIL}</span>`}
    <span class="cs-txt"><small>COMPAÑERO</small><b>${B ? B.name : 'Vas sin compañero'}</b><span class="cs-fx">${B ? `Cada ${B.every} s · ${B.short}` : 'Toca para elegir un aliado'}</span></span>
    <span class="cs-pill">CAMBIAR ${SWAP}<em>${buddyCount()}</em></span>`;
}

// ---------- Modal ----------
let root = null, onChange = null;
function build() {
  root = document.createElement('div');
  root.id = 'buddypick';
  root.className = 'hidden';
  root.innerHTML = `<div class="bp-panel" role="dialog" aria-modal="true" aria-label="Elige tu compañero">
    <div class="bp-head">
      <div class="bp-title"><b>ELIGE TU COMPAÑERO</b><span class="bp-cnt"></span></div>
      <span class="bp-sub">Actúan solos durante el combate · no reciben daño</span>
      <button class="bp-none" type="button">IR SOLO</button>
      <button class="bp-x" type="button" aria-label="Cerrar">✕</button>
    </div>
    <div class="bp-grid"></div>
  </div>`;
  document.body.appendChild(root);
  root.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (e.target === root) closeBuddyPicker(); });
  root.querySelector('.bp-x').onclick = () => { sfxTap(); closeBuddyPicker(); };
  root.querySelector('.bp-none').onclick = () => { if (!equipped()) return; equipBuddy(''); sfxTap(); haptic(8); changed(); };
  root.querySelector('.bp-grid').addEventListener('click', (e) => {
    const c = e.target.closest('.bp-card');
    if (!c) return;
    const id = c.dataset.id;
    if (!equippable().includes(id)) { sfxDeny(); haptic([10, 30, 10]); c.classList.remove('no'); void c.offsetWidth; c.classList.add('no'); return; }
    if (equipped() === id) { sfxTap(); return; }
    equipBuddy(id); sfxJoy(); haptic(12);
    unlockGuide.trigger('active_companion_intro', { name: BUDDIES[id].name, img: thumbUrl(id), short: BUDDIES[id].short });
    changed();
  });
}
function changed() {
  paint();
  queueProgressSync(true);   // copia en la nube (Beta); el guardado local ya se escribió en equipBuddy
  onChange?.(equipped());
}
function paint() {
  const cur = equipped(), ok = equippable();
  root.querySelector('.bp-cnt').textContent = `${ok.length} / ${BUDDY_IDS.length}`;
  root.querySelector('.bp-none').classList.toggle('hidden', !cur);
  root.querySelector('.bp-grid').innerHTML = BUDDY_IDS.map((id) => {
    const B = BUDDIES[id], open = ok.includes(id), on = cur === id;
    const st = on ? '<span class="bp-st on">✓ EQUIPADO</span>'
      : open ? '<span class="bp-st">TOCA PARA EQUIPAR</span>'
        : `<span class="bp-st lock">${LOCK}${rescueHint(id)}</span>`;
    return `<button class="bp-card${on ? ' on' : ''}${open ? '' : ' locked'}" type="button" data-id="${id}" style="--rc:${ROLE_COLOR[B.role]}">
      ${buddyThumb(id, !open)}
      <span class="bp-info">
        <span class="bp-nm"><b>${open ? B.name : '???'}</b><i class="bp-role">${B.role}</i></span>
        <span class="bp-desc">${open ? `<em>Cada ${B.every} s.</em> ${B.desc}` : `Aliado sin rescatar · ${B.role}.`}</span>
        ${st}
      </span>
    </button>`;
  }).join('');
}
export function openBuddyPicker(o = {}) {
  if (!root) build();
  onChange = o.onChange || null;
  paint();
  root.classList.remove('hidden');
  root.querySelector('.bp-grid').scrollTop = 0;
}
export function closeBuddyPicker() { root?.classList.add('hidden'); }
export const buddyPickerOpen = () => !!root && !root.classList.contains('hidden');
