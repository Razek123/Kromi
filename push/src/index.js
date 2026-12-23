/* Kromi · avisos del Panel Maestro (Cloudflare Worker + Durable Object con SQLite)

   No hay secretos que configurar: las llaves VAPID se crean solas la primera vez y viven en el Durable Object.
   El juego solo dice «revísame» con la sesión del jugador; el servidor lee con ESA sesión los documentos del propio
   jugador en Firestore y decide si hay algo nuevo. Nadie puede inventar el aviso de otro jugador.
   El push viaja vacío: el service worker del panel pide aquí el detalle.

   Rutas (CORS para ALLOWED_ORIGINS):
     GET  /vapid        → { publicKey }
     GET  /health       → { ok, subscribers }
     POST /event        sesión de cualquier jugador → { ok, known }   usuario nuevo y compras nuevas
     POST /subscribe    sesión de la cuenta del estudio, { subscription }
     POST /renew        { old, subscription }   el navegador cambió la suscripción (la anterior sirve de llave)
     POST /pending      { endpoint } → { events }   lo que ese celular aún no ha mostrado
     POST /test         { endpoint }
     POST /unsubscribe  { endpoint } */

const PUSH_HOSTS = [/(^|\.)fcm\.googleapis\.com$/, /(^|\.)android\.googleapis\.com$/, /(^|\.)push\.apple\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)notify\.windows\.com$/];
const JWKS = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const MAX_SUBS = 10, MAX_EVENTS = 50, STALE = 120 * 864e5, FRESH = 48 * 36e5, PER_DAY = 10;

const enc = (s) => new TextEncoder().encode(s);
const b64u = (buf) => { let s = ''; for (const b of new Uint8Array(buf)) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8' } });
const validEndpoint = (e) => { try { const u = new URL(e); return e.length <= 1000 && u.protocol === 'https:' && PUSH_HOSTS.some((re) => re.test(u.hostname)); } catch { return false; } };
const keyFor = async (endpoint) => 'sub:' + b64u(await crypto.subtle.digest('SHA-256', enc(String(endpoint)))).slice(0, 32);
const evKey = (n) => 'ev:' + String(n).padStart(10, '0');

// ---------- Sesión de Firebase (JWT RS256 firmado por Google) ----------
let certs = { at: 0, keys: [] };
async function verify(request, project) {
  const token = (request.headers.get('Authorization') || '').replace(/^Bearer /, '');
  try {
    const [h, p, s] = token.split('.'), head = JSON.parse(new TextDecoder().decode(unb64u(h))), c = JSON.parse(new TextDecoder().decode(unb64u(p))), now = Date.now() / 1000;
    if (head.alg !== 'RS256' || c.aud !== project || c.iss !== 'https://securetoken.google.com/' + project || !c.sub || !(c.exp > now) || c.iat > now + 60) return null;
    if (Date.now() - certs.at > 36e5 || (!certs.keys.some((k) => k.kid === head.kid) && Date.now() - certs.at > 6e4)) certs = { at: Date.now(), keys: (await (await fetch(JWKS)).json()).keys || [] };
    const jwk = certs.keys.find((k) => k.kid === head.kid);
    if (!jwk) return null;
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    return await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, unb64u(s), enc(h + '.' + p)) ? { uid: c.sub, verified: c.email_verified === true, token } : null;
  } catch { return null; }
}

// ---------- Firestore con la sesión del propio jugador ----------
function plain(v) {
  if (!v) return null;
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, plain(x)]));
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(plain);
  if ('integerValue' in v) return +v.integerValue;
  if ('timestampValue' in v) return Date.parse(v.timestampValue);
  return v.stringValue ?? v.doubleValue ?? v.booleanValue ?? null;
}
async function readDoc(project, path, token) {
  const r = await fetch(`https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/${path}`, { headers: { Authorization: 'Bearer ' + token } });
  if (r.status === 404 || r.status === 403) { await r.body?.cancel(); return null; }
  if (!r.ok) throw new Error('Firestore ' + r.status);
  return plain({ mapValue: { fields: (await r.json()).fields } });
}

export class PushHub {
  constructor(ctx, env) { this.storage = ctx.storage; this.env = env || {}; this.line = Promise.resolve(); }
  // En fila: dos llamadas a la vez no duplican un aviso ni se pisan
  queue(fn) { const run = this.line.then(fn); this.line = run.catch(() => {}); return run; }

  async vapid() {
    let k = await this.storage.get('vapid');
    if (!k) {
      const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
      const made = { jwk: await crypto.subtle.exportKey('jwk', pair.privateKey), pub: b64u(await crypto.subtle.exportKey('raw', pair.publicKey)) };
      k = await this.storage.get('vapid');   // otra petición pudo crearlas mientras tanto
      if (!k) { k = made; await this.storage.put('vapid', k); }
    }
    return k;
  }
  // JWT VAPID (RFC 8292) firmado con ES256
  async authHeader(endpoint) {
    const k = await this.vapid(), key = await crypto.subtle.importKey('jwk', k.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
    const head = b64u(enc(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
    const body = b64u(enc(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: this.env.VAPID_SUBJECT })));
    return `vapid t=${head}.${body}.${b64u(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc(`${head}.${body}`)))}, k=${k.pub}`;
  }
  async push(key, sub) {
    let status = 0;
    try {
      const r = await fetch(sub.endpoint, { method: 'POST', headers: { TTL: '86400', Urgency: 'high', Authorization: await this.authHeader(sub.endpoint) }, body: new Uint8Array(0) });
      status = r.status; try { await r.body?.cancel(); } catch { /* nada */ }
    } catch { /* sin respuesta */ }
    if (status === 404 || status === 410) await this.storage.delete(key);   // app desinstalada o permiso retirado
    return status;
  }
  async pushAll() {
    for (const [key, sub] of await this.storage.list({ prefix: 'sub:' })) {
      if (sub.seen < Date.now() - STALE) await this.storage.delete(key); else await this.push(key, sub);
    }
  }

  async event(me) {
    const P = this.env.PROJECT_ID, uid = encodeURIComponent(me.uid), now = Date.now();
    // Beta Final/v1.0: users/{uid}. Beta Cerrada: founder_rewards/{uid}
    const user = await readDoc(P, 'users/' + uid, me.token) || await readDoc(P, 'founder_rewards/' + uid, me.token);
    if (!user) return { ok: true, known: false };
    const progress = await readDoc(P, 'player_progress/' + uid, me.token);
    const recent = (t) => Number.isFinite(t) && t > now - FRESH && t < now + 36e5;
    const username = String(user.username || '').slice(0, 16), orders = Array.isArray(progress?.compras?.ordenes) ? progress.compras.ordenes : [];
    const sent = await this.queue(() => this.record(me.uid, username, user.createdAt || user.unlockedAt, orders, recent, now));
    if (sent) await this.pushAll();
    return { ok: true, known: true };
  }
  // Anota lo nuevo de un jugador → cuántos avisos salieron
  async record(uid, username, since, orders, recent, now) {
    const k = 'u:' + uid, rec = await this.storage.get(k) || { user: false, orders: [], day: '', n: 0 }, day = new Date(now).toISOString().slice(0, 10), out = [];
    if (rec.day !== day) { rec.day = day; rec.n = 0; }
    if (!rec.user) { rec.user = true; if (recent(since)) out.push({ type: 'user', username }); }
    for (const o of orders) {
      const id = String(o?.id || '').slice(0, 40);
      if (!id || rec.orders.includes(id)) continue;
      rec.orders.push(id);
      if (recent(o.at)) out.push({ type: 'buy', username, sku: String(o.sku || '').slice(0, 40), canal: o.canal === 'sim' ? 'sim' : 'play' });
    }
    rec.orders = rec.orders.slice(-100);
    const send = out.slice(0, Math.max(0, PER_DAY - rec.n));
    rec.n += send.length;
    let seq = await this.storage.get('seq') || 0;
    for (const e of send) await this.storage.put(evKey(++seq), { ...e, n: seq, at: now });
    await this.storage.put({ seq, [k]: rec });
    if (send.length) {
      const old = [...(await this.storage.list({ prefix: 'ev:' })).keys()].slice(0, -MAX_EVENTS);
      if (old.length) await this.storage.delete(old);
    }
    return send.length;
  }

  async fetch(request) {
    const path = new URL(request.url).pathname.replace(/\/+$/, '') || '/', S = this.storage;
    if (request.method === 'GET') {
      if (path === '/vapid') return json({ publicKey: (await this.vapid()).pub });
      if (path === '/health') return json({ ok: true, subscribers: (await S.list({ prefix: 'sub:' })).size });
    }
    if (request.method !== 'POST') return json({ error: 'Ruta no encontrada' }, 404);
    if (path === '/event' || path === '/subscribe') {
      const me = await verify(request, this.env.PROJECT_ID);
      if (!me) return json({ error: 'Sesión no válida' }, 401);
      if (path === '/event') { try { return json(await this.event(me)); } catch { return json({ error: 'No se pudo revisar' }, 502); } }
      if (me.uid !== this.env.ADMIN_UID || !me.verified) return json({ error: 'Solo la cuenta del estudio' }, 403);
    }
    const body = await request.json().catch(() => ({})) || {};
    if (path === '/subscribe' || path === '/renew') {
      const endpoint = body.subscription?.endpoint;
      if (!validEndpoint(endpoint)) return json({ error: 'Suscripción no válida' }, 400);
      const key = await keyFor(endpoint), oldKey = path === '/renew' ? await keyFor(body.old) : key, prev = await S.get(oldKey);
      if (path === '/renew' && !prev) return json({ error: 'Suscripción desconocida' }, 404);
      if (!prev && (await S.list({ prefix: 'sub:' })).size >= MAX_SUBS) return json({ error: 'Límite de dispositivos alcanzado' }, 429);
      if (oldKey !== key) await S.delete(oldKey);
      await S.put(key, { endpoint, cursor: prev ? prev.cursor : await S.get('seq') || 0, seen: Date.now() });
      return json({ ok: true });
    }
    const key = await keyFor(body.endpoint), sub = await S.get(key);
    if (path === '/unsubscribe') { await S.delete(key); return json({ ok: true }); }
    if (!sub) return json({ error: 'Este dispositivo no está suscrito' }, 404);
    if (path === '/pending') {
      const all = [...(await S.list({ prefix: 'ev:' })).values()], events = all.filter((e) => e.n > sub.cursor), test = sub.test === true;
      await S.put(key, { ...sub, test: false, cursor: Math.max(sub.cursor, all.at(-1)?.n || 0) });
      return json({ events, test, last: all.at(-1) || null });
    }
    if (path === '/test') {
      await S.put(key, { ...sub, test: true });
      const status = await this.push(key, sub), ok = status >= 200 && status < 300;
      return json({ ok, status }, ok ? 200 : 502);
    }
    return json({ error: 'Ruta no encontrada' }, 404);
  }
}

function cors(request, env, response) {
  const origin = request.headers.get('Origin') || '', h = new Headers(response.headers);
  if ((env.ALLOWED_ORIGINS || '').split(',').includes(origin)) {
    h.set('Access-Control-Allow-Origin', origin); h.set('Vary', 'Origin');
    h.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS'); h.set('Access-Control-Allow-Headers', 'Content-Type, Authorization'); h.set('Access-Control-Max-Age', '86400');
  }
  return new Response(response.body, { status: response.status, headers: h });
}
export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return cors(request, env, new Response(null, { status: 204 }));
    if (new URL(request.url).pathname === '/') return cors(request, env, json({ ok: true, service: 'Kromi · avisos del Panel Maestro' }));
    return cors(request, env, await env.HUB.get(env.HUB.idFromName('main')).fetch(request));
  },
};
