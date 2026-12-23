// Puerta de la Beta Cerrada (DOM, estilo ARKADEN: obsidiana + ámbar). Tras el splash bloquea el juego hasta que
// el tester entra con su correo y contraseña:
//   1. Acceso Beta Cerrada (correo + contraseña, sin registro público)
//   2. Bienvenida de Fundador (solo la primera vez): agradecimiento + recompensas + aviso del reseteo v1.0
//   3. @usuario único con verificación en vivo (debounce 350 ms) → reserva atómica + recompensas
// Con la sesión ya guardada y @usuario elegido se salta todo y entra directo (con un "Verificando…" breve).
// El SDK de Firebase se descarga aquí de forma diferida: el arranque del juego no espera por él.
// Toques: tap.js activa los botones en el mismo pointerdown; la capa corta pointerdown (stopPropagation)
// para que el Canvas nunca robe el toque. Sin backdrop-filter (caro en GPU móvil).
import { ic, svgIcon } from './icons.js';
import './beta.css';
import {
  beta, MOCK, PREVIEW, authApi, setMockMode, firebaseConfigured, validateUsername, DENIED_MSG,
  FOUNDER_REWARDS, FOUNDER_REWARD_INFO, IS_OFFICIAL_LAUNCH, canClaimOfficialLaunchRewards,
} from '../firebase/betaShared.js';
import { spriteUrl } from '../assets.js';
import { FORGOT_BTN, bindForgot } from './forgotPassword.js';
import { LOCAL_DEV, enterLocalDev } from '../firebase/localDev.js';
import { sfxTap, sfxDeny, sfxFanfare } from '../audio.js';
import { haptic } from '../fx.js';
import { legalHref } from '../siteConfig.js';

const LOGO = spriteUrl('logo-arkaden-games.webp');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let root = null, api = null, done = null;

function mount() {
  root = document.getElementById('betagate');
  if (!root) { root = document.createElement('div'); root.id = 'betagate'; document.body.appendChild(root); }
  root.className = 'bg-on';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.innerHTML = '<div class="bg-scroll scroll"><div class="bg-card"></div></div>';
  // El Canvas y los atajos del juego nunca reciben toques ni teclas de esta capa
  root.addEventListener('pointerdown', (e) => e.stopPropagation());
  root.addEventListener('keydown', (e) => e.stopPropagation());
  // Teclado en pantalla: la capa se ajusta al visualViewport y el campo activo queda a la vista
  const vv = window.visualViewport;
  const fit = () => {
    if (!root || !vv) return;
    root.style.height = vv.height + 'px';
    root.style.top = vv.offsetTop + 'px';
    const a = document.activeElement;
    if (a && root.contains(a) && /INPUT|TEXTAREA/.test(a.tagName)) a.scrollIntoView({ block: 'center' });
  };
  vv?.addEventListener('resize', fit);
  vv?.addEventListener('scroll', fit);
  root.addEventListener('focusin', () => setTimeout(fit, 300));
  root._unfit = () => { vv?.removeEventListener('resize', fit); vv?.removeEventListener('scroll', fit); };
}
const card = () => root.querySelector('.bg-card');

function brand(kicker) {
  return `<div class="bg-brand"><img src="${LOGO}" alt="ARKADEN GAMES" draggable="false" onerror="this.replaceWith(Object.assign(document.createElement('b'),{className:'bg-logo-fb',textContent:'ARKADEN'}))">
    <span>${kicker}</span></div>`;
}

// ---------- Pantallas ----------
function screenLoading(msg = 'Verificando acceso…') {
  card().className = 'bg-card bg-mini';
  card().innerHTML = `${brand('KROMI · BETA CERRADA')}<div class="bg-spin" aria-hidden="true"></div><p class="bg-load">${msg}</p>`;
}

// Dirección oficial de la Beta Cerrada (Firebase Hosting). Los builds sin claves (p. ej. GitHub Pages)
// redirigen ahí para que todos los testers usen el mismo sitio y la misma sesión.
const BETA_URL = import.meta.env.VITE_BETA_URL || 'https://kromi-beta.web.app';

function screenConfig() {
  card().className = 'bg-card bg-mini';
  let official = null;
  try { official = new URL(BETA_URL); } catch { /* URL mal escrita: se muestra la pantalla normal */ }
  // El juego vive en /jugar (la raíz es la landing pública)
  if (official && official.pathname.replace(/\/+$/, '') === '') official = new URL('/jugar', official);
  if (!import.meta.env.DEV && official && official.origin !== location.origin) {
    card().innerHTML = `${brand('KROMI · BETA CERRADA')}
      <h2>Te llevamos a la Beta</h2>
      <p class="bg-p">La Beta Cerrada se juega en <b>${esc(official.host)}</b>. Entra con el correo y la contraseña de tu credencial.</p>
      <a class="bg-btn" href="${esc(official.href)}">Ir a la Beta</a>`;
    setTimeout(() => location.replace(official.href), 1200);
    return;
  }
  card().innerHTML = `${brand('KROMI · BETA CERRADA')}
    <h2>Configuración pendiente</h2>
    <p class="bg-p">Falta conectar Firebase: copia <code>.env.example</code> como <code>.env.local</code>, pega las 6 claves <code>VITE_FIREBASE_*</code> y reinicia el servidor.</p>
    ${import.meta.env.DEV ? '<button class="bg-btn bg-mock" type="button">Probar en modo simulado (solo localhost)</button>' : ''}`;
  card().querySelector('.bg-mock')?.addEventListener('click', () => { setMockMode(true); location.reload(); });
}

function screenError(msg) {
  card().className = 'bg-card bg-mini';
  card().innerHTML = `${brand('KROMI · BETA CERRADA')}<h2>Sin conexión</h2><p class="bg-p">${esc(msg)}</p>
    <button class="bg-btn" type="button">Reintentar</button>`;
  card().querySelector('.bg-btn').onclick = () => { sfxTap(); boot(); };
}

function screenLogin(err = '', email = '') {
  card().className = 'bg-card bg-two';
  card().innerHTML = `
    <div class="bg-col bg-left">
      ${brand('PRESENTA')}
      <h1 class="bg-title">KROMI<small>BETA CERRADA</small></h1>
      <p class="bg-p">Acceso exclusivo para los <b>20 testers fundadores</b> invitados por ARKADEN Studio.</p>
      <p class="bg-note">¿Sin cuenta? No hay registro público: tu acceso llega por invitación.</p>
      ${MOCK ? `<p class="bg-mockhint">MODO SIMULADO (localhost) · <b>tester@kromi.dev</b> (nuevo) · <b>fundador@kromi.dev</b> (ya registrado) · <b>baja@kromi.dev</b> (no autorizado) · contraseña <b>KROMI-TEST-2026</b>
        ${PREVIEW ? '' : '<button class="bg-link bg-unmock" type="button">Salir del modo simulado</button>'}</p>` : ''}
    </div>
    <form class="bg-col bg-form" novalidate autocomplete="on">
      <h2>Acceso Beta Cerrada</h2>
      <label class="bg-lbl">Correo<input class="bg-in" name="email" type="email" inputmode="email" autocomplete="username" autocapitalize="off" spellcheck="false" maxlength="120" placeholder="tu@correo.com" value="${esc(email)}"></label>
      <label class="bg-lbl">Contraseña<span class="bg-pw"><input class="bg-in" name="password" type="password" autocomplete="current-password" maxlength="128" placeholder="KROMI-XXXX-XXXX"><button class="bg-eye" type="button" aria-label="Mostrar contraseña">${svgIcon('eye')}</button></span></label>
      <div class="bg-err" role="alert" aria-live="assertive">${esc(err)}</div>
      <button class="bg-btn bg-go" type="submit">Entrar a la Beta</button>
      ${FORGOT_BTN}
      <p class="bg-legal"><a href="${legalHref('privacy')}" target="_blank" rel="noopener">Privacidad</a> · <a href="${legalHref('terms')}" target="_blank" rel="noopener">Términos</a></p>
    </form>`;
  const f = card().querySelector('form'), go = f.querySelector('.bg-go'), errEl = f.querySelector('.bg-err');
  const pw = f.password;
  f.querySelector('.bg-eye').onclick = () => { pw.type = pw.type === 'password' ? 'text' : 'password'; };
  card().querySelector('.bg-unmock')?.addEventListener('click', () => { setMockMode(false); location.replace(location.pathname); });
  if (err) { errEl.classList.add('show'); shake(f); }
  f.addEventListener('input', () => errEl.classList.remove('show', 'ok'));
  bindForgot(f.querySelector('.bg-forgot'), f.email, errEl);
  const submit = async (e) => {
    e?.preventDefault();
    if (go.disabled) return;
    sfxTap();
    const email = f.email.value.trim();
    if (!email || !pw.value) { showErr(errEl, 'Escribe tu correo y tu contraseña.'); shake(f); return; }
    go.disabled = true; go.textContent = 'Entrando…';
    document.activeElement?.blur?.();   // cierra el teclado
    const r = await api.loginBeta(email, pw.value);
    if (r.status === 'error' || r.status === 'denied' || r.status === 'signed_out') {
      go.disabled = false; go.textContent = 'Entrar a la Beta';
      sfxDeny(); haptic([20, 40, 20]);
      showErr(errEl, r.message || DENIED_MSG); shake(f);
      if (r.status === 'denied') pw.value = '';
      return;
    }
    route(r);
  };
  f.addEventListener('submit', submit);   // el botón es type=submit (también Enter en el teclado)
}

// Paso 1: agradecimiento y recompensas
function screenWelcome(r) {
  card().className = 'bg-card bg-two bg-welcome';
  card().innerHTML = `
    <div class="bg-col bg-left">
      ${brand('UN MENSAJE DE ARKADEN STUDIO')}
      <h1 class="bg-title sm">¡Gracias, Fundador!</h1>
      <p class="bg-p">Eres uno de los <b>20 testers fundadores</b> de Kromi. Tu ayuda en esta beta cerrada va a dar forma al juego que llegará a todos.</p>
      <div class="bg-warn"><b>Importante · Lanzamiento Oficial v1.0</b>En la versión oficial el progreso <b>iniciará desde cero para todos</b>. Tus recompensas exclusivas quedan vinculadas a tu usuario y podrás <b>canjearlas al iniciar sesión</b>.</div>
      <div class="bg-steps"><i class="on"></i><i></i></div>
    </div>
    <div class="bg-col">
      <h2>Tus recompensas de Fundador</h2>
      <ul class="bg-rewards">${FOUNDER_REWARDS.map((id) => { const R = FOUNDER_REWARD_INFO[id]; return `<li><span class="ic">${ic(R.icon)}</span><span><b>${R.name}</b><small>${R.desc}</small></span><em>EXCLUSIVO</em></li>`; }).join('')}</ul>
      <button class="bg-btn bg-next" type="button">Elegir mi usuario →</button>
      <button class="bg-link bg-out" type="button">No soy ${esc(r.email)} · Cerrar sesión</button>
    </div>`;
  card().querySelector('.bg-next').onclick = () => { sfxTap(); screenUsername(r); };
  card().querySelector('.bg-out').onclick = () => logoutAndRestart();
}

// Paso 2: @usuario único con verificación en vivo
function screenUsername(r, value = '') {
  card().className = 'bg-card bg-two bg-welcome';
  card().innerHTML = `
    <div class="bg-col bg-left">
      ${brand('BIENVENIDA DE FUNDADOR')}
      <h1 class="bg-title sm">Tu @usuario único</h1>
      <p class="bg-p">Será tu nombre de Fundador y el que mostrará tu <b>Insignia Beta 20</b>. Es único y <b>no se puede cambiar</b>.</p>
      <ul class="bg-rules"><li>De 3 a 16 caracteres</li><li>Letras, números y guion bajo (_)</li><li>Sin espacios ni nombres reservados</li></ul>
      <div class="bg-steps"><i class="on"></i><i class="on"></i></div>
    </div>
    <form class="bg-col bg-form" novalidate autocomplete="off">
      <h2>Elige tu usuario</h2>
      <label class="bg-lbl">Usuario<span class="bg-at"><b>@</b><input class="bg-in" name="username" type="text" inputmode="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="16" placeholder="Pintor_Prisma" value="${esc(value)}"></span></label>
      <div class="bg-avail" aria-live="polite"></div>
      <div class="bg-err" role="alert"></div>
      <button class="bg-btn bg-go" type="submit" disabled>Confirmar Usuario y Reclamar</button>
      <button class="bg-link bg-back" type="button">← Volver</button>
    </form>`;
  const f = card().querySelector('form'), inp = f.username, av = f.querySelector('.bg-avail'), go = f.querySelector('.bg-go'), errEl = f.querySelector('.bg-err');
  let seq = 0, timer = 0, okName = '';
  const setAv = (cls, txt) => { av.className = 'bg-avail ' + cls; av.textContent = txt; };
  const check = () => {
    clearTimeout(timer);
    const name = inp.value.trim();
    okName = ''; go.disabled = true; errEl.classList.remove('show');
    if (!name) { setAv('', ''); return; }
    const v = validateUsername(name);
    if (!v.ok) { setAv('bad', '✕ ' + v.error); return; }
    setAv('wait', 'Comprobando disponibilidad…');
    const my = ++seq;
    timer = setTimeout(async () => {
      const res = await api.checkUsernameAvailable(name);
      if (my !== seq) return;              // el tester siguió escribiendo: respuesta vieja
      if (res.available) { okName = name; go.disabled = false; setAv('ok', `✓ @${name} está disponible`); }
      else setAv('bad', '✕ ' + (res.error || 'Ese usuario ya está ocupado'));
    }, 350);
  };
  inp.addEventListener('input', () => {
    // Solo caracteres válidos (los espacios se cambian por _ al escribir)
    const clean = inp.value.replace(/\s/g, '_').replace(/[^a-zA-Z0-9_]/g, '').slice(0, 16);
    if (clean !== inp.value) inp.value = clean;
    check();
  });
  f.querySelector('.bg-back').onclick = () => { sfxTap(); clearTimeout(timer); seq++; screenWelcome(r); };
  const submit = async (e) => {
    e?.preventDefault();
    if (go.disabled || !okName || okName !== inp.value.trim()) return;
    sfxTap();
    go.disabled = true; inp.disabled = true; go.textContent = 'Reservando…';
    document.activeElement?.blur?.();
    const res = await api.claimUsername(okName);
    if (!res.ok) {
      sfxDeny(); haptic([20, 40, 20]);
      inp.disabled = false; go.textContent = 'Confirmar Usuario y Reclamar';
      showErr(errEl, res.error); shake(f);
      check();
      return;
    }
    sfxFanfare(); haptic([15, 30, 15, 30, 40]);
    screenClaimed({ ...r, status: 'ready', username: res.username, founder: res.founder });
  };
  f.addEventListener('submit', submit);   // el botón es type=submit (también Enter en el teclado)
  if (value) check();
}

// Confirmación: usuario reservado y recompensas aseguradas
function screenClaimed(r) {
  card().className = 'bg-card bg-mini bg-claimed';
  card().innerHTML = `${brand('BETA TESTER FUNDADOR')}
    <div class="bg-seal">${svgIcon('medal')}</div>
    <h2>¡Listo, @${esc(r.username)}!</h2>
    <p class="bg-p">Tus 3 recompensas de Fundador quedaron <b>aseguradas</b> en tu cuenta.</p>
    <button class="bg-btn bg-go" type="button">Entrar al Santuario</button>`;
  card().querySelector('.bg-go').onclick = () => { sfxTap(); finish(r); };
}

// ---------- Flujo ----------
function showErr(el, msg) { el.textContent = msg; el.classList.remove('ok'); el.classList.add('show'); }
function shake(n) { n.classList.remove('bg-shake'); void n.offsetWidth; n.classList.add('bg-shake'); }

function route(r) {
  if (r.status === 'ready') return finish(r);
  if (r.status === 'needs_onboarding') return screenWelcome(r);
  if (r.status === 'denied') return screenLogin(r.message || DENIED_MSG);
  if (r.status === 'error' && r.uid) return screenError(r.message);
  return screenLogin(r.message || '');
}

function finish(r) {
  Object.assign(beta, { status: 'ready', uid: r.uid, email: r.email, username: r.username, founder: r.founder || null, offline: !!r.offline, mock: MOCK });
  root.classList.add('bg-out');
  root._unfit?.();
  setTimeout(() => { root.className = 'hidden'; root.innerHTML = ''; }, 380);
  const d = done; done = null;
  d?.();
}

async function boot() {
  screenLoading();
  if (!MOCK && !firebaseConfigured()) { screenConfig(); return; }
  try { api = await authApi(); } catch {
    screenError('No se pudo cargar el acceso a la beta. Revisa tu conexión.');
    return;
  }
  let r;
  try { r = await api.restoreBetaSession(); } catch { r = { status: 'signed_out' }; }
  route(r);
}

async function logoutAndRestart() {
  sfxTap();
  screenLoading('Cerrando sesión…');
  try { await api?.logoutBeta(); } catch { /* nada */ }
  Object.assign(beta, { status: 'signed_out', uid: '', email: '', username: '', founder: null, offline: false });
  screenLogin();
}

export const betaGate = {
  // Resuelve cuando el tester tiene acceso (sesión lista + @usuario elegido)
  start() {
    // Sandbox Local v1.0: sin pantalla de acceso, sin Firebase, directo como @DevArkaden
    if (LOCAL_DEV) { enterLocalDev(beta); return Promise.resolve(); }
    return new Promise((resolve) => {
      done = resolve;
      mount();
      boot();
    });
  },
};

// Cerrar sesión desde Ajustes: limpia la sesión y recarga (la puerta vuelve a aparecer)
export async function betaLogout() {
  try { await (await authApi()).logoutBeta(); } catch { /* sin red: igual se recarga */ }
  location.reload();
}

// Eliminar cuenta desde Ajustes › Cuenta → { ok } | { ok: false, error }
export async function betaDeleteAccount(password) {
  try { return await (await authApi()).deleteAccount(password); } catch { return { ok: false, error: 'Sin conexión a internet. Revisa tu red y vuelve a intentar.' }; }
}

// Cambiar contraseña desde Ajustes › Cuenta → { ok } | { ok: false, error }
export async function betaChangePassword(current, next) {
  try { return await (await authApi()).changePassword(current, next); } catch { return { ok: false, error: 'Sin conexión a internet. Revisa tu red y vuelve a intentar.' }; }
}

// ---------- Santuario: @usuario + insignia de Fundador ----------
// Devuelve el nodo (se agrega al #lobby). El botón de canje queda montado, oculto hasta la v1.0.
export function founderBadge(onFeedback) {
  const n = document.createElement('div');
  n.className = 'beta-lobby';
  n.innerHTML = `
    <div class="bf-card">
      <b class="bf-user"></b>
      <span class="bf-badge">${svgIcon('medal')} Beta Tester Fundador — Recompensas aseguradas</span>
      <button class="bf-claim hidden" type="button">Canjear Recompensas de Beta</button>
    </div>
    <button class="bf-fb" type="button">${svgIcon('chat')} Enviar Opinión / Reportar Bug</button>`;
  n.addEventListener('pointerdown', (e) => e.stopPropagation());
  n.querySelector('.bf-fb').onclick = () => { sfxTap(); onFeedback?.(); };
  n.querySelector('.bf-claim').onclick = () => { sfxTap(); /* v1.0: canje real en el Lanzamiento Oficial */ };
  n.refresh = () => {
    const on = beta.status === 'ready' && !!beta.username;
    n.classList.toggle('hidden', !on);
    n.querySelector('.bf-user').textContent = '@' + beta.username + (beta.offline ? ' · sin conexión' : '') + (beta.mock ? ' · SIMULADO' : '');
    n.querySelector('.bf-claim').classList.toggle('hidden', !(IS_OFFICIAL_LAUNCH && canClaimOfficialLaunchRewards()));
  };
  n.refresh();
  return n;
}
