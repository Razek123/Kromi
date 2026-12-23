// v1.0 FASE 3 — Compras (Google Play Billing). Cero pay-to-win: solo comodidad, cosméticos y Gemas
// (que compran el Pase y Aspectos; ninguna compra da daño, vida ni cartas).
//   kromi_vip_no_ads    VIP Sin Anuncios (no consumible): reclama al instante las 4 recompensas voluntarias
//                       sin ver anuncio + insignia VIP. Se sincroniza: comprado en Android, vale en iPhone.
//   kromi_welcome_pack  Paquete de Bienvenida (no consumible, una vez): 150 Gemas + Aspecto + Estela exclusiva.
//   kromi_gems_small    150 Gemas Prisma (consumible): justo lo del Pase de Temporada.
//   kromi_gems_mega     600 Gemas Prisma (consumible).
// Canal de pago (payChannel):
//   'play' → Android nativo: plugin NativePurchases de Capacitor (ver platform.js).
//   'sim'  → simulador local (VITE_LOCAL_DEV_MODE=true) o Beta con tienda simulada ($0): confirma y entrega.
//   'none' → iPhone / Web en producción: no se vende nada con dinero; la Tienda muestra lo que se compra
//            con Gemas y el estado VIP/Fundador sincronizado.
import { save, writeSave } from './storage.js';
import { WELCOME_PACK as W, isBetaBilling } from './data/seasons.js';
import { grantAspect, grantTrail } from './customization.js';
import { canUsePlayBilling, isNativeAndroid, nativePlugin, SIMULATOR } from './platform.js';
import { noteOrder } from './telemetry.js';

export const SKUS = {
  vip: { sku: 'kromi_vip_no_ads', kind: 'once', name: 'VIP Sin Anuncios', price: '$39 MXN', img: 'vip',
    desc: 'Reclama al instante el Cofre Diario, Revivir, Dado Extra y Esencia x2, sin anuncios. Insignia VIP.' },
  welcome: { sku: 'kromi_welcome_pack', kind: 'once', name: W.name, price: W.price, img: 'welcome', gems: W.gems,
    desc: `${W.gems} Gemas + Aspecto Mítico + Estela exclusiva. Una sola vez.` },
  gems_small: { sku: 'kromi_gems_small', kind: 'gems', name: 'Bolsa Prisma', price: '$49 MXN', img: 'season', gems: 150,
    desc: 'Justo lo del Pase de Temporada Premium.' },
  gems_mega: { sku: 'kromi_gems_mega', kind: 'gems', name: 'Cofre Mega Prisma', price: '$109 MXN', img: 'gem_pack_4', gems: 600,
    desc: 'La mejor relación Gemas por peso.', tag: 'MEJOR VALOR' },
};
export const SKU_KEYS = Object.keys(SKUS);
const BY_SKU = Object.fromEntries(SKU_KEYS.map((k) => [SKUS[k].sku, k]));

export const payChannel = () => (isNativeAndroid ? 'play' : (SIMULATOR || isBetaBilling()) ? 'sim' : 'none');
export const canBuyWithMoney = () => payChannel() !== 'none';
export const showRestore = () => canUsePlayBilling;
export const isVip = () => save.vipNoAds === true;
export const ownsSku = (key) => {
  const S = SKUS[key];
  if (!S || S.kind !== 'once') return false;
  if (key === 'welcome' && save.shop.welcome) return true;
  if (key === 'vip' && save.vipNoAds) return true;
  return save.purchases.includes(S.sku);
};

// ---------- Entrega (idempotente para los no consumibles; los consumibles se protegen por token) ----------
// Devuelve lo entregado { gems, vip, welcome } o null si ya estaba
export function grantSku(key, token = '') {
  const S = SKUS[key];
  if (!S) return null;
  if (token) {
    if (save.orders.includes(token)) return null;   // ese recibo ya se acreditó
    save.orders.push(token);
    if (save.orders.length > 30) save.orders.splice(0, save.orders.length - 30);
    noteOrder(token, S.sku, payChannel());   // Panel Maestro: qué paquete fue (el recibo de Google Play no lo dice)
  }
  const got = { gems: 0, vip: false, welcome: false };
  if (S.kind === 'once') {
    if (ownsSku(key)) { writeSave(); return null; }
    if (!save.purchases.includes(S.sku)) save.purchases.push(S.sku);
  }
  if (key === 'vip') { save.vipNoAds = true; save.vanity.vip = true; got.vip = true; }
  if (key === 'welcome') {
    save.shop.welcome = true;
    save.gems += W.gems; got.gems = W.gems; got.welcome = true;
    grantAspect(W.aspect);
    grantTrail(W.trail, true);
  }
  if (S.kind === 'gems') { save.gems += S.gems; got.gems = S.gems; }
  writeSave();
  return got;
}

// ---------- Precios localizados (Android) ----------
const prices = {};
export const priceOf = (key) => prices[key] || SKUS[key]?.price || '';
export async function loadPrices() {
  const P = nativePlugin('NativePurchases');
  if (!P?.getProducts) return false;
  try {
    const r = await P.getProducts({ productIdentifiers: SKU_KEYS.map((k) => SKUS[k].sku), productType: 'inapp' });
    for (const p of r?.products || []) {
      const k = BY_SKU[p.identifier || p.productIdentifier];
      if (k && (p.priceString || p.localizedPrice)) prices[k] = p.priceString || p.localizedPrice;
    }
    return true;
  } catch { return false; }
}

// ---------- Compra ----------
// Resultado: { ok: true, got } · { ok: false, reason: 'cancel' | 'owned' | 'unavailable' | 'error' }
export async function purchase(key) {
  const S = SKUS[key];
  if (!S) return { ok: false, reason: 'error' };
  if (S.kind === 'once' && ownsSku(key)) return { ok: false, reason: 'owned' };
  const ch = payChannel();
  if (ch === 'sim') return { ok: true, got: grantSku(key, `sim-${S.sku}-${Date.now()}`) || {} };
  if (ch !== 'play') return { ok: false, reason: 'unavailable' };
  const P = nativePlugin('NativePurchases');
  if (!P?.purchaseProduct) return { ok: false, reason: 'unavailable' };
  try {
    const t = await P.purchaseProduct({ productIdentifier: S.sku, productType: 'inapp', quantity: 1, isConsumable: S.kind === 'gems' });
    const token = t?.purchaseToken || t?.transactionId || `play-${S.sku}-${Date.now()}`;
    return { ok: true, got: grantSku(key, token) || {} };
  } catch (e) {
    const msg = String(e?.message || e?.code || '').toLowerCase();
    return { ok: false, reason: /cancel/.test(msg) ? 'cancel' : 'error' };
  }
}

// ---------- Restaurar compras (no consumibles) ----------
// Devuelve cuántos artículos se recuperaron (o -1 si no se pudo consultar a Google Play)
export async function restorePurchases() {
  if (payChannel() === 'sim') return 0;   // en el simulador lo comprado ya vive en el guardado
  const P = nativePlugin('NativePurchases');
  if (!P) return -1;
  try {
    await P.restorePurchases?.();
    const r = (await P.getPurchases?.({ productType: 'inapp' })) || {};
    let n = 0;
    for (const p of r.purchases || []) {
      const k = BY_SKU[p.productIdentifier || p.identifier];
      if (k && SKUS[k].kind === 'once' && grantSku(k)) n++;
    }
    return n;
  } catch { return -1; }
}

// ---------- Nube (player_progress/{uid}.compras) ----------
export const purchasesSnapshot = () => ({ vipNoAds: save.vipNoAds === true, skus: [...save.purchases] });
// Solo SUMA: lo comprado en otro equipo (p. ej. VIP en Android) aparece aquí (p. ej. en iPhone). Nunca quita nada.
export function mergeCloudPurchases(c) {
  if (!c || typeof c !== 'object') return false;
  let changed = false;
  const skus = Array.isArray(c.skus) ? c.skus.filter((s) => typeof s === 'string') : [];
  if (c.vipNoAds === true && !save.vipNoAds) { grantSku('vip'); changed = true; }
  for (const s of skus) {
    const k = BY_SKU[s];
    if (k && SKUS[k].kind === 'once' && !ownsSku(k)) { grantSku(k); changed = true; }
  }
  return changed;
}
