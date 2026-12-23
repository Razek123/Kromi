// Firebase (Auth + Firestore) para la Beta Cerrada de KROMI · ARKADEN Studio.
// Las claves vienen de .env.local (VITE_FIREBASE_*), nunca del código. Este módulo solo se carga
// de forma diferida (tras el splash), así el SDK no retrasa el arranque del juego.
// Firestore "lite": REST sin listeners en tiempo real (mucho más ligero; transacciones incluidas).
import { initializeApp, getApps } from 'firebase/app';
import { initializeAuth, getAuth, indexedDBLocalPersistence, browserLocalPersistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore/lite';
import { firebaseConfigured } from './betaShared.js';
import { LOCAL_DEV } from './localDev.js';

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

// Inicializa una sola vez. La sesión persiste en el dispositivo (IndexedDB y, si falla, localStorage):
// sobrevive al cierre de la PWA, a recargas y a reinicios del celular hasta que el tester pulse «Salir».
function init() {
  if (app) return;
  // Sandbox Local v1.0: el proyecto Firebase de la Beta Cerrada no se toca NUNCA desde aquí
  if (LOCAL_DEV) throw Object.assign(new Error('Sandbox local v1.0: Firebase desactivado'), { code: 'kromi/local-dev' });
  if (!isFirebaseConfigured()) throw Object.assign(new Error('Firebase sin configurar (.env.local)'), { code: 'kromi/not-configured' });
  app = getApps()[0] || initializeApp(firebaseConfig);
  try { auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] }); } catch { auth = getAuth(app); }   // ya inicializado (HMR)
  auth.languageCode = 'es';
  db = getFirestore(app);
  // Pide al navegador no borrar el almacenamiento (y con él la sesión) cuando falte espacio
  try { navigator.storage?.persist?.(); } catch { /* no soportado */ }
}

export function getFirebaseAuth() { init(); return auth; }
export function getDb() { init(); return db; }
