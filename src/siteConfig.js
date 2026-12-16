// Ajustes del sitio público (landing, páginas legales y enlaces desde el juego). Se configuran en .env.local:
//   VITE_PLAY_STORE_URL  → vacía: la landing muestra «Muy pronto en Google Play»; con link, el botón de Google Play en Android.
//   VITE_SUPPORT_EMAIL   → correo de soporte visible en el pie, las páginas legales y el juego.
//   VITE_SITE_URL        → dominio público (canonical, Open Graph y sitemap). Sin «/» final.
// Archivo aparte de config.js para que la landing no cargue los datos del juego.
export const SITE = {
  playStoreUrl: (import.meta.env.VITE_PLAY_STORE_URL || '').trim(),
  supportEmail: (import.meta.env.VITE_SUPPORT_EMAIL || '').trim() || '[TU_CORREO_DE_SOPORTE]',
  url: (import.meta.env.VITE_SITE_URL || 'https://kromi-beta.web.app').trim().replace(/\/+$/, ''),
};
// Rutas limpias (firebase.json › cleanUrls y pwa/site-plugin.js en desarrollo)
export const ROUTES = { home: '/', play: '/jugar', privacy: '/privacidad', terms: '/terminos' };
