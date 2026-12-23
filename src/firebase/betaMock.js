// SIMULADOR de la Beta Cerrada · SOLO desarrollo local (`npx vite`), nunca entra al build de producción.
// Imita betaAuthService + betaFeedbackService con localStorage para probar las pantallas sin claves
// de Firebase. Cuentas de prueba (contraseña de todas: KROMI-TEST-2026):
//   tester@kromi.dev     activo, sin usuario  → Bienvenida + elegir @usuario
//   fundador@kromi.dev   activo, @Fundador_01 → entra directo al Santuario
//   baja@kromi.dev       activo: false        → "no autorizado"
// Usuarios ya ocupados para probar la verificación en vivo: prisma, tintero, fundador_01.
import { FOUNDER_REWARDS, DENIED_MSG, validateUsername, feedbackError, canClaimOfficialLaunchRewards, rememberAccess, forgetAccess, linkError, FOUNDER_LINK_SKIN, EMAIL_RE, OFFLINE_MSG, isOffline, RESET_SENT_MSG, newPasswordError } from './betaShared.js';

export { validateUsername, canClaimOfficialLaunchRewards };
export const isFirebaseConfigured = () => true;

const KEY = 'kromi_beta_mock_db', PASS = 'KROMI-TEST-2026';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function fresh() {
  return {
    session: null,
    testers: {
      'tester@kromi.dev': { uid: 'mock-uid-tester', activo: true, username: null },
      'fundador@kromi.dev': { uid: 'mock-uid-fundador', activo: true, username: 'Fundador_01' },
      'baja@kromi.dev': { uid: 'mock-uid-baja', activo: false, username: null },
    },
    usernames: { prisma: 'x1', tintero: 'x2', fundador_01: 'mock-uid-fundador' },
    founder: { 'mock-uid-fundador': { betaRewardsEligible: true, rewards: [...FOUNDER_REWARDS], claimedInOfficialLaunch: false } },
    progress: {}, feedback: [],
  };
}
function db() { try { return JSON.parse(localStorage.getItem(KEY)) || fresh(); } catch { return fresh(); } }
function put(d) { localStorage.setItem(KEY, JSON.stringify(d)); }

function access(d, email) {
  const t = d.testers[email];
  if (!t || t.activo !== true) { d.session = null; put(d); return { status: 'denied', message: DENIED_MSG }; }
  const base = { uid: t.uid, email, username: '', founder: null, offline: false };
  if (!t.username) return { ...base, status: 'needs_onboarding' };
  const out = { ...base, status: 'ready', username: t.username, founder: d.founder[t.uid] || null };
  rememberAccess(out);
  return out;
}

export async function restoreBetaSession() { await wait(250); const d = db(); return d.session ? access(d, d.session) : { status: 'signed_out' }; }
export function watchBetaSession() { return () => {}; }
export async function loginBeta(email, password) {
  await wait(450);
  const e = String(email || '').trim().toLowerCase();
  if (!e || !password) return { status: 'error', message: 'Escribe tu correo y tu contraseña.' };
  if (isOffline()) return { status: 'error', message: OFFLINE_MSG };
  const d = db();
  if (!d.testers[e] || password !== PASS) return { status: 'error', message: 'Correo o contraseña incorrectos.' };
  d.session = e; put(d);
  return access(d, e);
}
export async function resetPassword(email) {
  await wait(350);
  const e = String(email || '').trim().toLowerCase();
  if (!EMAIL_RE.test(e)) return { ok: false, error: 'Escribe arriba el correo de tu cuenta y vuelve a tocar «¿Olvidaste tu contraseña?».' };
  if (isOffline()) return { ok: false, error: OFFLINE_MSG };
  return { ok: true, message: RESET_SENT_MSG };
}
export async function changePassword(current, next) {
  await wait(400);
  const bad = newPasswordError(current, next);
  if (bad) return { ok: false, error: bad };
  if (isOffline()) return { ok: false, error: OFFLINE_MSG };
  return current === PASS ? { ok: true } : { ok: false, error: 'Tu contraseña actual no es correcta.' };   // el simulador no la guarda
}
export async function deleteAccount(password) {
  await wait(500);
  if (!password) return { ok: false, error: 'Escribe tu contraseña para confirmar.' };
  if (isOffline()) return { ok: false, error: OFFLINE_MSG };
  if (password !== PASS) return { ok: false, error: 'Contraseña incorrecta.' };
  const d = db(), uid = mockUid(d);
  for (const [k, v] of Object.entries(d.usernames)) if (v === uid) delete d.usernames[k];
  for (const [k, v] of Object.entries(d.vault || {})) if (v.uid === uid) delete d.vault[k];
  if (d.users) delete d.users[uid];
  delete d.progress[uid];
  if (d.session) { const t = d.testers[d.session]; if (t) t.username = null; }
  d.session = null; put(d); forgetAccess();
  return { ok: true };
}
export async function logoutBeta() { forgetAccess(); const d = db(); d.session = null; put(d); }
export async function checkUsernameAvailable(name) {
  const v = validateUsername(name);
  if (!v.ok) return { ok: false, available: false, error: v.error };
  await wait(220);
  const taken = !!db().usernames[name.trim().toLowerCase()];
  return { ok: true, available: !taken, error: taken ? 'Ese usuario ya está ocupado' : '' };
}
export async function claimUsername(name) {
  const v = validateUsername(name);
  if (!v.ok) return { ok: false, error: v.error };
  await wait(500);
  const d = db(), t = d.testers[d.session];
  if (!t) return { ok: false, error: 'Tu sesión expiró. Vuelve a entrar.' };
  const username = name.trim(), lo = username.toLowerCase();
  if (d.usernames[lo]) return { ok: false, error: 'Ese usuario ya está ocupado. Prueba con otro.' };
  if (t.username) return { ok: false, error: 'Tu cuenta ya tiene un usuario. Recarga para entrar.' };
  d.usernames[lo] = t.uid; t.username = username;
  const founder = { uid: t.uid, email: d.session, username, usernameLower: lo, betaRewardsEligible: true, rewards: [...FOUNDER_REWARDS], claimedInOfficialLaunch: false };
  d.founder[t.uid] = founder; put(d);
  rememberAccess({ uid: t.uid, email: d.session, username });
  return { ok: true, username, founder };
}
export async function savePlayerProgress(snapshot) { const d = db(); if (!d.session) return false; d.progress[d.testers[d.session].uid] = snapshot; put(d); return true; }
export async function loadPlayerProgress() { const d = db(); return d.session ? d.progress[d.testers[d.session].uid] || null : null; }
export async function savePublicProfile(card) { const d = db(); if (!d.session) return false; (d.publicProfiles ||= {})[d.testers[d.session].uid] = card; put(d); return true; }
export async function submitBetaFeedback(f) {
  const err = feedbackError(f);
  if (err) return { ok: false, error: err };
  await wait(400);
  const d = db();
  d.feedback.push({ ...f, mensaje: f.mensaje.trim(), at: Date.now() }); d.feedback = d.feedback.slice(-50); put(d);
  return { ok: true, id: 'mock-' + d.feedback.length };
}

// ---------- Fundadores (Beta Final) · simulado: users/{uid} y founder_rewards/{username_lower} en localStorage ----------
// Correo ya usado para probar el error: ocupado@kromi.dev. Sin sesión del simulador se usa la del Sandbox (local-dev).
const mockUid = (d) => (d.session && d.testers[d.session] ? d.testers[d.session].uid : 'local-dev');
export async function linkFounderAccount({ username, email, password }) {
  const err = linkError({ username, email, password });
  if (err) return { ok: false, error: err };
  if (isOffline()) return { ok: false, error: OFFLINE_MSG };
  await wait(600);
  const d = db(), uid = mockUid(d), name = username.trim(), lo = name.toLowerCase(), mail = email.trim().toLowerCase();
  d.users ||= {}; d.vault ||= {};
  if ((mail === 'ocupado@kromi.dev' && password !== PASS) || Object.values(d.users).some((u) => u.email === mail && u.uid !== uid)) return { ok: false, error: 'Ese correo ya tiene una cuenta y la contraseña no coincide. Toca «¿Olvidaste tu contraseña?» para crear una nueva.' };
  if ((d.usernames[lo] && d.usernames[lo] !== uid) || (d.vault[lo] && d.vault[lo].uid !== uid)) return { ok: false, error: 'Ese @usuario ya está ocupado. Prueba con otro.' };
  d.usernames[lo] = uid;
  d.users[uid] = { uid, username: name, email: mail, isFounder: true, createdAt: d.users[uid]?.createdAt || Date.now() };
  const prev = d.vault[lo];
  const skinsEarned = [...new Set([...(prev?.skinsEarned || []), FOUNDER_LINK_SKIN])];
  d.vault[lo] = { uid, username: name, email: mail, isFounder: true, claimedInV1: prev?.claimedInV1 === true, skinsEarned };
  put(d);
  return { ok: true, username: name, email: mail, skinsEarned, pendingVerify: false };
}
export async function saveFounderVault({ username }) { await wait(200); return { ok: true, skinsEarned: db().vault?.[String(username || '').toLowerCase()]?.skinsEarned || [FOUNDER_LINK_SKIN] }; }
export async function loadFounderVault(username) { await wait(200); return db().vault?.[String(username || '').toLowerCase()] || null; }
export async function earnFounderSkin(username, skin) {
  await wait(250);
  const d = db(), f = d.vault?.[String(username || '').toLowerCase()];
  if (!f) return false;
  if (!f.skinsEarned.includes(skin)) f.skinsEarned.push(skin);
  put(d);
  return true;
}
