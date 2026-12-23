// Service Worker de KROMI (generado en cada build por pwa/precache-plugin.js).
// Precarga TODO el juego (HTML, JS, CSS, sprites, íconos) → carga instantánea y juego sin internet.
// Rutas relativas al propio sw.js: funciona en la raíz (Netlify/Vercel) o en /repo/ (GitHub Pages).
const VERSION = '__VERSION__';
// Canal de versión: el activate borra toda caché `kromi-*` distinta de la actual (versiones anteriores)
const RELEASE = 'web-v1.8';   // caché: kromi-web-v1.8-<hash del build> (v1.8: FASE 3 · Tienda Prisma oscura, Billing/AdMob con recompensa, landing con Google Play + App Web iPhone; v1.7: FASE 2.6 · props del Abismo Infinito sin halo, avisos oscuros que no tapan modales; v1.6: FASE 2.5 · 14 props reales de Logros y Estación, UI mate sin brillos; v1.5: FASE 2 · Abismo PRO, Espectro Espejismo, Ecos, Pesadilla real y 16 Logros; v1.4: fusión Beta + v1.0 · Lienzo Cero definitivo (24 cuadros), Kromi Anomalía, Asalto de Jefes, Ranking con Perfil; v1.3: drops reales + Perfil de Pintor) (sitio multi-página: landing + /jugar + legales)
const CACHE = 'kromi-' + RELEASE + '-' + VERSION;
const FILES = __FILES__;
const BASE = new URL('./', self.location).href;
const URLS = FILES.map((f) => new URL(f, BASE).href);
// Páginas del sitio (rutas limpias de firebase.json › cleanUrls → su HTML precargado)
const GAME = new URL('jugar.html', BASE).href;
const PAGES = { '': 'index.html', 'index.html': 'index.html', 'privacidad': 'privacidad.html', 'privacidad.html': 'privacidad.html',
  'terminos': 'terminos.html', 'terminos.html': 'terminos.html' };
const BASE_PATH = new URL(BASE).pathname;

// Safari rechaza en navegaciones cualquier respuesta con redirected === true («Response served by service
// worker has redirections»), p. ej. si el hosting redirige /index.html → /. Se copia sin la marca.
function unredirect(res) {
  if (!res || !res.redirected) return res;
  return res.blob().then((body) => new Response(body, { status: res.status, statusText: res.statusText, headers: res.headers }));
}

self.addEventListener('install', (e) => {
  // cache: 'reload' evita copiar respuestas viejas de la caché HTTP del navegador
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(URLS.map((u) => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith('kromi-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Beta Cerrada (Firebase Auth + Firestore): SIEMPRE red, nunca caché → sin sesiones ni datos obsoletos.
// Sin respondWith el navegador hace la petición normal (network-only).
const NETWORK_ONLY = /^https:\/\/([a-z0-9-]+\.)*(googleapis\.com|firebaseio\.com|firebaseapp\.com)\//i;

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (NETWORK_ONLY.test(req.url)) return;   // googleapis.com, firestore/identitytoolkit/securetoken.googleapis.com, firebaseio.com
  if (req.method !== 'GET' || !req.url.startsWith(BASE)) return;
  if (req.mode === 'navigate') {
    const path = new URL(req.url).pathname;
    const rel = path.startsWith(BASE_PATH) ? path.slice(BASE_PATH.length).replace(/\/+$/, '') : null;
    // El juego (/jugar, con o sin ?debug): caché primero → carga instantánea y juego sin internet
    if (rel === 'jugar' || rel === 'jugar.html') {
      e.respondWith(caches.match(GAME).then((hit) => hit || fetch(req)).then(unredirect));
      return;
    }
    // Landing y páginas legales: red primero (siempre al día); sin conexión, la copia precargada
    const page = rel == null ? null : PAGES[rel];
    if (page) {
      const copy = new URL(page, BASE).href;
      e.respondWith(fetch(req).catch(() => caches.match(copy).then((hit) => hit || caches.match(BASE))).then(unredirect));
    }
    return;   // cualquier otra navegación: el navegador la resuelve normal (sin interceptar)
  }
  // Recursos: caché primero; lo no precargado se pide a la red y se guarda
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
    if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  })));
});
