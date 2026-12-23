// Telemetría ligera (LiveOps): tiempo de juego activo, días con actividad y registro de recibos de compra.
// Se guarda en su propia clave local, separada por cuenta, y viaja dentro de player_progress/{uid} con la copia de
// progreso que ya existía (progressSync.js). No usa ninguna colección ni regla nueva.
//   · Solo suma con la sesión lista, la pestaña visible y un toque/tecla en los últimos 90 s.
//   · Escribe en localStorage cada 30 s y pide una copia a la nube cada 5 min de juego activo.
import { save } from './storage.js';
import { beta, betaReady } from './firebase/betaShared.js';
import { dayKey, estimatePlaySec } from './data/liveops.js';

const KEY = 'kromi_telemetry_v1';
const TICK = 5000, IDLE = 90000, FLUSH = 30, CLOUD = 300, MAX_DAYS = 40, MAX_ORDERS = 60;
const num = (v) => (Number.isFinite(v) && v > 0 ? v : 0);

let rec = null, recUid = '';
function readAll() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }
function persist() {
  if (!rec) return;
  try { const all = readAll(); all[recUid] = rec; localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* sin almacenamiento */ }
}
function current() {
  if (!betaReady() || !beta.uid) return null;
  if (rec && recUid === beta.uid) return rec;
  persist();
  recUid = beta.uid;
  const r = readAll()[recUid];
  rec = r && typeof r === 'object'
    ? { total: num(r.total), pending: num(r.pending), prev: num(r.prev), days: { ...r.days }, orders: Array.isArray(r.orders) ? r.orders : [], skus: Array.isArray(r.skus) ? r.skus : [], giftVip: r.giftVip === true }
    // Primera vez: lo jugado antes del contador queda como estimación aparte (prev); nunca se mezcla con lo medido
    : { total: 0, pending: 0, prev: estimatePlaySec(save.rank), days: {}, orders: [], skus: [], giftVip: false };
  if (!r) { observeOrders(true); persist(); }
  return rec;
}
function trimDays(d) { const ks = Object.keys(d).sort(); while (ks.length > MAX_DAYS) delete d[ks.shift()]; }

// ---------- Recibos (save.orders, billing.js) → registro fechado ----------
// Lo normal es que billing.js avise con noteOrder(); observeOrders() recupera los recibos anteriores a ese aviso.
// El recibo simulado ya trae SKU y fecha. El de Google Play es opaco: la fecha es cuándo se vio por primera vez y
// el SKU solo se anota si es seguro (un único artículo no consumible nuevo a la vez); si no, queda vacío.
const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36) + s.length.toString(36); };
const DATED = /^(sim|play)-(kromi_[a-z_]+)-(\d{13})$/;
function observeOrders(first = false) {
  const news = save.orders.filter((t) => { const id = hash(t); return !rec.orders.some((o) => o.id === id); });
  const skuNew = save.purchases.filter((s) => !rec.skus.includes(s));
  if (!news.length && !skuNew.length) return false;
  for (const t of news) {
    const m = DATED.exec(t);
    rec.orders.push(m ? { id: hash(t), sku: m[2], at: +m[3], canal: m[1] }
      : { id: hash(t), sku: !first && news.length === 1 && skuNew.length === 1 ? skuNew[0] : '', at: first ? 0 : Date.now(), canal: 'play' });
  }
  rec.orders = rec.orders.slice(-MAX_ORDERS);
  rec.skus = [...save.purchases];
  return true;
}

// Compra recién acreditada (billing.js › grantSku): aquí sí se conoce el paquete y la hora
export function noteOrder(token, sku, canal) {
  if (!current()) return;
  const id = hash(token), o = { id, sku, at: Date.now(), canal: canal === 'sim' ? 'sim' : 'play' }, i = rec.orders.findIndex((x) => x.id === id);
  if (i >= 0) rec.orders[i] = o; else rec.orders.push(o);
  rec.orders = rec.orders.slice(-MAX_ORDERS);
  persist();
}

// VIP entregado por un regalo: el panel no debe contarlo como venta
export function markGiftVip() { if (current()) { rec.giftVip = true; persist(); } }

// ---------- Nube ----------
export function telemetrySnapshot() {
  if (!current()) return null;
  observeOrders();
  return {
    playTimeSec: Math.round(rec.total),
    actividad: { dias: Object.fromEntries(Object.entries(rec.days).map(([k, v]) => [k, Math.round(v)])), previoEst: Math.round(rec.prev) },
    ordenes: rec.orders.map((o) => ({ ...o })),
    vipRegalo: rec.giftVip,
  };
}
// Lo jugado en otro equipo de la misma cuenta se suma a lo que aún no se había subido desde este
export function mergeCloudTelemetry(c) {
  if (!c || !current()) return;
  if (Number.isFinite(c.playTimeSec)) {
    rec.total = Math.max(rec.total, num(c.playTimeSec) + rec.pending);
    rec.prev = num(c.actividad?.previoEst);
  }
  for (const [k, v] of Object.entries(c.actividad?.dias || {})) rec.days[k] = Math.max(num(rec.days[k]), num(v));
  trimDays(rec.days);
  for (const o of Array.isArray(c.compras?.ordenes) ? c.compras.ordenes : []) if (o?.id && !rec.orders.some((x) => x.id === o.id)) rec.orders.push(o);
  rec.orders = rec.orders.sort((a, b) => a.at - b.at).slice(-MAX_ORDERS);
  if (c.compras?.vipRegalo === true) rec.giftVip = true;
  persist();
}
// sent: el playTimeSec que se subió (lo jugado mientras viajaba sigue pendiente)
export function telemetrySynced(sent) { if (rec && Number.isFinite(sent)) { rec.pending = Math.max(0, rec.total - sent); persist(); } }

// ---------- Reloj ----------
let started = false;
export function startTelemetry(sync) {
  if (started) return;
  started = true;
  let last = performance.now(), touched = last, toDisk = 0, toCloud = 0;
  const touch = () => { touched = performance.now(); };
  for (const ev of ['pointerdown', 'pointermove', 'keydown']) addEventListener(ev, touch, { passive: true, capture: true });
  setInterval(() => {
    const now = performance.now(), sec = Math.min(now - last, TICK * 2) / 1000;
    last = now;
    if (document.hidden || now - touched > IDLE || !current()) return;
    const k = dayKey();
    rec.total += sec; rec.pending += sec;
    rec.days[k] = num(rec.days[k]) + sec;
    trimDays(rec.days);
    toDisk += sec; toCloud += sec;
    if (observeOrders() || toDisk >= FLUSH) { toDisk = 0; persist(); }
    if (toCloud >= CLOUD) { toCloud = 0; sync?.(true); }
  }, TICK);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { persist(); sync?.(); } });
  addEventListener('pagehide', persist);
}
