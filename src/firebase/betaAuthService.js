// Beta Cerrada de KROMI: acceso solo con correo + contraseña (cuentas creadas por ARKADEN con
// scripts/seed-beta-testers.mjs). NO hay registro público: createUserWithEmailAndPassword no se usa.
//
// Colecciones (ver firestore.rules):
//   beta_testers/{correo}      whitelist (activo, username, recompensas)
//   usernames/{usernameLower}  reserva única de @usuario
//   founder_rewards/{uid}      recompensas de Fundador (sobreviven al reseteo de la v1.0)
//   player_progress/{uid}      progreso de la beta (se puede borrar en la v1.0 sin tocar lo anterior)
import { pingStudio } from './studioPing.js';
import {
  signInWithEmailAndPassword, signOut, onAuthStateChanged, createUserWithEmailAndPassword, linkWithCredential,
  EmailAuthProvider, verifyBeforeUpdateEmail, sendPasswordResetEmail, reauthenticateWithCredential, deleteUser, updatePassword,
} from 'firebase/auth';
import { doc, getDoc, setDoc, deleteDoc, runTransaction, serverTimestamp } from 'firebase/firestore/lite';
import { getFirebaseAuth, getDb, isFirebaseConfigured } from './firebaseConfig.js';
import {
  APP_VERSION, FOUNDER_REWARDS, DENIED_MSG, validateUsername, rememberAccess, recallAccess, forgetAccess,
  canClaimOfficialLaunchRewards, linkError, FOUNDER_LINK_SKIN, EMAIL_RE, beta, OFFLINE_MSG, isOffline, RESET_SENT_MSG, newPasswordError,
} from './betaShared.js';

export { validateUsername, canClaimOfficialLaunchRewards, isFirebaseConfigured };

const lower = (s) => String(s ?? '').trim().toLowerCase();
const NET_CODES = new Set(['unavailable', 'deadline-exceeded', 'auth/network-request-failed', 'auth/timeout']);
const isNetErr = (e) => NET_CODES.has(e?.code) || (typeof navigator !== 'undefined' && navigator.onLine === false);

function authError(e) {
  switch (e?.code) {
    case 'auth/invalid-credential': case 'auth/wrong-password': case 'auth/user-not-found': case 'auth/invalid-login-credentials':
      return 'Correo o contraseña incorrectos.';
    case 'auth/invalid-email': return 'Ese correo no es válido.';
    case 'auth/user-disabled': return 'Esta cuenta está desactivada. Escríbenos a ARKADEN Studio.';
    case 'auth/too-many-requests': return 'Demasiados intentos. Espera unos minutos y vuelve a probar.';
    case 'auth/network-request-failed': return 'Sin conexión a internet. Revisa tu red y vuelve a intentar.';
    default: return 'No pudimos iniciar sesión. Inténtalo de nuevo.';
  }
}

// ---------- Acceso ----------
// Decide qué puede hacer un usuario autenticado según su documento en beta_testers.
// → { status: 'signed_out' | 'denied' | 'needs_onboarding' | 'ready' | 'error', message?, uid, email, username, founder, offline }
export async function resolveAccess(user) {
  if (!user) return { status: 'signed_out' };
  const email = lower(user.email);
  const base = { uid: user.uid, email, username: '', founder: null, offline: false };
  let tester;
  try {
    const snap = await getDoc(doc(getDb(), 'beta_testers', email));
    tester = snap.exists() ? snap.data() : null;
  } catch (e) {
    if (e?.code !== 'permission-denied') {
      // Sin red o fallo pasajero del servidor: la sesión NO se cierra. Si este uid ya fue verificado
      // en este dispositivo se juega con lo guardado; si no, se pide reintentar (sin cerrar sesión).
      const a = recallAccess(user.uid);
      if (a) return { ...base, status: 'ready', username: a.username, offline: true };
      return { ...base, status: 'error', message: isNetErr(e)
        ? 'Sin conexión: necesitamos internet para verificar tu acceso la primera vez.'
        : 'No pudimos verificar tu acceso ahora. Vuelve a intentar en un momento.' };
    }
    tester = null;    // permission-denied: no autorizado
  }
  if (!tester || tester.activo !== true) {
    await logoutBeta();
    return { status: 'denied', message: DENIED_MSG };
  }
  const username = typeof tester.username === 'string' ? tester.username.trim() : '';
  if (!username) return { ...base, status: 'needs_onboarding' };
  let founder = null;
  try {
    const f = await getDoc(doc(getDb(), 'founder_rewards', user.uid));
    founder = f.exists() ? f.data() : null;
  } catch { /* las recompensas se vuelven a leer en la próxima sesión */ }
  const out = { ...base, status: 'ready', username, founder };
  rememberAccess(out);
  return out;
}

// Restaura la sesión guardada (PWA reabierta): primera notificación de onAuthStateChanged
export function restoreBetaSession() {
  const auth = getFirebaseAuth();
  return new Promise((resolve) => {
    const off = onAuthStateChanged(auth, (user) => { off(); resolve(resolveAccess(user)); }, () => { off(); resolve({ status: 'signed_out' }); });
  });
}

// Avisa si la sesión se cierra o cambia después (p. ej. cuenta revocada en otro dispositivo)
export function watchBetaSession(cb) {
  return onAuthStateChanged(getFirebaseAuth(), (user) => { resolveAccess(user).then(cb); });
}

export async function loginBeta(email, password) {
  const e = lower(email);
  if (!e || !password) return { status: 'error', message: 'Escribe tu correo y tu contraseña.' };
  if (isOffline()) return { status: 'error', message: OFFLINE_MSG };
  try {
    const cred = await signInWithEmailAndPassword(getFirebaseAuth(), e, password);
    return resolveAccess(cred.user);
  } catch (err) {
    return { status: 'error', message: authError(err) };
  }
}

// «¿Olvidaste tu contraseña?»: correo de Firebase (plantilla en español) para crear una contraseña nueva.
// → { ok, message } | { ok: false, error }
export async function resetPassword(email) {
  const e = lower(email);
  if (!EMAIL_RE.test(e)) return { ok: false, error: 'Escribe arriba el correo de tu cuenta y vuelve a tocar «¿Olvidaste tu contraseña?».' };
  if (isOffline()) return { ok: false, error: OFFLINE_MSG };
  const auth = getFirebaseAuth();
  auth.languageCode = 'es';
  try {
    await sendPasswordResetEmail(auth, e);
  } catch (err) {
    if (err?.code === 'auth/user-not-found') return { ok: true, message: RESET_SENT_MSG };   // sin revelar si existe
    if (err?.code === 'auth/invalid-email') return { ok: false, error: 'Ese correo no es válido.' };
    if (err?.code === 'auth/too-many-requests') return { ok: false, error: 'Demasiados intentos. Espera unos minutos y vuelve a probar.' };
    if (err?.code === 'auth/network-request-failed') return { ok: false, error: OFFLINE_MSG };
    return { ok: false, error: 'No pudimos enviar el correo. Inténtalo de nuevo.' };
  }
  return { ok: true, message: RESET_SENT_MSG };
}

// ---------- Cambiar contraseña (Ajustes › Cuenta) ----------
// Confirma la actual y guarda la nueva; las sesiones abiertas en otros dispositivos se cierran.
// → { ok } | { ok: false, error }
export async function changePassword(current, next) {
  const user = getFirebaseAuth().currentUser;
  if (!user) return { ok: false, error: 'Tu sesión expiró. Vuelve a entrar e inténtalo otra vez.' };
  const bad = newPasswordError(current, next);
  if (bad) return { ok: false, error: bad };
  if (isOffline()) return { ok: false, error: OFFLINE_MSG };
  try {
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(lower(user.email), current));
    await updatePassword(user, next);
    return { ok: true };
  } catch (e) {
    if (/invalid-credential|wrong-password|invalid-login-credentials|user-mismatch/.test(e?.code || '')) return { ok: false, error: 'Tu contraseña actual no es correcta.' };
    if (/weak-password|password-does-not-meet/.test(e?.code || '')) return { ok: false, error: 'Elige una contraseña más segura.' };
    if (e?.code === 'auth/network-request-failed') return { ok: false, error: OFFLINE_MSG };
    if (e?.code === 'auth/too-many-requests') return { ok: false, error: authError(e) };
    return { ok: false, error: 'No pudimos cambiar tu contraseña. Inténtalo de nuevo.' };
  }
}

export async function logoutBeta() {
  forgetAccess();
  try { await signOut(getFirebaseAuth()); } catch { /* ya estaba fuera */ }
}

// ---------- Username único ----------
// Disponibilidad en vivo (usernames/{lower}). → { ok, available, error }
export async function checkUsernameAvailable(name) {
  const v = validateUsername(name);
  if (!v.ok) return { ok: false, available: false, error: v.error };
  try {
    const snap = await getDoc(doc(getDb(), 'usernames', lower(name)));
    return { ok: true, available: !snap.exists(), error: snap.exists() ? 'Ese usuario ya está ocupado' : '' };
  } catch (e) {
    return { ok: false, available: false, error: isNetErr(e) ? 'Sin conexión para comprobar el nombre' : 'No se pudo comprobar el nombre' };
  }
}

// Reserva atómica: usernames + beta_testers + founder_rewards en UNA transacción (o nada).
// → { ok, username?, founder?, error? }
export async function claimUsername(name) {
  const v = validateUsername(name);
  if (!v.ok) return { ok: false, error: v.error };
  const user = getFirebaseAuth().currentUser;
  if (!user) return { ok: false, error: 'Tu sesión expiró. Vuelve a entrar.' };
  const username = String(name).trim(), usernameLower = username.toLowerCase(), email = lower(user.email);
  const db = getDb();
  const uRef = doc(db, 'usernames', usernameLower), tRef = doc(db, 'beta_testers', email), fRef = doc(db, 'founder_rewards', user.uid);
  try {
    await runTransaction(db, async (tx) => {
      const [uSnap, tSnap] = [await tx.get(uRef), await tx.get(tRef)];
      if (uSnap.exists()) throw Object.assign(new Error('taken'), { code: 'kromi/taken' });
      const t = tSnap.exists() ? tSnap.data() : null;
      if (!t || t.activo !== true) throw Object.assign(new Error('denied'), { code: 'kromi/denied' });
      if (t.username) throw Object.assign(new Error('already'), { code: 'kromi/already' });
      tx.set(uRef, { uid: user.uid, email, username, createdAt: serverTimestamp() });
      tx.update(tRef, {
        uid: user.uid, username, usernameLower, betaRewardsUnlocked: true, rewards: [...FOUNDER_REWARDS],
        rewardsClaimedInLaunch: false, onboardedAt: serverTimestamp(),
      });
      tx.set(fRef, {
        uid: user.uid, email, username, usernameLower, betaRewardsEligible: true, rewards: [...FOUNDER_REWARDS],
        claimedInOfficialLaunch: false, unlockedAt: serverTimestamp(),
      });
    });
  } catch (e) {
    const msg = {
      'kromi/taken': 'Ese usuario ya está ocupado. Prueba con otro.',
      'kromi/denied': 'Este correo no está autorizado en la beta cerrada de Kromi',
      'kromi/already': 'Tu cuenta ya tiene un usuario. Recarga para entrar.',
      'permission-denied': 'Ese usuario no está disponible. Prueba con otro.',   // carrera: alguien lo tomó primero
    }[e?.code] || (isNetErr(e) ? 'Sin conexión. Vuelve a intentar.' : 'No se pudo reservar el usuario. Inténtalo de nuevo.');
    return { ok: false, error: msg, code: e?.code };
  }
  const founder = { uid: user.uid, email, username, usernameLower, betaRewardsEligible: true, rewards: [...FOUNDER_REWARDS], claimedInOfficialLaunch: false };
  rememberAccess({ uid: user.uid, email, username });
  return { ok: true, username, founder };
}

// ---------- Progreso de la beta (separado: se reinicia a 0 en la v1.0) ----------
export async function savePlayerProgress(snapshot) {
  const user = getFirebaseAuth().currentUser;
  if (!user) return false;
  try {
    await setDoc(doc(getDb(), 'player_progress', user.uid), { ...snapshot, uid: user.uid, appVersion: APP_VERSION, updatedAt: serverTimestamp() });
    pingStudio(user, snapshot);   // avisos del Panel Maestro; sin await: no retrasa el guardado
    return true;
  } catch { return false; }
}

// Beta · Perfil de Pintor: ficha pública para el futuro Ranking (profile.js › publicProfile()).
// users/{uid}/publicProfile/card — requiere la regla nueva de firestore.rules (publicación manual).
export async function savePublicProfile(card) {
  const user = getFirebaseAuth().currentUser;
  if (!user) return false;
  try {
    await setDoc(doc(getDb(), 'users', user.uid, 'publicProfile', 'card'), { ...card, uid: user.uid, appVersion: APP_VERSION, updatedAt: serverTimestamp() });
    return true;
  } catch { return false; }   // reglas aún sin publicar o sin red: el espejo «perfil» de player_progress sigue funcionando
}

export async function loadPlayerProgress() {
  const user = getFirebaseAuth().currentUser;
  if (!user) return null;
  try {
    const snap = await getDoc(doc(getDb(), 'player_progress', user.uid));
    return snap.exists() ? snap.data() : null;
  } catch { return null; }
}

// ---------- Fundadores (Beta Final): vincular correo real + Bóveda ----------
//   users/{uid}                     { uid, username, email, isFounder: true, createdAt }
//   founder_rewards/{username_lower} { uid, username, email, isFounder: true, claimedInV1: false, skinsEarned: [...] }
// (founder_rewards/{uid} de la Beta Cerrada se conserva tal cual: la clave nueva es el @usuario en minúsculas)
function linkAuthError(e) {
  switch (e?.code) {
    case 'auth/email-already-in-use': case 'auth/credential-already-in-use': return 'Ese correo ya tiene una cuenta. Inicia sesión con él o usa otro.';
    case 'kromi/wrong-current': return 'Esa no es la contraseña de tu cuenta. Escribe la misma con la que entras a la Beta, o toca «¿Olvidaste tu contraseña?».';
    case 'kromi/wrong-pass': return 'Ese correo ya tiene una cuenta y la contraseña no coincide. Toca «¿Olvidaste tu contraseña?» para crear una nueva.';
    case 'auth/invalid-email': return 'Ese correo no es válido.';
    case 'auth/weak-password': return 'La contraseña es muy débil: usa al menos 6 caracteres.';
    case 'auth/requires-recent-login': return 'Por seguridad, cierra sesión (Ajustes › Cuenta), vuelve a entrar y repite la vinculación.';
    case 'auth/provider-already-linked': return 'Tu cuenta ya tiene un correo vinculado.';
    case 'auth/operation-not-allowed': return 'La vinculación por correo no está habilitada todavía.';
    case 'auth/network-request-failed': return 'Sin conexión a internet. Revisa tu red y vuelve a intentar.';
    case 'auth/too-many-requests': return 'Demasiados intentos. Espera unos minutos y vuelve a probar.';
    default: return 'No pudimos vincular tu correo. Inténtalo de nuevo.';
  }
}
const union = (a, b) => [...new Set([...(Array.isArray(a) ? a : []), ...b])];

// → { ok, username, email, skinsEarned, pendingVerify?, error? }
export async function linkFounderAccount({ username, email, password }) {
  const err = linkError({ username, email, password });
  if (err) return { ok: false, error: err };
  if (isOffline()) return { ok: false, error: OFFLINE_MSG };
  const auth = getFirebaseAuth(), mail = lower(email), name = String(username).trim(), nameLower = name.toLowerCase();
  let user = auth.currentUser, pendingVerify = false;
  // 1) Auth: sesión anónima → linkWithCredential · cuenta de la Beta → contraseña nueva (+ correo verificado) · sin sesión → cuenta nueva
  try {
    if (user?.isAnonymous) user = (await linkWithCredential(user, EmailAuthProvider.credential(mail, password))).user;
    else if (user) {
      // Cuenta de la Beta ya abierta: la contraseña escrita debe ser la de la cuenta (se confirma sin cambiarla)
      const cur = lower(user.email);
      try { await reauthenticateWithCredential(user, EmailAuthProvider.credential(cur || mail, password)); } catch (e) {
        if (/invalid-credential|wrong-password|invalid-login-credentials|user-mismatch/.test(e?.code || '')) throw Object.assign(new Error('cur'), { code: 'kromi/wrong-current' });
        throw e;
      }
      // Correo distinto al de la cuenta: Firebase envía un enlace para confirmarlo antes de cambiarlo
      if (cur !== mail) { await verifyBeforeUpdateEmail(user, mail); pendingVerify = true; }
    } else {
      // Sin sesión: Crear cuenta; si el correo ya existe, Iniciar sesión con esa contraseña (otro dispositivo)
      try { user = (await createUserWithEmailAndPassword(auth, mail, password)).user; } catch (e) {
        if (e?.code !== 'auth/email-already-in-use') throw e;
        try { user = (await signInWithEmailAndPassword(auth, mail, password)).user; } catch (e2) {
          if (/invalid-credential|wrong-password|invalid-login-credentials/.test(e2?.code || '')) throw Object.assign(new Error('pass'), { code: 'kromi/wrong-pass' });
          throw e2;
        }
      }
    }
  } catch (e) { return { ok: false, error: linkAuthError(e), code: e?.code }; }
  // 2) Firestore: @usuario único + users/{uid} + founder_rewards/{username_lower}, todo o nada
  try {
    const skinsEarned = await writeFounderVault(user, name, mail);
    rememberAccess({ uid: user.uid, email: mail, username: name });
    return { ok: true, username: name, email: mail, skinsEarned, pendingVerify };
  } catch (e) {
    if (e?.code === 'kromi/has-name') return { ok: false, error: `Tu cuenta ya está vinculada a @${e.name}. Usa ese usuario.`, code: e.code };
    if (e?.code === 'kromi/taken') return { ok: false, error: 'Ese @usuario ya está ocupado. Prueba con otro.', code: e.code };
    // El correo ya quedó validado con Auth. Si la nube no acepta aún la Bóveda (reglas sin publicar o sin red)
    // y el @usuario es el que ya es tuyo en la Beta, la vinculación vale igual: la Bóveda se sincroniza sola
    // después (founder.js › syncFounder → saveFounderVault).
    const own = [recallAccess(user.uid)?.username, beta.uid === user.uid ? beta.username : ''].some((u) => u && lower(u) === nameLower);
    if (own && (e?.code === 'permission-denied' || isNetErr(e))) return { ok: true, username: name, email: mail, skinsEarned: [FOUNDER_LINK_SKIN], pendingVerify, cloudPending: true };
    const msg = e?.code === 'permission-denied' ? 'El servidor rechazó la vinculación (permisos). Avísanos con «Enviar Opinión» y lo arreglamos.'
      : isNetErr(e) ? 'Sin conexión. Vuelve a intentar.' : 'No se pudieron guardar tus recompensas. Inténtalo de nuevo.';
    return { ok: false, error: msg, code: e?.code };
  }
}

// Escribe usernames + users + founder_rewards/{handle} en una transacción. → skinsEarned (o lanza)
async function writeFounderVault(user, name, mail) {
  const nameLower = name.toLowerCase();
  const db = getDb(), uRef = doc(db, 'usernames', nameLower), pRef = doc(db, 'users', user.uid), fRef = doc(db, 'founder_rewards', nameLower);
  let skinsEarned = [FOUNDER_LINK_SKIN];
  await runTransaction(db, async (tx) => {
    const [uSnap, fSnap, pSnap] = [await tx.get(uRef), await tx.get(fRef), await tx.get(pRef)];
    if (uSnap.exists() && uSnap.data().uid !== user.uid) throw Object.assign(new Error('taken'), { code: 'kromi/taken' });
    const prevName = pSnap.exists() ? lower(pSnap.data().username) : '';
    if (prevName && prevName !== nameLower) throw Object.assign(new Error('has-name'), { code: 'kromi/has-name', name: pSnap.data().username });
    const f = fSnap.exists() ? fSnap.data() : null;
    if (f && f.uid !== user.uid) throw Object.assign(new Error('taken'), { code: 'kromi/taken' });
    skinsEarned = union(f?.skinsEarned, [FOUNDER_LINK_SKIN]);
    if (!uSnap.exists()) tx.set(uRef, { uid: user.uid, email: mail, username: name, createdAt: serverTimestamp() });
    tx.set(pRef, { uid: user.uid, username: name, email: mail, isFounder: true, ...(pSnap.exists() ? {} : { createdAt: serverTimestamp() }), linkedAt: serverTimestamp() }, { merge: true });
    tx.set(fRef, { uid: user.uid, username: name, email: mail, isFounder: true, claimedInV1: f?.claimedInV1 === true, skinsEarned, updatedAt: serverTimestamp() }, { merge: true });
  });
  return skinsEarned;
}

// Reintento de la Bóveda pendiente (sin contraseña: usa la sesión abierta). → { ok, skinsEarned? }
export async function saveFounderVault({ username, email }) {
  const user = getFirebaseAuth().currentUser;
  if (!user || !username) return { ok: false };
  try { return { ok: true, skinsEarned: await writeFounderVault(user, String(username).trim(), lower(email || user.email)) }; } catch (e) { return { ok: false, code: e?.code }; }

}

// ---------- Eliminar cuenta (Ajustes › Cuenta) ----------
// Pide la contraseña (Firebase exige un inicio de sesión reciente), borra los documentos propios y luego la
// cuenta de Auth. La whitelist beta_testers/{correo} la administra ARKADEN y no se toca.
// → { ok } | { ok: false, error }
export async function deleteAccount(password) {
  const user = getFirebaseAuth().currentUser;
  if (!user) return { ok: false, error: 'Tu sesión expiró. Vuelve a entrar e inténtalo otra vez.' };
  if (!password) return { ok: false, error: 'Escribe tu contraseña para confirmar.' };
  if (isOffline()) return { ok: false, error: OFFLINE_MSG };
  try { await reauthenticateWithCredential(user, EmailAuthProvider.credential(lower(user.email), password)); } catch (e) {
    if (/invalid-credential|wrong-password|invalid-login-credentials|user-mismatch/.test(e?.code || '')) return { ok: false, error: 'Contraseña incorrecta.' };
    return { ok: false, error: e?.code === 'auth/network-request-failed' ? OFFLINE_MSG : authError(e) };
  }
  const db = getDb(), uid = user.uid;
  const gone = async (ref, mine = true) => {
    try { if (mine) { const s = await getDoc(ref); if (!s.exists() || s.data().uid !== uid) return; } await deleteDoc(ref); } catch { /* reglas viejas: se limpia a mano */ }
  };
  let handle = '';
  try { const p = await getDoc(doc(db, 'users', uid)); handle = p.exists() ? lower(p.data().username) : ''; } catch { /* sin perfil */ }
  for (const h of new Set([handle, lower(recallAccess(uid)?.username)].filter(Boolean))) {
    await gone(doc(db, 'founder_rewards', h));
    await gone(doc(db, 'usernames', h));
  }
  await gone(doc(db, 'player_progress', uid), false);
  await gone(doc(db, 'users', uid, 'publicProfile', 'card'), false);
  await gone(doc(db, 'founder_rewards', uid), false);
  await gone(doc(db, 'users', uid), false);
  try { await deleteUser(user); } catch (e) {
    return { ok: false, error: e?.code === 'auth/requires-recent-login' ? 'Por seguridad, cierra sesión, vuelve a entrar y repite.' : 'No pudimos eliminar la cuenta. Inténtalo de nuevo.' };
  }
  forgetAccess();
  return { ok: true };
}

// Bóveda: lee founder_rewards/{username_lower} → { skinsEarned, claimedInV1 } | null
export async function loadFounderVault(username) {
  if (!getFirebaseAuth().currentUser || !username) return null;
  try { const s = await getDoc(doc(getDb(), 'founder_rewards', lower(username))); return s.exists() ? s.data() : null; } catch { return null; }
}
// Hito de campaña (Lord Monocromo): agrega un aspecto a skinsEarned (idempotente) → true si quedó guardado
export async function earnFounderSkin(username, skin) {
  const user = getFirebaseAuth().currentUser;
  if (!user || !username) return false;
  const db = getDb(), fRef = doc(db, 'founder_rewards', lower(username));
  try {
    await runTransaction(db, async (tx) => {
      const f = await tx.get(fRef);
      if (!f.exists() || f.data().uid !== user.uid) throw Object.assign(new Error('no-vault'), { code: 'kromi/no-vault' });
      const cur = f.data().skinsEarned || [];
      if (!cur.includes(skin)) tx.update(fRef, { skinsEarned: union(cur, [skin]), updatedAt: serverTimestamp() });
    });
    return true;
  } catch { return false; }
}
