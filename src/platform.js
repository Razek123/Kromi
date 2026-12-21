// v1.0 FASE 3 — Plataforma: ¿dónde corre KROMI y qué servicios de tienda/anuncios puede usar?
//   · Android nativo (Capacitor, studio.arkaden.kromi): Google Play Billing + AdMob con recompensa.
//   · iPhone / iPad (Safari o PWA en pantalla de inicio) y Web: sin pasarela ni anuncios; la cuenta, el VIP
//     y las compras hechas en Android se sincronizan desde Firebase.
//   · Simulador (VITE_LOCAL_DEV_MODE=true en `vite` y abierto desde localhost/LAN): finge Billing y AdMob.
// Pieza ligera y segura: NO importa ningún plugin nativo por npm. En Android los plugins los inyecta
// Capacitor en tiempo de ejecución (window.Capacitor.Plugins); en iPhone/Web simplemente no existen y todo
// se degrada sin errores de consola.
//   Plugins esperados en el proyecto Android (se instalan allí, no en este repo web):
//     AdMob            → @capacitor-community/admob   (initialize, prepareRewardVideoAd, showRewardVideoAd)
//     NativePurchases  → @capgo/native-purchases       (getProducts, purchaseProduct, restorePurchases)
import { LOCAL_DEV } from './firebase/localDev.js';

const nav = typeof navigator !== 'undefined' ? navigator : {};
const ua = nav.userAgent || '';
const cap = typeof globalThis !== 'undefined' ? globalThis.Capacitor : undefined;

const safe = (fn, fb) => { try { return fn(); } catch { return fb; } };

export const APP_ID = 'studio.arkaden.kromi';
export const isNativeAndroid = safe(() => !!(cap?.isNativePlatform?.() && cap.getPlatform?.() === 'android'), false);
// iPadOS se presenta como «Macintosh» pero con pantalla táctil
export const isIOS = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && (nav.maxTouchPoints | 0) > 1);
export const isAndroidWeb = !isNativeAndroid && /Android/i.test(ua);
export const isStandalonePWA = safe(() => matchMedia('(display-mode: standalone)').matches, false) || nav.standalone === true;
// Simulador de Billing y AdMob: solo en desarrollo local (LOCAL_DEV ya exige import.meta.env.DEV + LAN)
export const SIMULATOR = LOCAL_DEV;

export const canUsePlayBilling = isNativeAndroid || SIMULATOR;
export const canUseAdMob = isNativeAndroid || SIMULATOR;

// Plugin nativo de Capacitor por nombre, o null (iPhone/Web/simulador). Nunca lanza.
export function nativePlugin(name) {
  if (!isNativeAndroid) return null;
  return safe(() => cap?.Plugins?.[name] || null, null);
}

// Etiqueta corta para analítica/depuración
export const platformName = isNativeAndroid ? 'android' : isIOS ? (isStandalonePWA ? 'ios-pwa' : 'ios-web') : isAndroidWeb ? 'android-web' : 'web';
