// Landing pública de KROMI (index.html): botones según el dispositivo, guía de instalación en iPhone y QR en PC.
import './landing.css';
import { SITE, ROUTES } from './siteConfig.js';
import { qrSvg } from './qr.js';

const ua = navigator.userAgent || '';
// iPadOS se presenta como Mac: se distingue por la pantalla táctil
const isIOS = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
const isAndroid = /Android/i.test(ua);
export const device = isIOS ? 'ios' : isAndroid ? 'android' : 'desktop';
document.body.classList.add('is-' + device);

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const PLAY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" fill="currentColor"/></svg>';
const GP_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3.3v17.4c0 .5.5.8.9.6l9.4-9.3L4.9 2.7c-.4-.2-.9.1-.9.6Z" fill="#29C5F6"/><path d="m14.3 12 2.8 2.8 3.6-2a.9.9 0 0 0 0-1.6l-3.6-2Z" fill="#FFB82E"/><path d="M4.9 21.3 14.3 12l2.8 2.8-11 6.6c-.4.2-.8.1-1.2-.1Z" fill="#FF4D6D"/><path d="M4.9 2.7 14.3 12l2.8-2.8-11-6.6c-.4-.2-.8-.2-1.2.1Z" fill="#3DDC97"/></svg>';

// 2 botones principales en todos los dispositivos (en Android va primero Google Play; en iPhone, la App Web):
//   DESCARGAR EN GOOGLE PLAY (VITE_PLAY_STORE_URL) o «Próximamente en Google Play» si aún no hay enlace
//   JUGAR EN IPHONE (APP WEB) → /jugar  ·  y el enlace «Cómo instalar en iPhone» (modal de 2 pasos)
function renderCta() {
  const cta = document.getElementById('cta'), note = document.getElementById('cta-note');
  const gp = SITE.playStoreUrl
    ? `<a class="btn btn-play gp" href="${esc(SITE.playStoreUrl)}" rel="noopener">${GP_ICON}Descargar en Google Play</a>`
    : `<span class="btn btn-play gp soon" aria-disabled="true">${GP_ICON}Próximamente en Google Play</span>`;
  const ios = `<a class="btn btn-gold" href="${ROUTES.play}">${PLAY_ICON}Jugar en iPhone (App Web)</a>`;
  cta.innerHTML = device === 'ios' ? ios + gp : gp + ios;
  note.textContent = device === 'desktop'
    ? 'Mejor en celular y en horizontal · Tu cuenta y tu progreso se sincronizan en la nube'
    : 'Gratis · Sin anuncios obligatorios · Tu cuenta y tu progreso se sincronizan en la nube';
  if (device === 'desktop') {
    // QR hacia esta misma página: en el celular aparecerá el botón correcto para su sistema
    const card = document.getElementById('qr-card');
    try {
      document.getElementById('qr').innerHTML = qrSvg(location.origin + ROUTES.home);
      card.hidden = false;
    } catch { /* sin QR: quedan los botones */ }
  }
}

// «Cómo instalar en iPhone»: modal compacto (también se abre con /#instalar)
function setupInstallGuide() {
  const m = document.getElementById('instalar');
  const open = (e) => { e?.preventDefault(); m.hidden = false; document.body.classList.add('modal-on'); m.querySelector('.ios-x').focus(); };
  const close = () => { m.hidden = true; document.body.classList.remove('modal-on'); if (location.hash === '#instalar') history.replaceState(null, '', location.pathname); };
  for (const b of document.querySelectorAll('[data-ios-help]')) b.addEventListener('click', open);
  m.querySelector('.ios-x').addEventListener('click', close);
  m.addEventListener('click', (e) => { if (e.target === m) close(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !m.hidden) close(); });
  if (location.hash === '#instalar') open();
}

renderCta();
setupInstallGuide();
document.getElementById('year').textContent = String(new Date().getFullYear());
