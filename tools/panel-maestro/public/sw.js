/* Panel Maestro · service worker SOLO para avisos (no guarda la página: las versiones nuevas llegan solas).
   El push llega vacío; el detalle se pide al servidor de avisos. iPhone y Chrome exigen mostrar siempre un aviso. */
const SERVER = 'https://kromi-avisos.razieldlc.workers.dev';
const PACK = { kromi_vip_no_ads: 'VIP Sin Anuncios', kromi_welcome_pack: 'Paquete de Bienvenida', kromi_gems_small: 'Bolsa Prisma (150 Gemas)', kromi_gems_mega: 'Cofre Mega Prisma (600 Gemas)' };
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

const show = (title, body, tag, tab, renotify) => self.registration.showNotification(title, { body, tag, renotify, icon: '/panel-192.png', badge: '/badge-96.png', data: { tab } });
function showEvent(e, renotify) {
  const who = e.username ? '@' + e.username : 'Un jugador';
  return e.type === 'user' ? show('Nuevo usuario en KROMI', `${who} acaba de unirse`, 'ev-' + e.n, 'usuarios', renotify)
    : show(e.canal === 'sim' ? 'Compra simulada en KROMI' : 'Nueva compra en KROMI', `${who} compró ${PACK[e.sku] || 'un paquete'}`, 'ev-' + e.n, 'compras', renotify);
}
self.addEventListener('push', (ev) => ev.waitUntil((async () => {
  let d = null;
  try {
    const sub = await self.registration.pushManager.getSubscription();
    const r = await fetch(SERVER + '/pending', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) });
    if (r.ok) d = await r.json();
  } catch { /* sin red: aviso general */ }
  if (!d) return show('Novedades en KROMI', 'Abre el panel para verlas', 'general', 'resumen', true);
  if (d.events.length > 5) {
    const u = d.events.filter((e) => e.type === 'user').length, b = d.events.length - u;
    return show('Novedades en KROMI', `Usuarios nuevos: ${u} · Compras: ${b}`, 'general', 'resumen', true);
  }
  for (const e of d.events) await showEvent(e, true);
  if (d.test) return show('Avisos activos', 'Te avisaremos de cada usuario nuevo y cada compra', 'test', 'resumen', true);
  if (!d.events.length) return d.last ? showEvent(d.last, false) : show('Panel Maestro al día', 'No hay novedades', 'general', 'resumen', false);
})()));

self.addEventListener('pushsubscriptionchange', (e) => e.waitUntil((async () => {
  const old = e.oldSubscription;
  if (!old) return;   // el panel se vuelve a registrar al abrirlo
  const sub = e.newSubscription || await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: old.options.applicationServerKey });
  await fetch(SERVER + '/renew', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ old: old.endpoint, subscription: sub.toJSON() }) });
})()));

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const tab = e.notification.data?.tab || 'resumen';
  e.waitUntil((async () => {
    const open = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true }))[0];
    if (!open) return self.clients.openWindow('/?tab=' + tab);
    open.postMessage({ tab });
    return open.focus();
  })());
});
