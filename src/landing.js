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

function renderCta() {
  const cta = document.getElementById('cta'), note = document.getElementById('cta-note');
  if (device === 'ios') {
    cta.innerHTML = `<a class="btn btn-gold" href="${ROUTES.play}">${PLAY_ICON}Jugar ahora en iPhone</a>
      <a class="btn btn-ghost" href="#instalar">Instalar como App (2 pasos)</a>`;
    note.textContent = 'Próximamente en App Store · Tu cuenta guarda tu progreso en la nube';
  } else if (device === 'android') {
    if (SITE.playStoreUrl) {
      cta.innerHTML = `<a class="btn btn-gold" href="${esc(SITE.playStoreUrl)}" rel="noopener">${GP_ICON}Descargar en Google Play</a>
        <a class="btn btn-ghost" href="${ROUTES.play}">Jugar en navegador</a>`;
      note.textContent = 'Tu cuenta guarda tu progreso en la nube';
    } else {
      cta.innerHTML = `<a class="btn btn-gold" href="${ROUTES.play}">${PLAY_ICON}Jugar Beta en Android</a>`;
      note.innerHTML = '<span class="badge">Muy pronto en Google Play</span>Tu cuenta guarda tu progreso en la nube';
    }
  } else {
    cta.innerHTML = `<a class="btn btn-gold" href="${ROUTES.play}">${PLAY_ICON}Jugar en navegador</a>`;
    note.textContent = 'Mejor en celular y en horizontal · Tu cuenta guarda tu progreso en la nube';
    // QR hacia esta misma página: en el celular aparecerá el botón correcto para su sistema
    const card = document.getElementById('qr-card');
    try {
      document.getElementById('qr').innerHTML = qrSvg(location.origin + ROUTES.home);
      card.hidden = false;
    } catch { /* sin QR: queda solo el botón */ }
  }
}

// La guía de iPhone solo se muestra en iPhone/iPad; en los demás queda oculta (sigue disponible en #instalar)
function setupInstallGuide() {
  const sec = document.getElementById('instalar');
  if (device !== 'ios' && location.hash !== '#instalar') sec.hidden = true;
}

renderCta();
setupInstallGuide();
document.getElementById('year').textContent = String(new Date().getFullYear());
