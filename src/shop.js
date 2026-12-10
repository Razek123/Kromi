// Tienda de Mejoras (DOM + CSS caramelo): ventana vertical mobile-first con las 5 mejoras del GDD §8.
// Cada compra se aplica en el acto a las estadísticas reales de Kromi y se guarda.
import { UPGRADES, UPGRADE_IDS, MAX_LEVEL, level, nextCost, buyUpgrade } from './upgrades.js';
import { ESSENCE_URL } from './assets.js';
import { COLORS } from './config.js';
import { sfxFanfare, sfxDeny, sfxTap } from './audio.js';
import { haptic } from './fx.js';

const O = COLORS.outline;
const ICON = {
  stomach: `<svg viewBox="-20 -22 40 44"><path d="M0-17C8-6 12 0 12 6A12 12 0 0 1-12 6C-12 0-8-6 0-17Z" fill="#fff" stroke="${O}" stroke-width="3.5" stroke-linejoin="round"/><path d="M-11 2H11" stroke="#FF4D6D" stroke-width="4"/><path d="M-11.6 8H11.6" stroke="#29C5F6" stroke-width="4"/><path d="M-9 14H9" stroke="#FFD23F" stroke-width="4"/><path d="M0-17C8-6 12 0 12 6A12 12 0 0 1-12 6C-12 0-8-6 0-17Z" fill="none" stroke="${O}" stroke-width="3.5" stroke-linejoin="round"/></svg>`,
  magnet: `<svg viewBox="-20 -20 40 40"><path d="M-12 10V-2A12 12 0 0 1 12-2V10H4V-2A4 4 0 0 0-4-2V10Z" fill="#FF4D6D" stroke="${O}" stroke-width="3.5" stroke-linejoin="round"/><path d="M-12 4H-4V10H-12ZM4 4H12V10H4Z" fill="#fff" stroke="${O}" stroke-width="3" stroke-linejoin="round"/><path d="M-16-12L-12-8M16-12L12-8M0-18V-14" stroke="#29C5F6" stroke-width="3" stroke-linecap="round"/></svg>`,
  rainbow: `<svg viewBox="-24 -22 48 36"><g fill="none" stroke-linecap="round"><path d="M-18 8A18 18 0 0 1 18 8" stroke="${O}" stroke-width="16"/><path d="M-18 8A18 18 0 0 1 18 8" stroke="#FF4D6D" stroke-width="4.5"/><path d="M-13.5 8A13.5 13.5 0 0 1 13.5 8" stroke="#FFD23F" stroke-width="4.5"/><path d="M-9 8A9 9 0 0 1 9 8" stroke="#29C5F6" stroke-width="4.5"/></g></svg>`,
  heart: `<svg viewBox="-20 -20 40 40"><path d="M0 15C-20 2-16-14-6-14C-2-14 0-10 0-8C0-10 2-14 6-14C16-14 20 2 0 15Z" fill="#FF7AA8" stroke="${O}" stroke-width="3.5" stroke-linejoin="round"/><path d="M-3 0H3M0-3V3" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/><ellipse cx="-8" cy="-7" rx="3.5" ry="2" fill="#fff" transform="rotate(-30 -8 -7)"/></svg>`,
  speed: `<svg viewBox="-22 -20 44 40"><path d="M4-14C11-4 14 1 14 6A10 10 0 0 1-6 6C-6 1-3-4 4-14Z" fill="#57D9A3" stroke="${O}" stroke-width="3.5" stroke-linejoin="round"/><path d="M-19-4H-9M-21 3H-10M-18 10H-8" stroke="${O}" stroke-width="3.2" stroke-linecap="round"/><ellipse cx="1" cy="0" rx="2" ry="3.5" fill="#fff"/></svg>`,
};

let root = null, closeCb = null, getPlayer = null;
const cards = {};

export function initShop(playerRef) {
  getPlayer = () => playerRef;
  root = document.createElement('div');
  root.id = 'shop';
  root.className = 'hidden';
  root.innerHTML = `
    <div class="panel candy">
      <div class="head">
        <div class="ttl toon-text">TIENDA</div>
        <div class="bal candy"><img src="${ESSENCE_URL}" alt=""><b>0</b></div>
        <button class="x candy" type="button" aria-label="Cerrar">✕</button>
      </div>
      <div class="list scroll">
        ${UPGRADE_IDS.map((id) => `
          <div class="up candy" data-id="${id}" style="--c:${UPGRADES[id].color}">
            <div class="ico">${ICON[id]}</div>
            <div class="info">
              <div class="nm">${UPGRADES[id].name}</div>
              <div class="fx"></div>
              <div class="lv"><span class="segs">${'<i></i>'.repeat(MAX_LEVEL)}</span><b></b></div>
            </div>
            <button class="buy candy" type="button"><img src="${ESSENCE_URL}" alt=""><b></b></button>
          </div>`).join('')}
      </div>
    </div>`;
  document.body.appendChild(root);
  root.querySelector('.x').onclick = () => { sfxTap(); closeShop(); };
  root.addEventListener('pointerdown', (e) => e.stopPropagation());
  for (const id of UPGRADE_IDS) {
    const c = root.querySelector(`[data-id="${id}"]`);
    cards[id] = { el: c, fx: c.querySelector('.fx'), segs: [...c.querySelectorAll('.segs i')], lv: c.querySelector('.lv b'), buy: c.querySelector('.buy'), cost: c.querySelector('.buy b') };
    cards[id].buy.onclick = () => tryBuy(id);
  }
}

function tryBuy(id) {
  const p = getPlayer(), c = cards[id];
  if (buyUpgrade(id, p)) {
    sfxFanfare();
    render();
    c.el.classList.remove('bought'); void c.el.offsetWidth; c.el.classList.add('bought');
    const seg = c.segs[level(id) - 1];
    seg?.animate([{ transform: 'scale(.2)' }, { transform: 'scale(1.5)' }, { transform: 'scale(1)' }], { duration: 420, easing: 'cubic-bezier(.3,1.9,.45,1)' });
    haptic([15, 30, 15]);
  } else {
    sfxDeny();
    c.buy.classList.remove('no'); void c.buy.offsetWidth; c.buy.classList.add('no');
  }
}

function render() {
  const p = getPlayer();
  root.querySelector('.bal b').textContent = p.essence;
  for (const id of UPGRADE_IDS) {
    const c = cards[id], l = level(id), cost = nextCost(id), U = UPGRADES[id];
    c.fx.textContent = cost === null ? `¡Al máximo! ${U.fx(l)}` : `→ ${U.fx(l + 1)}`;
    c.segs.forEach((s, i) => s.classList.toggle('on', i < l));
    c.lv.textContent = `NV ${l}/${MAX_LEVEL}`;
    c.el.classList.toggle('max', cost === null);
    c.buy.classList.toggle('poor', cost !== null && p.essence < cost);
    c.cost.textContent = cost === null ? 'MÁX' : cost;
  }
}

export function openShop(onClose) {
  closeCb = onClose || null;
  render();
  root.classList.remove('hidden');
  document.body.classList.add('modal');   // el toast baja para no tapar la cabecera
  root.querySelector('.panel').animate([{ transform: 'scale(.6)', opacity: 0 }, { transform: 'scale(1.04)', opacity: 1 }, { transform: 'scale(1)' }],
    { duration: 380, easing: 'cubic-bezier(.3,1.6,.45,1)' });
}

export function closeShop() {
  if (root.classList.contains('hidden')) return;
  root.classList.add('hidden');
  document.body.classList.remove('modal');
  const cb = closeCb; closeCb = null;
  cb?.();
}

export const shopOpen = () => root && !root.classList.contains('hidden');
