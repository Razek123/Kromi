// Actualización automática: compara los archivos de esta página con los publicados y recarga si cambiaron.
// La sesión y las novedades viven en el dispositivo, así que recargar no las pierde.
const files = [...document.querySelectorAll('script[type=module][src], link[rel=stylesheet][href]')].map((e) => e.getAttribute('src') || e.getAttribute('href'));
const KEY = 'kromi_admin_reload', GAP = 60000;

export async function updateIfNew(busy) {
  if (!import.meta.env.PROD || !files.length) return false;
  try {
    const r = await fetch(location.pathname, { cache: 'no-store' });
    if (!r.ok) return false;
    const html = await r.text();
    if (!html.includes('id="app"') || files.every((f) => html.includes(f)) || busy()) return false;
    if (Date.now() - (+sessionStorage.getItem(KEY) || 0) < GAP) return false;   // nunca en bucle
    sessionStorage.setItem(KEY, Date.now());
    location.reload();
    return true;
  } catch { return false; }   // sin red: se intenta en la siguiente vuelta
}
