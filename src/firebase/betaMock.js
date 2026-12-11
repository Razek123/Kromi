// SIMULADOR de la Beta Cerrada · SOLO desarrollo local (`npx vite`), nunca entra al build de producción.
// Imita betaAuthService + betaFeedbackService con localStorage para probar las pantallas sin claves
// de Firebase. Cuentas de prueba (contraseña de todas: KROMI-TEST-2026):
//   tester@kromi.dev     activo, sin usuario  → Bienvenida + elegir @usuario
//   fundador@kromi.dev   activo, @Fundador_01 → entra directo al Santuario
//   baja@kromi.dev       activo: false        → "no autorizado"
// Usuarios ya ocupados para probar la verificación en vivo: prisma, tintero, fundador_01.
import { FOUNDER_REWARDS, DENIED_MSG, validateUsername, feedbackError, canClaimOfficialLaunchRewards, rememberAccess, forgetAccess } from './betaShared.js';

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
  const d = db();
  if (!d.testers[e] || password !== PASS) return { status: 'error', message: 'Correo o contraseña incorrectos.' };
  d.session = e; put(d);
  return access(d, e);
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
export async function submitBetaFeedback(f) {
  const err = feedbackError(f);
  if (err) return { ok: false, error: err };
  await wait(400);
  const d = db();
  d.feedback.push({ ...f, mensaje: f.mensaje.trim(), at: Date.now() }); d.feedback = d.feedback.slice(-50); put(d);
  return { ok: true, id: 'mock-' + d.feedback.length };
}
