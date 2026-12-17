// Íconos SVG de la interfaz mate cel-shaded (Mapa de Cromalia, Santuario y selector de compañeros).
// Trazo oscuro #232136 y rellenos planos: sin degradados ni brillos.
const OUT = '#232136';

// Vórtice del Abismo Infinito (3 brazos en espiral alrededor de un ojo)
export const VORTEX = `<svg class="ic-vortex" viewBox="0 0 48 48" aria-hidden="true">
  <circle cx="24" cy="24" r="20" fill="#3E2A78" stroke="#120B24" stroke-width="3"/>
  <g fill="none" stroke-linecap="round" stroke-width="4">
    <path d="M24 8a16 16 0 0 1 15 11" stroke="#9B5DE5"/><path d="M38 31a16 16 0 0 1-17 9" stroke="#29C5F6"/><path d="M11 33A16 16 0 0 1 12 13" stroke="#FF4D6D"/>
  </g>
  <g fill="none" stroke-linecap="round" stroke-width="3.2">
    <path d="M24 14a10 10 0 0 1 9 8" stroke="#C9A8FF"/><path d="M31 31a10 10 0 0 1-11 3" stroke="#8FE4FF"/><path d="M15 29a10 10 0 0 1 1-11" stroke="#FFA3B5"/>
  </g>
  <circle cx="24" cy="24" r="5" fill="#120B24" stroke="#FFB82E" stroke-width="2.4"/>
</svg>`;

// Regreso al Santuario: portal en arco con flecha de vuelta
export const PORTAL_BACK = `<svg viewBox="0 0 32 32" aria-hidden="true">
  <path d="M8 28V15a8 8 0 0 1 16 0v13" fill="#FFF8E7" stroke="${OUT}" stroke-width="3" stroke-linejoin="round"/>
  <path d="M4 28h24" stroke="${OUT}" stroke-width="3" stroke-linecap="round"/>
  <path d="M20 19h-8m0 0 3.5-3.5M12 19l3.5 3.5" fill="none" stroke="${OUT}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

// Candado
export const LOCK = `<svg class="ic-lock" viewBox="0 0 24 24" aria-hidden="true">
  <path d="M7.5 10V8a4.5 4.5 0 0 1 9 0v2" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>
  <rect x="4.5" y="10" width="15" height="11" rx="3" fill="currentColor"/>
  <circle cx="12" cy="15.2" r="1.7" fill="#120B24"/>
</svg>`;

// Intercambiar ⇄
export const SWAP = `<svg class="ic-swap" viewBox="0 0 24 24" aria-hidden="true">
  <path d="M4 8h14m0 0-3.5-3.5M18 8l-3.5 3.5M20 16H6m0 0 3.5-3.5M6 16l3.5 3.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

// Silueta de compañero sin rescatar (gotita con interrogación)
export const BUDDY_SIL = `<svg class="ic-sil" viewBox="0 0 40 40" aria-hidden="true">
  <path d="M20 5C14 13 9 19 9 25a11 11 0 0 0 22 0c0-6-5-12-11-20Z" fill="#4A4663" stroke="${OUT}" stroke-width="2.6" stroke-linejoin="round"/>
  <path d="M17 22a3.2 3.2 0 1 1 4.6 2.9c-1 .5-1.6 1.1-1.6 2.3" fill="none" stroke="#C9C3DA" stroke-width="2.4" stroke-linecap="round"/>
  <circle cx="20" cy="31" r="1.5" fill="#C9C3DA"/>
</svg>`;
