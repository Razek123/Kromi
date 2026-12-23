// Panel Maestro · lógica PURA: convierte los documentos crudos de Firestore en usuarios, compras y series por día.
import { dayKey, estimatePlaySec } from '../data/liveops.js';
import { WELCOME_PACK } from '../data/seasons.js';
import { COSTUMES } from '../data/costumes.js';

// Precio de referencia en MXN (el de la Tienda, billing.js › SKUS). El cobro real lo liquida Google Play.
export const PACKS = [
  { sku: 'kromi_vip_no_ads', name: 'VIP Sin Anuncios', mxn: 39, c: '#3987e5' },
  { sku: 'kromi_welcome_pack', name: WELCOME_PACK.name, mxn: parseInt(WELCOME_PACK.price.replace(/\D+/, ''), 10) || 0, c: '#199e70' },
  { sku: 'kromi_gems_small', name: 'Bolsa Prisma (150 Gemas)', mxn: 49, c: '#c98500' },
  { sku: 'kromi_gems_mega', name: 'Cofre Mega Prisma (600 Gemas)', mxn: 109, c: '#d55181' },
];
export const UNKNOWN_PACK = { sku: '', name: 'Sin identificar', mxn: 0, c: '#8a85a3' };
export const packOf = (sku) => PACKS.find((p) => p.sku === sku) || UNKNOWN_PACK;
export const SKINS = COSTUMES.filter((c) => c.id !== 'none').map((c) => ({ id: c.id, name: c.name }));
export const skinName = (id) => SKINS.find((s) => s.id === id)?.name || id;

export const LIVE_MS = 7 * 60000;    // el juego sube una copia cada 5 min de juego activo
export const DAY_MS = 86400000;
export const ESTADOS = { nuevo: 'Nuevo', revision: 'En revisión', resuelto: 'Resuelto' };
export const CATS = { bug: 'Bug', sugerencia: 'Sugerencia', opinion: 'Opinión' };
const CHANNEL = { play: 'Android', sim: 'Simulada' };
export const channelName = (c) => CHANNEL[c] || 'Sin dato';
const PLATFORM = { android: 'Android (app)', 'android-web': 'Android (web)', 'ios-pwa': 'iPhone (PWA)', 'ios-web': 'iPhone (Safari)', web: 'Escritorio (web)' };

const n0 = (v) => (Number.isFinite(v) && v > 0 ? v : 0);
const str = (v) => (typeof v === 'string' ? v : '');
// Timestamp de Firestore, Date o ms → ms
export const ms = (t) => (typeof t?.toMillis === 'function' ? t.toMillis() : t instanceof Date ? t.getTime() : n0(t));

// Compras de un jugador: recibos fechados (compras.ordenes) + artículos no consumibles sin recibo (sin fecha).
// Un VIP que llegó como regalo no es una venta.
function purchasesOf(c, who) {
  const orders = (Array.isArray(c?.ordenes) ? c.ordenes : []).filter((o) => o && typeof o === 'object')
    .map((o) => ({ id: str(o.id), sku: str(o.sku), at: n0(o.at), channel: str(o.canal), ...who }));
  for (const sku of new Set(Array.isArray(c?.skus) ? c.skus : [])) {
    if (orders.some((o) => o.sku === sku) || (c.vipRegalo === true && sku === 'kromi_vip_no_ads')) continue;
    orders.push({ sku: str(sku), at: 0, channel: '', ...who });
  }
  return orders;
}

export function buildModel(raw, now = Date.now()) {
  const users = new Map();
  const get = (uid) => { if (!users.has(uid)) users.set(uid, { uid, username: '', email: '', founder: false, p: null, lastAt: 0, platformRaw: '' }); return users.get(uid); };
  for (const d of raw.users) Object.assign(get(d.id), { username: str(d.username), email: str(d.email), founder: d.isFounder === true });
  const seats = { total: raw.testers.length, active: 0, onboarded: 0 };
  for (const t of raw.testers) {
    if (t.activo === true) seats.active++;
    if (!str(t.uid) || !str(t.username)) continue;   // cupo sin estrenar: aún no es un usuario
    seats.onboarded++;
    const u = get(t.uid);
    u.username ||= t.username; u.email ||= str(t.email) || str(t.id); u.founder ||= t.betaRewardsUnlocked === true;
  }
  for (const p of raw.progress) { const u = get(p.id); u.p = p; u.lastAt = ms(p.updatedAt); }
  const feedback = raw.feedback.map((f) => ({ id: f.id, uid: str(f.uid), username: str(f.username), email: str(f.email), cat: str(f.categoria), ctx: str(f.contexto),
    rating: n0(f.rating), text: str(f.mensaje), version: str(f.appVersion), platform: str(f.platform), at: ms(f.timestamp), estado: ESTADOS[f.estado] ? f.estado : 'nuevo' })).sort((a, b) => b.at - a.at);
  for (const f of feedback) {
    const u = f.uid && users.get(f.uid);
    if (u) { u.username ||= f.username; u.email ||= f.email; u.platformRaw ||= f.platform.split(' · ').slice(0, 2).join(' · '); }
  }

  const list = [...users.values()].map((u) => {
    const p = u.p || {}, measured = Number.isFinite(p.playTimeSec), days = {};
    for (const [k, v] of Object.entries(p.actividad?.dias || {})) if (/^\d{4}-\d{2}-\d{2}$/.test(k)) days[k] = n0(v);
    const prev = measured ? n0(p.actividad?.previoEst) : estimatePlaySec(p.rango);
    const buys = purchasesOf(p.compras, { uid: u.uid, username: u.username });
    return {
      uid: u.uid, username: u.username, email: u.email, founder: u.founder || p.perfil?.fundador === true, lastAt: u.lastAt,
      live: !!u.lastAt && now - u.lastAt < LIVE_MS, active: !!u.lastAt && now - u.lastAt < DAY_MS,
      playSec: (measured ? n0(p.playTimeSec) : 0) + prev, playEst: prev > 0, days,
      xp: n0(p.nivelXp), level: n0(p.perfil?.nivel), abyss: n0(p.abismoRecord), bossKills: n0(p.rango?.bosses),
      bosses: [p.pradera?.tintero && 'El Tintero Mayor', p.jardin?.reina && 'La Reina de Cristal', p.fortaleza?.monocromo && 'Lord Monocromo', p.lienzoCero && 'Lienzo Cero'].filter(Boolean),
      platform: PLATFORM[p.plataforma] || u.platformRaw, version: str(p.clientVersion) || str(p.appVersion),
      vip: p.compras?.vipNoAds === true, vipGift: p.compras?.vipRegalo === true, buys, hasProgress: !!u.p,
    };
  }).sort((a, b) => b.lastAt - a.lastAt);

  const buys = list.flatMap((u) => u.buys).sort((a, b) => b.at - a.at);
  const rated = feedback.filter((f) => f.rating >= 1 && f.rating <= 5);
  return {
    users: list, byUid: new Map(list.map((u) => [u.uid, u])), buys, feedback, seats, now,
    gifts: raw.gifts.map((g) => ({ ...g, at: ms(g.createdAt), claimedMs: ms(g.claimedAt) })).sort((a, b) => b.at - a.at),
    kpi: {
      total: list.length, active: list.filter((u) => u.active).length, live: list.filter((u) => u.live).length,
      playSec: list.reduce((s, u) => s + u.playSec, 0), playEst: list.some((u) => u.playEst),
      ...sales(buys), rating: rated.length ? rated.reduce((s, f) => s + f.rating, 0) / rated.length : 0, ratings: rated.length,
    },
  };
}

// Totales de una lista de compras. real = canal Android; sim = simuladas (Beta, $0 cobrados)
export function sales(buys) {
  const out = { units: buys.length, mxn: 0, mxnPlay: 0, mxnSim: 0, mxnNone: 0, unknown: 0, bySku: {} };
  for (const P of [...PACKS, UNKNOWN_PACK]) out.bySku[P.sku] = { units: 0, mxn: 0 };
  for (const b of buys) {
    const P = packOf(b.sku);
    out.bySku[P.sku].units++; out.bySku[P.sku].mxn += P.mxn; out.mxn += P.mxn;
    out[b.channel === 'play' ? 'mxnPlay' : b.channel === 'sim' ? 'mxnSim' : 'mxnNone'] += P.mxn;
    if (P === UNKNOWN_PACK) out.unknown++;
  }
  return out;
}

// Últimos n días (hoy incluido) como claves locales
export function lastDays(n, now = Date.now()) {
  const d = new Date(now); d.setHours(12, 0, 0, 0);
  return Array.from({ length: n }, (_, i) => { const x = new Date(d); x.setDate(d.getDate() - (n - 1 - i)); return dayKey(x.getTime()); });
}
export function salesByDay(M, n) {
  const days = lastDays(n, M.now), rows = new Map(days.map((d) => [d, { day: d, units: 0, mxn: 0, by: {} }]));
  const inside = [];
  for (const b of M.buys) {
    const r = b.at && rows.get(dayKey(b.at));
    if (!r) continue;
    const P = packOf(b.sku), k = (r.by[P.sku] ||= { units: 0, mxn: 0 });
    k.units++; k.mxn += P.mxn; r.units++; r.mxn += P.mxn; inside.push(b);
  }
  return { rows: [...rows.values()], total: sales(inside) };
}
// Jugadores activos por día: días registrados por el juego; sin registro, solo cuenta la última conexión
export function activeByDay(M, n) {
  const rows = new Map(lastDays(n, M.now).map((d) => [d, { day: d, users: 0, sec: 0 }]));
  for (const u of M.users) {
    const seen = new Set(Object.keys(u.days).filter((d) => u.days[d] > 0));
    if (u.lastAt) seen.add(dayKey(u.lastAt));
    for (const d of seen) { const r = rows.get(d); if (r) { r.users++; r.sec += u.days[d] || 0; } }
  }
  return [...rows.values()];
}

export const USER_FILTERS = [['all', 'Todos'], ['active', 'Activos 24h'], ['buyers', 'Compradores / VIP'], ['founders', 'Fundadores'], ['abyss', 'Top Abismo']];
export function filterUsers(M, q, f) {
  const s = q.trim().replace(/^@/, '').toLowerCase();
  let l = M.users.filter((u) => !s || u.username.toLowerCase().includes(s) || u.email.toLowerCase().includes(s) || u.uid.toLowerCase().includes(s));
  if (f === 'active') l = l.filter((u) => u.active);
  if (f === 'buyers') l = l.filter((u) => u.buys.length || u.vip);
  if (f === 'founders') l = l.filter((u) => u.founder);
  if (f === 'abyss') l = l.filter((u) => u.abyss > 0).sort((a, b) => b.abyss - a.abyss);
  return l;
}
