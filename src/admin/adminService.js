// Panel Maestro · Firestore real. La seguridad vive en firestore.rules › isAdmin(): esta página no concede nada, y sin
// la cuenta del estudio todas las lecturas globales se rechazan en el servidor.
// Usa una app de Firebase con nombre propio: entrar aquí no cambia la sesión del juego en el mismo navegador.
import { initializeApp, getApps } from 'firebase/app';
import { browserLocalPersistence, getAuth, indexedDBLocalPersistence, initializeAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { addDoc, collection, collectionGroup, doc, getDoc, getDocs, getFirestore, serverTimestamp, updateDoc } from 'firebase/firestore/lite';
import { firebaseConfig, isFirebaseConfigured } from '../firebase/firebaseConfig.js';

const NAME = 'kromi-admin';
let auth = null, db = null;
// Al arrancar, Firebase borra la sesión guardada ante cualquier error que no sea de red. Una caída pasajera del
// servidor de cuentas (5xx) o su límite de uso (429) se trata como falta de red, para no perder la sesión.
function keepSessionOnOutage() {
  const real = globalThis.fetch.bind(globalThis);
  globalThis.fetch = async (input, opt) => {
    const r = await real(input, opt), host = new URL(typeof input === 'string' ? input : input.url || String(input), location.href).hostname;
    if ((r.status >= 500 || r.status === 429) && (host === 'identitytoolkit.googleapis.com' || host === 'securetoken.googleapis.com')) throw new TypeError('Servidor de cuentas no disponible');
    return r;
  };
}
function init() {
  if (auth) return;
  if (!isFirebaseConfigured()) throw Object.assign(new Error('config'), { code: 'kromi/not-configured' });
  keepSessionOnOutage();
  const app = getApps().find((a) => a.name === NAME) || initializeApp(firebaseConfig, NAME);
  try { auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] }); } catch { auth = getAuth(app); }
  db = getFirestore(app);
  // Pide al celular no borrar la sesión guardada cuando falte espacio
  try { navigator.storage?.persist?.().catch(() => {}); } catch { /* no soportado */ }
}

export const mock = false;
export async function restore() {
  init();
  return new Promise((res) => { const off = onAuthStateChanged(auth, (u) => { off(); res(u ? { uid: u.uid, email: u.email || '' } : null); }, () => { off(); res(null); }); });
}
export async function login(email, pass) { init(); const { user } = await signInWithEmailAndPassword(auth, email.trim(), pass); return { uid: user.uid, email: user.email || '' }; }
// Renueva el permiso de la sesión guardada (p. ej. tras un rechazo pasajero) sin cerrarla
export async function refresh() { init(); await auth.currentUser?.getIdToken(true); }
export async function idToken() { init(); return auth.currentUser.getIdToken(); }
export async function logout() { init(); await signOut(auth); }

const all = async (ref) => (await getDocs(ref)).docs.map((d) => ({ ...d.data(), id: d.id }));
// Lanza permission-denied si la cuenta no es la del estudio. Lo demás se degrada con un aviso (failed).
export async function loadAll() {
  init();
  const progress = await all(collection(db, 'player_progress'));
  const failed = [], opt = (name, p) => p.catch((e) => { failed.push({ name, code: e?.code || '' }); return []; });
  const [users, testers, feedback, gifts] = await Promise.all([
    opt('usuarios', all(collection(db, 'users'))),
    opt('cupos Beta', all(collection(db, 'beta_testers'))),
    opt('opiniones', all(collection(db, 'beta_feedback'))),
    opt('regalos', all(collectionGroup(db, 'pending'))),
  ]);
  return { progress, users, testers, feedback, gifts, failed };
}
export async function setFeedbackStatus(id, estado) {
  await updateDoc(doc(db, 'beta_feedback', id), { estado, estadoAt: serverTimestamp(), estadoBy: auth.currentUser.uid });
}
// @usuario exacto → { uid, username } | null (para cuentas que aún no tienen progreso en la nube)
export async function findUser(name) {
  const s = await getDoc(doc(db, 'usernames', name.toLowerCase()));
  return s.exists() ? { uid: s.data().uid, username: s.data().username } : null;
}
export async function sendGift(g) {
  const r = await addDoc(collection(db, 'player_gifts', g.uid, 'pending'), { ...g, sentBy: auth.currentUser.uid, createdAt: serverTimestamp(), claimed: false });
  return r.id;
}
