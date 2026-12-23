// Ajustes del sitio público (landing, páginas legales y enlaces desde el juego). Se configuran en .env.local:
//   VITE_PLAY_STORE_URL  → vacía: la landing muestra «Muy pronto en Google Play»; con link, el botón de Google Play en Android.
//   VITE_SUPPORT_EMAIL   → correo de soporte visible en el pie, las páginas legales y el juego.
//   VITE_SITE_URL        → dominio público (canonical, Open Graph y sitemap). Sin «/» final.
// Archivo aparte de config.js para que la landing no cargue los datos del juego.
export const SITE = {
  playStoreUrl: (import.meta.env.VITE_PLAY_STORE_URL || '').trim(),
  supportEmail: (import.meta.env.VITE_SUPPORT_EMAIL || '').trim() || 'soporte@arkadenstudio.com',
  url: (import.meta.env.VITE_SITE_URL || 'https://kromi.arkadenstudio.com').trim().replace(/\/+$/, ''),
};
// App nativa de Android (Capacitor): su servidor local no entiende las rutas limpias (/jugar → index.html)
export const IS_NATIVE_APP = (() => { try { return !!globalThis.Capacitor?.isNativePlatform?.(); } catch { return false; } })();
// Rutas limpias (firebase.json › cleanUrls y pwa/site-plugin.js en desarrollo)
export const ROUTES = { home: '/', play: '/jugar', privacy: '/privacidad', terms: '/terminos' };
// Enlaces legales: en la web, la ruta limpia; dentro de la app de Android, la página pública del dominio oficial
export const legalHref = (k) => (IS_NATIVE_APP ? SITE.url : '') + ROUTES[k];
