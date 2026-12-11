// Tienda Prisma: 4 paquetes de Gemas Prisma (modal panorámico del Santuario).
// BILLING_MODE (data/seasons.js) decide el flujo:
//   'beta_simulated' → banner "MODO BETA · Compras simuladas sin cobro real ($0)"; al tocar un paquete se
//                      explica que es una prueba sin costo, y al confirmar se acreditan las Gemas al instante.
//                      Cada apertura, toque, confirmación y cancelación queda en localStorage
//                      (betaShopAnalytics) para medir qué paquetes llaman más la atención.
//   'live_payments'  → reservado para el Lanzamiento Oficial v1.0 (sin pasarela aún: la tienda queda cerrada).
import { save, writeSave } from './storage.js';
import { BILLING_MODE, isBetaBilling, GEM_PACKS } from './data/seasons.js';
import { spriteUrl, imgOr } from './assets.js';
import { sfxTap, sfxFanfare, sfxCoin, sfxDeny } from './audio.js';
import { haptic } from './fx.js';

const AKEY = 'betaShopAnalytics';
const LOG_MAX = 120;
const GEM_ICON = (cls = '') => imgOr('season/gem_pack_1.webp', '💎', cls);

// ---------- Analítica local (solo Beta, nunca sale del dispositivo) ----------
function readA() {
  let a = null;
  try { a = JSON.parse(localStorage.getItem(AKEY) || 'null'); } catch { a = null; }
  if (!a || typeof a !== 'object' || a.v !== 1) a = { v: 1, opens: 0, packs: {}, log: [] };
  if (!a.packs || typeof a.packs !== 'object') a.packs = {};
  if (!Array.isArray(a.log)) a.log = [];
  return a;
}
function track(ev, id = null) {
  const a = readA();
  if (ev === 'open') a.opens++;
  if (id) {
    const P = (a.packs[id] ||= { taps: 0, buys: 0, cancels: 0, gems: 0 });
    if (ev === 'tap') P.taps++;
    if (ev === 'buy') { P.buys++; P.gems += GEM_PACKS.find((p) => p.id === id)?.gems || 0; }
    if (ev === 'cancel') P.cancels++;
    P.last = Date.now();
  }
  a.log.push({ e: ev, id, t: Date.now() });
  if (a.log.length > LOG_MAX) a.log.splice(0, a.log.length - LOG_MAX);
  try { localStorage.setItem(AKEY, JSON.stringify(a)); } catch { /* sin espacio: no pasa nada */ }
}
export const betaShopAnalytics = readA;

// ---------- DOM ----------
let root = null, onChange = null, pending = null, balAnim = 0;
function build() {
  root = document.createElement('div');
  root.id = 'gemshop';
  root.className = 'lb-modal hidden';
  root.innerHTML = `
    <div class="panel candy">
      <div class="head">
        <div class="ttl toon-text">TIENDA PRISMA</div>
        <div class="gbal">${GEM_ICON()}<b>0</b></div>
        <button class="x candy" type="button" aria-label="Cerrar">✕</button>
      </div>
      <div class="beta-banner"><b>MODO BETA</b> · Compras simuladas sin cobro real ($0)</div>
      <div class="packs">
        ${GEM_PACKS.map((p, i) => `
          <button class="pack candy" type="button" data-id="${p.id}" style="--d:${i * 70}ms">
            ${p.tag ? `<span class="ptag">${p.tag}</span>` : ''}
            <span class="pimg">${imgOr(`season/${p.id}.webp`, '💎')}</span>
            <span class="pnm">${p.name}</span>
            <span class="pg">${GEM_ICON('mini')}<b>${p.gems}</b></span>
            <span class="pp"><s>${p.price}</s><em>${isBetaBilling() ? 'BETA $0' : 'PRÓXIMAMENTE'}</em></span>
          </button>`).join('')}
      </div>
      <div class="gconf hidden">
        <div class="gc-box candy">
          <span class="gc-img"></span>
          <div class="gc-txt">
            <b class="gc-t"></b>
            <span class="gc-d">Esto es una <b>prueba de tienda</b> de la Beta: <b>no se cobra nada</b> ($0) y no se pide ningún dato de pago. Las Gemas se acreditan al instante para que pruebes la Temporada.</span>
            <div class="two"><button class="btn-big candy gc-yes" type="button"><span>CONFIRMAR · $0</span></button><button class="btn-big candy gc-no" type="button"><span>CANCELAR</span></button></div>
          </div>
        </div>
      </div>
    </div>`;
  document.body.appendChild(root);
  root.addEventListener('pointerdown', (e) => e.stopPropagation());
  root.querySelector('.x').onclick = () => { sfxTap(); closeGemShop(); };
  root.addEventListener('click', (e) => { if (e.target === root) closeGemShop(); });
  for (const b of root.querySelectorAll('.pack')) b.onclick = () => tapPack(b.dataset.id, b);
  root.querySelector('.gc-no').onclick = () => { sfxTap(); if (pending) track('cancel', pending); hideConfirm(); };
  root.querySelector('.gc-yes').onclick = confirmBuy;
}

function paintBal(v = save.gems) { root.querySelector('.gbal b').textContent = v; }

export function openGemShop(cb) {
  if (!root) build();
  onChange = cb || null;
  hideConfirm();
  paintBal();
  root.classList.toggle('closed', !isBetaBilling());
  root.classList.remove('hidden');
  document.body.classList.add('modal');
  track('open');
}
export function closeGemShop() {
  if (!root) return;
  root.classList.add('hidden');
  hideConfirm();
  if (!document.querySelector('.lb-modal:not(.hidden)')) document.body.classList.remove('modal');
}
export const gemShopOpen = () => !!root && !root.classList.contains('hidden');

function tapPack(id, btn) {
  const P = GEM_PACKS.find((p) => p.id === id);
  if (!isBetaBilling()) {   // 'live_payments' aún sin pasarela: nada se vende
    sfxDeny();
    btn.classList.remove('no'); void btn.offsetWidth; btn.classList.add('no');
    return;
  }
  sfxTap(); haptic(10);
  track('tap', id);
  pending = id;
  const C = root.querySelector('.gconf');
  C.querySelector('.gc-img').innerHTML = imgOr(`season/${id}.webp`, '💎');
  C.querySelector('.gc-t').innerHTML = `${P.name} · ${P.gems} Gemas Prisma <small>(${P.price} → $0 en Beta)</small>`;
  C.classList.remove('hidden');
}
function hideConfirm() { pending = null; root?.querySelector('.gconf').classList.add('hidden'); }

function confirmBuy() {
  if (!pending || BILLING_MODE !== 'beta_simulated') return;
  const id = pending, P = GEM_PACKS.find((p) => p.id === id);
  hideConfirm();
  const from = save.gems;
  save.gems += P.gems;
  writeSave();
  track('buy', id);
  sfxFanfare(true); haptic([15, 30, 15, 30, 50]);
  flyGems(root.querySelector(`.pack[data-id="${id}"]`), 8);
  countUp(from, save.gems);
  onChange?.(P);
}

// Gemas que vuelan del paquete al contador (solo transform) y contador que sube
function flyGems(from, n) {
  const a = from.getBoundingClientRect(), b = root.querySelector('.gbal').getBoundingClientRect();
  for (let i = 0; i < n; i++) {
    const g = document.createElement('img');
    g.src = spriteUrl('season/gem_pack_1.webp'); g.className = 'fly-coin fly-gem';
    const x0 = a.left + a.width / 2 + (Math.random() - 0.5) * 40, y0 = a.top + a.height * 0.4;
    g.style.left = x0 + 'px'; g.style.top = y0 + 'px';
    document.body.appendChild(g);
    const dx = b.left + b.width * 0.25 - x0, dy = b.top + b.height / 2 - y0;
    const an = g.animate([
      { transform: 'translate(-50%,-50%) scale(.3) rotate(0deg)', opacity: 0 },
      { transform: `translate(calc(-50% + ${(Math.random() - 0.5) * 90}px), calc(-50% - ${30 + Math.random() * 50}px)) scale(1.15) rotate(90deg)`, opacity: 1, offset: 0.3 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.6) rotate(200deg)`, opacity: 1 },
    ], { duration: 620 + i * 55, easing: 'cubic-bezier(.5,0,.6,1)' });
    an.onfinish = () => { g.remove(); if (i % 2 === 0) sfxCoin(); };
  }
}
function countUp(a, b) {
  cancelAnimationFrame(balAnim);
  const t0 = performance.now(), D = 900, box = root.querySelector('.gbal');
  const step = (t) => {
    const k = Math.min(1, (t - t0) / D), e = 1 - (1 - k) ** 3;
    paintBal(Math.round(a + (b - a) * e));
    if (k < 1) balAnim = requestAnimationFrame(step);
    else box.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.25)' }, { transform: 'scale(1)' }], { duration: 320 });
  };
  balAnim = requestAnimationFrame(step);
}
