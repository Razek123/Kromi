// Feedback in-game de la Beta Cerrada → colección beta_feedback (solo create; ver firestore.rules).
// uid, correo, @usuario, versión y plataforma salen de la sesión: al tester no se le piden datos.
import { addDoc, collection, serverTimestamp } from 'firebase/firestore/lite';
import { getFirebaseAuth, getDb } from './firebaseConfig.js';
import { APP_VERSION, beta, feedbackError } from './betaShared.js';

export { feedbackError };

// Plataforma legible y corta (≤ 200): sistema, modo PWA/navegador y tamaño de pantalla
export function platformInfo() {
  const ua = navigator.userAgent || '';
  const os = /Android/i.test(ua) ? 'Android' : /iPhone|iPad|iPod/i.test(ua) ? 'iOS' : /Windows/i.test(ua) ? 'Windows' : /Mac OS/i.test(ua) ? 'macOS' : /Linux/i.test(ua) ? 'Linux' : 'Otro';
  const pwa = matchMedia('(display-mode: standalone)').matches || navigator.standalone ? 'PWA' : 'Web';
  return `${os} · ${pwa} · ${screen.width}x${screen.height}@${Math.min(devicePixelRatio || 1, 3)} · ${ua}`.slice(0, 200);
}

// → { ok, id?, error? }
export async function submitBetaFeedback({ categoria, contexto, rating, mensaje }) {
  const err = feedbackError({ categoria, contexto, rating, mensaje });
  if (err) return { ok: false, error: err };
  const user = getFirebaseAuth().currentUser;
  if (!user || !beta.username) return { ok: false, error: 'Inicia sesión en la beta para enviar tu opinión.' };
  try {
    const ref = await addDoc(collection(getDb(), 'beta_feedback'), {
      uid: user.uid,
      email: String(user.email || '').toLowerCase(),
      username: beta.username,
      categoria, contexto, rating,
      mensaje: mensaje.trim(),
      appVersion: APP_VERSION,
      platform: platformInfo(),
      timestamp: serverTimestamp(),
    });
    return { ok: true, id: ref.id };
  } catch (e) {
    return { ok: false, error: e?.code === 'unavailable' || navigator.onLine === false ? 'Sin conexión: tu mensaje no se envió. Inténtalo con internet.' : 'No se pudo enviar. Inténtalo de nuevo.' };
  }
}
