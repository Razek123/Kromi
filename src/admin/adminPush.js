// Avisos con el panel cerrado (Web Push), igual que en Flux: el servidor vive en push/ y el aviso lo muestra
// tools/panel-maestro/public/sw.js. Solo en la app del panel: en /admin del juego manda el service worker del juego.
import { PUSH_SERVER } from '../firebase/studioPing.js';

const KEY = 'kromi_admin_push';
const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const pushApp = import.meta.env.VITE_PANEL_APP === '1';
export const pushPossible = () => pushApp && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export const pushOn = () => pushPossible() && Notification.permission === 'granted' && localStorage.getItem(KEY) === '1';
export const pushBlocked = () => 'Notification' in window && Notification.permission === 'denied';
export const pushHelp = () => (ios && !standalone() ? 'En iPhone, primero instala el panel: en Safari toca Compartir, luego Agregar a inicio, ábrelo desde ese ícono y activa aquí los avisos.' : 'Este navegador no permite avisos. Abre el panel en Chrome o instálalo en tu pantalla de inicio.');

const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
async function call(path, body, token) {
  const r = await fetch(PUSH_SERVER + path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) }, body: JSON.stringify(body) } : {});
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
  return j;
}
// Registra (o renueva) este dispositivo en el servidor. Lanza si no se pudo
export async function pushSync(token) {
  await navigator.serviceWorker.register('/sw.js');
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes((await call('/vapid')).publicKey) });
  await call('/subscribe', { subscription: sub.toJSON() }, token);
}
export async function pushEnable(getToken) {
  if (await Notification.requestPermission() !== 'granted') return false;   // debe ser lo primero tras el toque (iPhone)
  await pushSync(await getToken());
  localStorage.setItem(KEY, '1');
  return true;
}
const current = async () => (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
export async function pushDisable() {
  localStorage.removeItem(KEY);
  if (!pushPossible()) return;
  const sub = await current();
  if (sub) { await call('/unsubscribe', { endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe(); }
}
export async function pushTest() { const sub = await current(); if (!sub) throw new Error('Sin suscripción'); await call('/test', { endpoint: sub.endpoint }); }
