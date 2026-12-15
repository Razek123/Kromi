// Service Worker de KROMI (generado en cada build por pwa/precache-plugin.js).
// Precarga TODO el juego (HTML, JS, CSS, sprites, íconos) → carga instantánea y juego sin internet.
// Rutas relativas al propio sw.js: funciona en la raíz (Netlify/Vercel) o en /repo/ (GitHub Pages).
const VERSION = '__VERSION__';
// Canal de versión: el activate borra toda caché `kromi-*` distinta de la actual (versiones anteriores)
const RELEASE = 'beta-final-v2';   // caché: kromi-beta-final-v2-<hash del build> (arenas abiertas 21:9)
const CACHE = 'kromi-' + RELEASE + '-' + VERSION;
const FILES = __FILES__;
const BASE = new URL('./', self.location).href;
const URLS = FILES.map((f) => new URL(f, BASE).href);
const INDEX = new URL('index.html', BASE).href;
const ROOT = BASE;   // './' también está precargado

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
  // Navegación (con o sin ?debug, /, /index.html): siempre la página precargada
  if (req.mode === 'navigate') {
    e.respondWith(caches.match(ROOT).then((hit) => hit || caches.match(INDEX))
      .then((hit) => hit || fetch(req))
      .then(unredirect));
    return;
  }
  // Recursos: caché primero; lo no precargado se pide a la red y se guarda
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
    if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  })));
});
