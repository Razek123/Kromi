// Firebase (Auth + Firestore) para la Beta Cerrada de KROMI · ARKADEN Studio.
// Las claves vienen de .env.local (VITE_FIREBASE_*), nunca del código. Este módulo solo se carga
// de forma diferida (tras el splash), así el SDK no retrasa el arranque del juego.
// Firestore "lite": REST sin listeners en tiempo real (mucho más ligero; transacciones incluidas).
import { initializeApp, getApps } from 'firebase/app';
import { initializeAuth, getAuth, browserLocalPersistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore/lite';
import { firebaseConfigured } from './betaShared.js';

export { APP_VERSION, IS_OFFICIAL_LAUNCH, FOUNDER_REWARDS } from './betaShared.js';

export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = firebaseConfigured;

let app = null, auth = null, db = null;

// Inicializa una sola vez. La sesión persiste en localStorage (browserLocalPersistence):
// sobrevive al cierre de la PWA y a recargas en el celular.
function init() {
  if (app) return;
  if (!isFirebaseConfigured()) throw Object.assign(new Error('Firebase sin configurar (.env.local)'), { code: 'kromi/not-configured' });
  app = getApps()[0] || initializeApp(firebaseConfig);
  try { auth = initializeAuth(app, { persistence: [browserLocalPersistence] }); } catch { auth = getAuth(app); }   // ya inicializado (HMR)
  auth.languageCode = 'es';
  db = getFirestore(app);
}

export function getFirebaseAuth() { init(); return auth; }
export function getDb() { init(); return db; }
