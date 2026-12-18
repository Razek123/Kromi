// Beta Cerrada · piezas LIGERAS compartidas (sin importar Firebase, para no inflar el bundle inicial):
// constantes de versión/recompensas, validación de username y el estado de la sesión activa.
// firebaseConfig.js re-exporta las constantes; el SDK de Firebase solo se descarga tras el splash.

import { LOCAL_DEV } from './localDev.js';

export const APP_VERSION = '2.0.0-beta.1';
export const IS_OFFICIAL_LAUNCH = false;
export const FOUNDER_REWARDS = ['skin_beta_founder', 'power_prisma_founder', 'badge_beta_20'];

export const DENIED_MSG = 'Este correo no está autorizado en la beta cerrada de Kromi';

// Recompensas de Fundador tal como se muestran en la bienvenida
export const FOUNDER_REWARD_INFO = {
  skin_beta_founder: { name: 'Skin Fundador Beta', icon: 'shield', desc: 'Atuendo exclusivo de los 20 testers fundadores' },
  power_prisma_founder: { name: 'Poder / Efecto Prisma Fundador', icon: 'rainbow', desc: 'Efecto prismático único para tu Kromi' },
  badge_beta_20: { name: 'Insignia Beta 20', icon: 'medal', desc: 'Insignia visible junto a tu @usuario' },
};

// Feedback: categorías y contextos permitidos (deben coincidir con firestore.rules)
export const FEEDBACK_CATEGORIES = [
  { id: 'bug', label: 'Bug', icon: 'bug' },
  { id: 'sugerencia', label: 'Sugerencia', icon: 'bulb' },
  { id: 'opinion', label: 'Opinión', icon: 'chat' },
];
export const FEEDBACK_CONTEXTS = ['Pradera Prisma', 'Jardín de Cristal', 'Jefe: El Tintero Mayor', 'Alquimia / Cartas', 'Otro'];
export const MSG_MIN = 3, MSG_MAX = 1500;

// Validación del feedback (servicio real y simulado). → '' si todo bien, o el motivo
export function feedbackError({ categoria, contexto, rating, mensaje }) {
  if (!FEEDBACK_CATEGORIES.some((c) => c.id === categoria)) return 'Elige una categoría.';
  if (!FEEDBACK_CONTEXTS.includes(contexto)) return 'Elige dónde pasó.';
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return 'Califica de 1 a 5 estrellas.';
  const m = typeof mensaje === 'string' ? mensaje.trim() : '';
  if (m.length < MSG_MIN) return `Escribe al menos ${MSG_MIN} caracteres.`;
  if (m.length > MSG_MAX) return `Máximo ${MSG_MAX} caracteres.`;
  return '';
}


// ---------- Username ----------
export const USERNAME_RE = /^[a-zA-Z0-9_]{3,16}$/;
// Nombres reservados (comparación exacta en minúsculas; la misma lista vive en firestore.rules)
export const RESERVED_USERNAMES = ['admin', 'administrador', 'arkaden', 'arkaden_games', 'arkadenstudio', 'kromi', 'staff',
  'soporte', 'support', 'moderador', 'mod', 'root', 'system', 'sistema', 'oficial', 'official', 'dev', 'developer', 'null', 'undefined'];

// → { ok, error }
export function validateUsername(name) {
  const u = String(name ?? '').trim();
  if (!u) return { ok: false, error: 'Escribe un nombre de usuario' };
  if (/\s/.test(u)) return { ok: false, error: 'Sin espacios: usa guion bajo (_)' };
  if (u.length < 3) return { ok: false, error: 'Mínimo 3 caracteres' };
  if (u.length > 16) return { ok: false, error: 'Máximo 16 caracteres' };
  if (!USERNAME_RE.test(u)) return { ok: false, error: 'Solo letras, números y guion bajo (_)' };
  if (RESERVED_USERNAMES.includes(u.toLowerCase())) return { ok: false, error: 'Ese nombre está reservado' };
  return { ok: true, error: '' };
}

// ---------- Vinculación de correo (Fundadores · Beta Final) ----------
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const PASS_MIN = 6;
export const OFFLINE_MSG = 'Sin conexión a internet. Revisa tu red y vuelve a intentar.';
export const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false;
// Respuesta neutra (no revela si el correo tiene cuenta: protección contra enumeración de correos)
export const RESET_SENT_MSG = 'Si ese correo tiene una cuenta, te enviamos un enlace para crear una contraseña nueva. Revisa también Spam.';
// → '' si todo bien, o el motivo
export function linkError({ username, email, password }) {
  const v = validateUsername(username);
  if (!v.ok) return v.error;
  if (!EMAIL_RE.test(String(email ?? '').trim())) return 'Escribe un correo válido.';
  if (String(password ?? '').length < PASS_MIN) return `La contraseña necesita al menos ${PASS_MIN} caracteres.`;
  return '';
}
export const FOUNDER_LINK_SKIN = 'skin_proto', FOUNDER_BOSS_SKIN = 'skin_prisma01';

// ---------- Sesión activa (la llena betaGateUI al resolver el acceso) ----------
// status: 'signed_out' | 'denied' | 'needs_onboarding' | 'ready'
export const beta = {
  status: 'signed_out',
  uid: '', email: '', username: '',
  founder: null,       // documento founder_rewards/{uid} (o null)
  offline: false,      // entró con el último acceso verificado guardado (sin red)
  mock: false,         // modo simulado de desarrollo (solo localhost)
};
export const betaReady = () => beta.status === 'ready';

// true solo en el Lanzamiento Oficial, con recompensas elegibles y aún sin canjear
export function canClaimOfficialLaunchRewards(isOfficialLaunch = IS_OFFICIAL_LAUNCH, founder = beta.founder) {
  return isOfficialLaunch === true && founder?.betaRewardsEligible === true && founder?.claimedInOfficialLaunch === false;
}

// Último acceso verificado (para entrar sin conexión con la misma cuenta ya validada)
const ACCESS_KEY = 'kromi_beta_access_v1';
export function rememberAccess(s) {
  try { localStorage.setItem(ACCESS_KEY, JSON.stringify({ uid: s.uid, email: s.email, username: s.username, at: Date.now() })); } catch { /* sin almacenamiento */ }
}
export function recallAccess(uid) {
  try { const a = JSON.parse(localStorage.getItem(ACCESS_KEY) || 'null'); return a && a.uid === uid && a.username ? a : null; } catch { return null; }
}
export function forgetAccess() { try { localStorage.removeItem(ACCESS_KEY); } catch { /* nada */ } }

// Elige el servicio real (Firebase) o el simulado (solo `vite` en desarrollo, sin claves en .env.local).
// PREVIEW: build de vista previa privada (`npm run build:preview`) que SIEMPRE usa el simulador.
// En el build de producción normal MOCK es la constante false y el simulador no entra al bundle.
const MOCK_KEY = 'kromi_beta_mock_on';
export const PREVIEW = import.meta.env.VITE_BETA_PREVIEW === '1';
const flag = () => { try { return localStorage.getItem(MOCK_KEY) === '1'; } catch { return false; } };
// Sandbox Local v1.0 (localDev.js): también usa el simulador (nada viaja a Firebase)
export const MOCK = PREVIEW || LOCAL_DEV || (import.meta.env.DEV && (new URLSearchParams(location.search).has('betaMock') || flag()));
export function setMockMode(on) { try { on ? localStorage.setItem(MOCK_KEY, '1') : localStorage.removeItem(MOCK_KEY); } catch { /* nada */ } }
// Reglas de la contraseña nueva (las mismas en el servicio real y en el simulador) → texto del error o ''
export function newPasswordError(current, next) {
  if (!current) return 'Escribe tu contraseña actual.';
  if (String(next || '').length < 8) return 'La contraseña nueva debe tener al menos 8 caracteres.';
  if (next === current) return 'La contraseña nueva debe ser distinta de la actual.';
  return '';
}

export const authApi = () => (MOCK ? import('./betaMock.js') : import('./betaAuthService.js'));
export const feedbackApi = () => (MOCK ? import('./betaMock.js') : import('./betaFeedbackService.js'));
export const firebaseConfigured = () => !!(import.meta.env.VITE_FIREBASE_API_KEY && import.meta.env.VITE_FIREBASE_PROJECT_ID && import.meta.env.VITE_FIREBASE_APP_ID);
