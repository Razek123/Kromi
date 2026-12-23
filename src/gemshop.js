// Tienda Prisma (v1.0 FASE 3): oscura y mate (#1b182c), con props reales y cero pay-to-win.
//   Fila superior: Cofre Diario Gratis (anuncio con recompensa / VIP / gratis en iPhone) + VIP Sin Anuncios.
//   Paquetes de Google Play: Bienvenida (una vez), Bolsa Prisma (150 = Pase) y Cofre Mega Prisma.
//   Aspectos Míticos: se compran con Gemas en cualquier plataforma.
// Canal de pago (billing.js › payChannel):
//   'play' Android nativo: el botón abre la hoja de Google Play; RESTAURAR COMPRAS visible.
//   'sim'  simulador local o Beta ($0): confirmación propia y entrega al instante (con analítica local).
//   'none' iPhone/Web: sin botones de pago; nota discreta y estado VIP/Fundador sincronizado desde Firebase.
import './ui/shop.css';
import { svgIcon } from './ui/icons.js';
import { save } from './storage.js';
import { isBetaBilling, WELCOME_PACK as W, SHOP_MYTHICS } from './data/seasons.js';
import { spriteUrl, imgOr, aspectSrc, PROP_IMG, ESSENCE_URL } from './assets.js';
import { costumeById, trailById, owned, buyWithGems } from './customization.js';
import { RARITY } from './data/costumes.js';
import { sfxTap, sfxFanfare, sfxCoin, sfxDeny } from './audio.js';
import { haptic } from './fx.js';
import { SKUS, payChannel, purchase, restorePurchases, ownsSku, isVip, priceOf, loadPrices, showRestore } from './billing.js';
import { claimDailyChest, dailyLeft, fmtLeft, adLabel, adIcon, DAILY_REWARD } from './ads.js';
import { isFounder } from './profile.js';

const AKEY = 'betaShopAnalytics';
const LOG_MAX = 120;
const GEM_ICON = (cls = '') => imgOr('season/gem_pack_1.webp', svgIcon('gem'), cls);
const X_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/></svg>';
const propImg = (k, fb = 'gem') => imgOr(PROP_IMG[k] || `season/${k}.webp`, svgIcon(fb));
const PACKS = ['welcome', 'gems_small', 'gems_mega'];

// ---------- Analítica local (solo dispositivo) ----------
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
    if (ev === 'buy') { P.buys++; P.gems += SKUS[id]?.gems || 0; }
    if (ev === 'cancel') P.cancels++;
    P.last = Date.now();
  }
  a.log.push({ e: ev, id, t: Date.now() });
  if (a.log.length > LOG_MAX) a.log.splice(0, a.log.length - LOG_MAX);
  try { localStorage.setItem(AKEY, JSON.stringify(a)); } catch { /* sin espacio: no pasa nada */ }
}
export const betaShopAnalytics = readA;

// ---------- DOM ----------
let root = null, onChange = null, pending = null, balAnim = 0, tick = 0;
const ch = () => payChannel();
// Beta: $0 · simulador local: precio de referencia · Android: precio localizado de Google Play
const priceTag = (k) => (ch() === 'sim' ? (isBetaBilling() ? 'BETA $0' : `${SKUS[k].price} · SIM`) : priceOf(k));
function build() {
  root = document.createElement('div');
  root.id = 'gemshop';
  root.className = 'lb-modal hidden';
  root.innerHTML = `
    <div class="gs-panel">
      <div class="gs-head">
        <span class="gs-ttl toon-text">TIENDA PRISMA</span>
        <span class="gs-chips"></span>
        <span class="gs-gap"></span>
        <span class="gs-bal">${GEM_ICON()}<b>0</b></span>
        <button class="gs-x" type="button" aria-label="Cerrar">${X_SVG}</button>
      </div>
      <div class="gs-scroll scroll">
        <div class="gs-top">
          <div class="gs-card daily">
            <span class="pic">${propImg('daily', 'trophy')}</span>
            <span class="tx"><b>COFRE DIARIO GRATIS</b><small><img src="${ESSENCE_URL}" alt=""> ${DAILY_REWARD.essence} Esencia · ${GEM_ICON('mini')} ${DAILY_REWARD.gems} Gemas</small></span>
            <button class="gs-btn green" type="button" data-daily></button>
          </div>
          <div class="gs-card vip">
            <span class="pic">${propImg('vip', 'crown')}</span>
            <span class="tx"><b>${SKUS.vip.name.toUpperCase()}</b><small>${SKUS.vip.desc}</small></span>
            <button class="gs-btn gold" type="button" data-buy="vip"></button>
          </div>
        </div>
        <div class="gs-k">PAQUETES PRISMA<i></i></div>
        <div class="gs-packs">
          ${PACKS.map((k) => { const S = SKUS[k]; return `
            <div class="gs-pack" data-k="${k}">
              ${k === 'welcome' ? '<span class="gs-tag">OFERTA ÚNICA</span>' : S.tag ? `<span class="gs-tag gold">${S.tag}</span>` : ''}
              <span class="pic">${propImg(S.img)}</span>
              <b>${S.name.toUpperCase()}</b>
              <small>${k === 'welcome' ? `${W.gems} Gemas + <em>${costumeById(W.aspect).name}</em> + Estela <em>${trailById(W.trail).name}</em>` : `${GEM_ICON('mini')} <em>${S.gems}</em> Gemas · ${S.desc}`}</small>
              <button class="gs-btn" type="button" data-buy="${k}"></button>
            </div>`; }).join('')}
        </div>
        <div class="gs-note"></div>
        <div class="gs-k">ASPECTOS MÍTICOS<small>con Gemas</small><i></i></div>
        <div class="gs-myths">
          ${SHOP_MYTHICS.map((id) => { const C = costumeById(id), R = RARITY[C.rarity]; return `
            <button class="gs-myth" type="button" data-id="${id}" style="--rc:${R.c}">
              <span class="gs-tag" style="background:${R.c}">${R.name}</span>
              <span class="pic"><img alt=""></span>
              <b>${C.name}</b>
              <small>${C.pill}</small>
              <span class="mp"></span>
            </button>`; }).join('')}
        </div>
        <div class="gs-foot">
          <span class="gs-beta"><b>MODO BETA</b> · compras simuladas sin cobro real ($0)</span>
          <button class="gs-restore" type="button">RESTAURAR COMPRAS</button>
        </div>
      </div>
      <div class="gconf hidden">
        <div class="gc-box">
          <span class="gc-img"></span>
          <div class="gc-txt">
            <b class="gc-t"></b>
            <span class="gc-d"></span>
            <div class="two"><button class="gs-btn green gc-yes" type="button"><span>CONFIRMAR</span></button><button class="gs-btn ghost gc-no" type="button"><span>CANCELAR</span></button></div>
          </div>
        </div>
      </div>
    </div>`;
  document.body.appendChild(root);
  root.addEventListener('pointerdown', (e) => e.stopPropagation());
  root.querySelector('.gs-x').onclick = () => { sfxTap(); closeGemShop(); };
  root.addEventListener('click', (e) => { if (e.target === root) closeGemShop(); });
  for (const b of root.querySelectorAll('[data-buy]')) b.onclick = () => tapBuy(b.dataset.buy, b);
  for (const b of root.querySelectorAll('.gs-myth')) b.onclick = () => tapMythic(b.dataset.id, b);
  root.querySelector('[data-daily]').onclick = tapDaily;
  root.querySelector('.gs-restore').onclick = tapRestore;
  root.querySelector('.gc-no').onclick = () => { sfxTap(); if (pending) track('cancel', pending); hideConfirm(); };
  root.querySelector('.gc-yes').onclick = confirmBuy;
}

function paintBal(v = save.gems) { root.querySelector('.gs-bal b').textContent = v; }
function paintDaily() {
  const b = root.querySelector('[data-daily]'), left = dailyLeft();
  b.disabled = left > 0;
  b.innerHTML = left > 0 ? `${svgIcon('timer')}<span>${fmtLeft(left)}</span>` : `${adIcon()}<span>${adLabel('daily')}</span>`;
}
function paintOffers() {
  const c = ch();
  root.classList.toggle('no-pay', c === 'none');
  root.querySelector('.gs-chips').innerHTML =
    (isVip() ? `<span class="gs-chip vip">${svgIcon('crown')}VIP</span>` : '') +
    (isFounder() ? `<span class="gs-chip fnd">${svgIcon('medal')}FUNDADOR</span>` : '');
  for (const b of root.querySelectorAll('[data-buy]')) {
    const k = b.dataset.buy, own = ownsSku(k);
    b.disabled = own;
    b.classList.toggle('own', own);
    b.innerHTML = own ? `${svgIcon('check')}<span>${k === 'vip' ? 'VIP ACTIVO' : 'TUYO'}</span>` : `<span>${priceTag(k)}</span>`;
    b.closest('.gs-card, .gs-pack')?.classList.toggle('own', own);
  }
  const note = root.querySelector('.gs-note');
  note.innerHTML = c === 'none' ? `${svgIcon('bulb')}<span>Compras directas disponibles en Android; tu cuenta y VIP se sincronizan automáticamente.</span>` : '';
  note.classList.toggle('hidden', c !== 'none');
  root.querySelector('.gs-beta').classList.toggle('hidden', !(c === 'sim' && isBetaBilling()));
  root.querySelector('.gs-restore').classList.toggle('hidden', !showRestore());
  for (const b of root.querySelectorAll('.gs-myth')) {
    const id = b.dataset.id, im = b.querySelector('.pic img'), own = owned('set', id);
    if (!im.src) { const src = aspectSrc(id); if (src) im.src = src; }
    b.classList.toggle('own', own);
    b.querySelector('.mp').innerHTML = own ? `${svgIcon('check')}<b>TUYO</b>` : `${GEM_ICON('mini')}<b>${costumeById(id).gems}</b>`;
  }
  paintDaily();
}

export function openGemShop(cb) {
  if (!root) build();
  onChange = cb || null;
  hideConfirm();
  paintBal();
  paintOffers();
  root.classList.remove('hidden');
  document.body.classList.add('modal');
  track('open');
  clearInterval(tick);
  tick = setInterval(() => { if (gemShopOpen()) paintDaily(); else clearInterval(tick); }, 30000);
  if (ch() === 'play') loadPrices().then((ok) => { if (ok && gemShopOpen()) paintOffers(); });
}
export function closeGemShop() {
  if (!root) return;
  root.classList.add('hidden');
  clearInterval(tick);
  hideConfirm();
  if (!document.querySelector('.lb-modal:not(.hidden)')) document.body.classList.remove('modal');
}
export const gemShopOpen = () => !!root && !root.classList.contains('hidden');

const shake = (btn) => { sfxDeny(); const el = btn.closest('.gs-card, .gs-pack, .gs-myth') || btn; el.classList.remove('no'); void el.offsetWidth; el.classList.add('no'); };

// ---------- Cofre Diario ----------
async function tapDaily(e) {
  const btn = e.currentTarget;
  if (dailyLeft() > 0) { shake(btn); return; }
  sfxTap(); haptic(10);
  btn.disabled = true;
  const from = save.gems;
  const got = await claimDailyChest();
  if (!got) { paintDaily(); return; }
  sfxFanfare(true); haptic([15, 30, 15, 30, 50]);
  flyGems(root.querySelector('.gs-card.daily'), 6);
  countUp(from, save.gems);
  paintDaily();
  onChange?.({ daily: got });
}

// ---------- Paquetes de dinero ----------
function tapBuy(k, btn) {
  if (ownsSku(k)) return;
  const c = ch();
  if (c === 'none') { shake(btn); return; }
  sfxTap(); haptic(10);
  track('tap', k);
  if (c === 'play') { doPurchase(k); return; }   // la hoja de Google Play ya es la confirmación
  pending = k;
  const S = SKUS[k], C = root.querySelector('.gconf');
  C.querySelector('.gc-img').innerHTML = propImg(S.img);
  C.querySelector('.gc-t').innerHTML = `${S.name} <small>(${S.price} ref.${isBetaBilling() ? ' → $0 en Beta' : ' · simulador'})</small>`;
  C.querySelector('.gc-d').innerHTML = (k === 'welcome'
    ? `Incluye el Aspecto Mítico <b>${costumeById(W.aspect).name}</b>, <b>${W.gems} Gemas Prisma</b> y la Estela <b>${trailById(W.trail).name}</b>. Una sola vez.`
    : S.desc) + ' <b>Compra simulada: no se cobra nada</b> ni se pide ningún dato de pago.';
  C.querySelector('.gc-yes span').textContent = 'CONFIRMAR · $0';
  C.classList.remove('hidden');
}
async function doPurchase(k) {
  const from = save.gems;
  const r = await purchase(k);
  if (!r.ok) { if (r.reason !== 'cancel') sfxDeny(); track('cancel', k); paintOffers(); return; }
  track('buy', k);
  sfxFanfare(true); haptic([15, 30, 15, 30, 50]);
  if (r.got?.gems) { flyGems(root.querySelector(`[data-buy="${k}"]`), 8); countUp(from, save.gems); }
  setTimeout(paintOffers, 300);
  onChange?.({ sku: k, ...r.got });
}
async function tapRestore(e) {
  const btn = e.currentTarget;
  sfxTap();
  btn.disabled = true;
  const n = await restorePurchases();
  btn.disabled = false;
  btn.textContent = n < 0 ? 'SIN CONEXIÓN CON GOOGLE PLAY' : n > 0 ? `${n} COMPRA(S) RESTAURADA(S)` : 'TODO ESTÁ AL DÍA';
  setTimeout(() => { if (root) btn.textContent = 'RESTAURAR COMPRAS'; }, 2600);
  paintBal(); paintOffers();
  if (n > 0) onChange?.({ restored: n });
}

// ---------- Aspectos Míticos (Gemas) ----------
function tapMythic(id, btn) {
  const Cs = costumeById(id);
  if (owned('set', id)) { sfxTap(); return; }
  if (save.gems < Cs.gems) {
    shake(btn);
    root.querySelector('.gs-packs').animate([{ transform: 'scale(1)' }, { transform: 'scale(1.03)' }, { transform: 'scale(1)' }], { duration: 380 });
    return;
  }
  sfxTap(); haptic(10);
  pending = 'aspect:' + id;
  const C = root.querySelector('.gconf');
  C.querySelector('.gc-img').innerHTML = `<img src="${aspectSrc(id)}" alt="">`;
  C.querySelector('.gc-t').innerHTML = `${Cs.name} · Aspecto ${RARITY[Cs.rarity].name.toLowerCase()}`;
  C.querySelector('.gc-d').innerHTML = `Ventaja: <b>${Cs.perkTxt}</b>. Se paga con <b>${Cs.gems} Gemas Prisma</b> de tu saldo (${save.gems}) y queda equipado al instante.`;
  C.querySelector('.gc-yes span').textContent = `COMPRAR · ${Cs.gems} GEMAS`;
  C.classList.remove('hidden');
}
function hideConfirm() { pending = null; root?.querySelector('.gconf').classList.add('hidden'); }

function confirmBuy() {
  if (!pending) return;
  const p = pending;
  hideConfirm();
  if (p.startsWith('aspect:')) {   // Aspecto Mítico con Gemas (no pasa por la pasarela)
    const id = p.slice(7), from = save.gems;
    if (buyWithGems(id) !== 'ok') { sfxDeny(); return; }
    sfxFanfare(true); haptic([15, 30, 15, 30, 50]);
    countUp(from, save.gems);
    paintOffers();
    onChange?.({ aspect: id });
    return;
  }
  doPurchase(p);
}

// Gemas que vuelan al contador (solo transform) y contador que sube
function flyGems(from, n) {
  if (!from) return;
  const a = from.getBoundingClientRect(), b = root.querySelector('.gs-bal').getBoundingClientRect();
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
  const t0 = performance.now(), D = 900, box = root.querySelector('.gs-bal');
  const step = (t) => {
    const k = Math.min(1, (t - t0) / D), e = 1 - (1 - k) ** 3;
    paintBal(Math.round(a + (b - a) * e));
    if (k < 1) balAnim = requestAnimationFrame(step);
    else box.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.2)' }, { transform: 'scale(1)' }], { duration: 320 });
  };
  balAnim = requestAnimationFrame(step);
}
