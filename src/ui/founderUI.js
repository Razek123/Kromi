// Fundadores (Beta Final) · interfaz estilo ARKADEN (obsidiana + ámbar), panorámica en 2 columnas:
//   · founderLobbyNode(): banner "¡Asegura tu Kromi Fundador!" (sin correo vinculado) + botón Bóveda de Fundadores
//   · openLinkModal(): @usuario + correo real + contraseña → popup festivo "¡Cuenta Vinculada!"
//   · openVault(): tarjeta [FUNDADOR] + las 3 recompensas con su estado
//   · showBetaFinale(): pantalla de agradecimiento al vencer a Lord Monocromo (solo VITE_APP_STAGE 'beta_final')
import { svgIcon } from './icons.js';
import './beta.css';
import './founder.css';
import { save } from '../storage.js';
import { beta, linkError, PASS_MIN } from '../firebase/betaShared.js';
import { isLinked, hasSkin, prismaEarned, linkAccount, syncFounder, retroFounder } from '../founder.js';
import { FOUNDER_CHEST_URL, FOUNDER_BADGE_URL, aspectFrame, spriteUrl } from '../assets.js';
import { sfxTap, sfxDeny, sfxFanfare } from '../audio.js';
import { haptic } from '../fx.js';
import { FORGOT_BTN, bindForgot } from './forgotPassword.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const userName = () => save.founderLink?.username || beta.username || '';
const skinImg = (id, state = 'idle', i = 0, fb = svgIcon('bubble')) => {
  const src = aspectFrame(id, state, i);
  return src ? `<img src="${src}" alt="" draggable="false">` : `<span class="fd-fb">${fb}</span>`;
};

// ---------- Raíz modal compartida ----------
let root = null, onClosed = null;
function host() {
  if (root) return root;
  root = document.createElement('div');
  root.id = 'founder';
  root.className = 'hidden';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  document.body.appendChild(root);
  root.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (root.dataset.soft && (e.target === root || e.target.classList.contains('bg-scroll'))) close(); });
  root.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape' && root.dataset.soft) close(); });
  return root;
}
function show(html, { soft = true, cls = '', onClose = null } = {}) {
  host();
  root.className = cls;
  if (soft) root.dataset.soft = '1'; else delete root.dataset.soft;
  root.innerHTML = html;
  onClosed = onClose;
  for (const b of root.querySelectorAll('[data-close]')) b.onclick = () => { sfxTap(); close(); };
}
function close() {
  if (!root) return;
  root.className = 'hidden';
  root.innerHTML = '';
  document.body.classList.remove('fd-finale');
  const f = onClosed; onClosed = null;
  f?.();
  lobbyRefresh?.();
}
export const founderOpen = () => !!root && !root.classList.contains('hidden');

// ---------- Santuario: banner + botón de la Bóveda ----------
let lobbyRefresh = null;
export function founderLobbyNode() {
  const n = document.createElement('div');
  n.className = 'fd-lobby';
  n.innerHTML = `
    <button class="fd-banner" type="button">
      <img src="${FOUNDER_CHEST_URL}" alt="" draggable="false">
      <span><b>¡Asegura tu Kromi Fundador!</b><em>Vincula tu correo real para guardar tu progreso y recompensas</em></span>
      <i>VINCULAR</i>
    </button>
    <button class="fd-vault" type="button"><img src="${FOUNDER_BADGE_URL}" alt="" draggable="false"><span>Bóveda de Fundadores</span><i class="dot"></i></button>`;
  n.addEventListener('pointerdown', (e) => e.stopPropagation());
  n.querySelector('.fd-banner').onclick = () => { sfxTap(); openLinkModal(); };
  n.querySelector('.fd-vault').onclick = () => { sfxTap(); openVault(); };
  let retryAt = 0;
  n.refresh = () => {
    retroFounder();
    // Bóveda pendiente en la nube: reintenta al volver al Santuario (como mucho cada 60 s)
    if (save.founderCloudPending && Date.now() - retryAt > 60000) { retryAt = Date.now(); syncFounder(); }
    n.querySelector('.fd-banner').classList.toggle('hidden', isLinked());
    n.querySelector('.dot').classList.toggle('hidden', isLinked());
  };
  lobbyRefresh = n.refresh;
  n.refresh();
  return n;
}

// ---------- Vinculación de correo ----------
export function openLinkModal(o = {}) {
  const locked = !!beta.username && !beta.mock;   // la Beta Cerrada ya fijó tu @usuario
  const uname = save.founderLink?.username || beta.username || '';
  show(`
    <div class="bg-scroll scroll"><div class="bg-card bg-two fd-card">
      <div class="bg-col bg-left fd-hero">
        <div class="fd-kicker">REGALO DE BETA · FUNDADOR</div>
        <h2 class="fd-h">¡Asegura tu Kromi Fundador!</h2>
        <div class="fd-skin">${skinImg('skin_proto', 'idle', 0, svgIcon('pencil'))}</div>
        <p class="bg-p">Vincula tu <b>correo real</b> para guardar tu progreso y desbloquear para siempre a <b>Kromi Prototipo</b>. Lo reclamas en el lanzamiento oficial sin perder nada.</p>
      </div>
      <form class="bg-col fd-form" novalidate>
        <label class="bg-lbl">Tu @usuario<span class="bg-at"><b>@</b><input class="bg-in" name="username" autocomplete="username" maxlength="16" value="${esc(uname)}" ${locked ? 'readonly' : ''} placeholder="minusculas_y_numeros"></span></label>
        <label class="bg-lbl">Correo electrónico real<input class="bg-in" name="email" type="email" inputmode="email" autocomplete="email" maxlength="120" value="${esc(save.founderLink?.email || beta.email || '')}" placeholder="tu@correo.com"></label>
        <label class="bg-lbl">Contraseña (mín. ${PASS_MIN})<input class="bg-in" name="password" type="password" autocomplete="new-password" maxlength="64" placeholder="••••••"></label>
        <p class="bg-note fd-mini">¿Ya vinculaste en otro dispositivo? Usa el mismo correo y contraseña para iniciar sesión.</p>
        <div class="bg-err" role="alert"></div>
        <div class="fd-acts"><button class="bg-btn ghost" type="button" data-close>Ahora no</button><button class="bg-btn fd-go" type="submit">VINCULAR CORREO</button></div>
        ${FORGOT_BTN}
      </form>
    </div></div>`, { onClose: o.onClose });
  const f = root.querySelector('form'), err = root.querySelector('.bg-err'), go = root.querySelector('.fd-go');
  if (!locked) f.username.addEventListener('input', () => { f.username.value = f.username.value.toLowerCase().replace(/\s/g, ''); });
  for (const i of f.querySelectorAll('input')) i.addEventListener('input', () => err.classList.remove('show', 'ok'));
  bindForgot(f.querySelector('.bg-forgot'), f.email, err);
  root.addEventListener('focusin', (e) => setTimeout(() => { if (e.target.tagName === 'INPUT') e.target.scrollIntoView({ block: 'center' }); }, 300));
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = { username: f.username.value.trim(), email: f.email.value.trim(), password: f.password.value };
    const bad = linkError(form);
    const fail = (m) => { err.textContent = m; err.classList.remove('ok'); err.classList.add('show'); sfxDeny(); haptic(30); };
    if (bad) return fail(bad);
    go.disabled = true; go.textContent = 'VINCULANDO…';
    const r = await linkAccount(form);
    go.disabled = false; go.textContent = 'VINCULAR CORREO';
    if (!r.ok) return fail(r.error);
    linkedPopup(r, o.onClose);
  });
  setTimeout(() => (locked ? f.email : f.username).focus({ preventScroll: true }), 250);
}

function linkedPopup(r, after) {
  sfxFanfare(true); haptic([40, 30, 80]);
  show(`
    <div class="bg-scroll scroll"><div class="bg-card bg-mini fd-card fd-party">
      ${confetti(18)}
      <div class="fd-skin big">${skinImg('skin_proto', 'rainbow', 0, svgIcon('pencil'))}</div>
      <h2 class="fd-h">¡Cuenta Vinculada!</h2>
      <p class="bg-p">Tu correo <b>${esc(r.email)}</b> ya está asociado permanentemente a <b>@${esc(r.username)}</b>. Se desbloqueó <b>Kromi Prototipo ${svgIcon('pencil')}</b>.</p>
      ${r.pendingVerify ? '<p class="bg-p fd-note">Te enviamos un enlace para confirmar el correo nuevo. Ábrelo desde tu bandeja de entrada.</p>' : ''}
      <div class="fd-acts"><button class="bg-btn" type="button" data-close>¡GENIAL!</button></div>
    </div></div>`, { onClose: after });
}

// ---------- Bóveda de Fundadores ----------
const STATE = { on: '¡Desbloqueado!', got: '¡Conseguido!', wait: 'Por reclamar', v1: 'Listo para reclamar en v1.0', lock: 'Vincula tu correo' };
function vaultRows() {
  const linked = isLinked(), proto = linked && hasSkin('skin_proto'), prisma = prismaEarned() && hasSkin('skin_prisma01');
  const row = (img, title, sub, st, ok) => `<li class="fd-row ${ok ? 'ok' : ''}"><span class="fd-ri">${img}</span><span class="fd-rt"><b>${title}</b><em>${sub}</em></span><span class="fd-st">${st}</span></li>`;
  return [
    row(skinImg('skin_proto', 'idle', 0, svgIcon('pencil')), 'Kromi Prototipo', 'Recompensa 1 · Vinculación de correo', proto ? STATE.on : STATE.lock, proto),
    row(skinImg('skin_prisma01', 'idle', 0, svgIcon('crown')), 'Kromi Prisma 01', 'Recompensa 2 · Vence a Lord Monocromo (3-3)', prisma ? STATE.got : STATE.wait, prisma),
    row(`<img src="${spriteUrl('season/gem_pack_2.webp')}" alt="" draggable="false">`, '+100 Gemas Prisma', 'Bono Fundador v1.0', linked ? STATE.v1 : STATE.lock, false),
  ].join('');
}
export function openVault() {
  retroFounder();
  const u = userName();
  const paint = () => {
    const linked = isLinked();
    show(`
      <div class="bg-scroll scroll"><div class="bg-card bg-two fd-card fd-vaultc">
        <div class="bg-col bg-left fd-hero">
          <div class="fd-kicker">BÓVEDA DE FUNDADORES</div>
          <div class="fd-player">
            <img class="fd-badge" src="${FOUNDER_BADGE_URL}" alt="" draggable="false">
            <span><b>@${esc(u || 'Fundador')}</b><i class="fd-tag">FUNDADOR</i><em>${linked ? esc(save.founderLink.email) : 'Correo sin vincular'}</em></span>
          </div>
          <img class="fd-chest" src="${FOUNDER_CHEST_URL}" alt="" draggable="false">
          <p class="bg-p">Tus recompensas de la Beta quedan guardadas en tu cuenta y se reclaman en el <b>lanzamiento oficial</b>.</p>
        </div>
        <div class="bg-col">
          <ul class="fd-list">${vaultRows()}</ul>
          <div class="fd-acts">${linked ? '' : '<button class="bg-btn fd-link" type="button">VINCULAR CORREO</button>'}<button class="bg-btn ghost" type="button" data-close>Cerrar</button></div>
        </div>
      </div></div>`);
    root.querySelector('.fd-link')?.addEventListener('click', () => { sfxTap(); openLinkModal(); });
  };
  paint();
  // Sincroniza en segundo plano (otro dispositivo, hito pendiente) y repinta si sigue abierta
  if (isLinked()) syncFounder().then(() => { if (founderOpen() && root.querySelector('.fd-vaultc')) paint(); });
}

// ---------- Cierre de la Beta (Lord Monocromo · solo 'beta_final') ----------
function confetti(n) {
  const C = ['#FF4D6D', '#29C5F6', '#FFD23F', '#9B5DE5', '#2ECC8F', '#FF9F43', '#FFFFFF'];
  let h = '<div class="fd-confetti" aria-hidden="true">';
  for (let i = 0; i < n; i++) {
    const s = 6 + Math.random() * 12;
    h += `<i style="left:${(Math.random() * 100).toFixed(1)}%;--s:${s.toFixed(1)};--d:${(3 + Math.random() * 4).toFixed(2)}s;--w:${(-Math.random() * 6).toFixed(2)}s;--r:${(Math.random() * 360) | 0}deg;background:${C[i % C.length]}"></i>`;
  }
  return h + '</div>';
}
// o: { username, newSkin, synced: Promise<boolean>, onFeedback, onContinue }
export function showBetaFinale(o = {}) {
  sfxFanfare(true); haptic([60, 40, 60, 40, 160]);
  const u = o.username || userName();
  show(`
    ${confetti(46)}
    <div class="bg-scroll scroll"><div class="bg-card bg-two fd-card fd-finale">
      <div class="bg-col fd-hero fd-crown">
        <div class="fd-glow"></div>
        <div class="fd-skin huge">${skinImg('skin_prisma01', 'rainbow', 0, svgIcon('crown'))}</div>
        <div class="fd-kicker">BETA OFICIAL · COMPLETADA</div>
      </div>
      <div class="bg-col">
        <h2 class="fd-h big">¡Completaste la Beta Oficial de KROMI!</h2>
        <p class="bg-p">Gracias por ayudarnos a pulir cada sala, cada combo y cada jefe. ${u ? `Tu cuenta <b>@${esc(u)}</b>` : 'Tu cuenta'} ya tiene aseguradas tus recompensas exclusivas de <b>Fundador</b> para el lanzamiento final.</p>
        <div class="fd-unlock ${o.newSkin ? '' : 'hidden'}">¡Desbloqueaste Kromi Prisma 01 de Fundador! ${svgIcon('crown')}</div>
        <p class="bg-p fd-note fd-sync">${isLinked() ? 'Guardando tu logro en la Bóveda…' : 'Vincula tu correo en la Bóveda de Fundadores para asegurarlo en tu cuenta.'}</p>
        <div class="fd-acts col">
          <button class="bg-btn ghost fd-feedback" type="button">${svgIcon('chat')} Enviar Comentarios (Beta Feedback)</button>
          <button class="bg-btn fd-cont" type="button">Seguir jugando (Abismo / Maestría)</button>
        </div>
      </div>
    </div></div>`, { soft: false, cls: 'finale' });
  document.body.classList.add('fd-finale');   // el formulario de comentarios se abre por encima
  root.querySelector(".fd-feedback").onclick = () => { sfxTap(); o.onFeedback?.(); };
  root.querySelector('.fd-cont').onclick = () => { sfxTap(); close(); o.onContinue?.(); };
  o.synced?.then((ok) => {
    const s = root?.querySelector('.fd-sync');
    if (s && isLinked()) s.textContent = ok ? '✓ Logro guardado en tu Bóveda de Fundadores.' : 'Sin conexión: tu logro se guardará la próxima vez que abras la Bóveda.';
  });
}
