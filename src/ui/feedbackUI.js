// "Enviar Opinión / Reportar Bug" (Beta Cerrada): modal panorámico en 2 columnas, estilo ARKADEN.
// Izquierda: categoría, contexto y estrellas 1–5 · Derecha: mensaje libre + enviar. Se abre desde el
// Santuario y desde la Pausa (con el contexto de la partida preseleccionado). uid/correo/@usuario/versión/
// plataforma los agrega el servicio desde la sesión; el SDK de Firebase solo se pide al enviar.
import { svgIcon } from './icons.js';
import './beta.css';
import { feedbackApi, feedbackError, FEEDBACK_CATEGORIES, FEEDBACK_CONTEXTS, MSG_MAX, beta } from '../firebase/betaShared.js';
import { sfxTap, sfxDeny, sfxFanfare } from '../audio.js';
import { haptic } from '../fx.js';

let root = null, onClose = null;
const st = { categoria: 'opinion', contexto: 'Otro', rating: 0 };

function build() {
  root = document.createElement('div');
  root.id = 'feedback';
  root.className = 'hidden';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.innerHTML = `
    <div class="bg-scroll scroll"><div class="bg-card bg-two fb-card">
      <form class="fb-form" novalidate>
        <div class="bg-col">
          <div class="fb-head"><h2>Enviar Opinión / Reportar Bug</h2></div>
          <div class="bg-lbl">Categoría<div class="fb-cats">${FEEDBACK_CATEGORIES.map((c) => `<button type="button" data-c="${c.id}">${svgIcon(c.icon)} ${c.label}</button>`).join('')}</div></div>
          <label class="bg-lbl">¿Dónde pasó?<select class="bg-in fb-ctx" name="contexto">${FEEDBACK_CONTEXTS.map((c) => `<option>${c}</option>`).join('')}</select></label>
          <div class="bg-lbl">Calificación<div class="fb-stars" role="radiogroup" aria-label="Calificación de 1 a 5">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-r="${n}" aria-label="${n} estrellas">★</button>`).join('')}<em class="fb-rtxt">Toca las estrellas</em></div></div>
        </div>
        <div class="bg-col">
          <label class="bg-lbl fb-msgl">Mensaje<textarea class="bg-in fb-msg" name="mensaje" rows="4" maxlength="${MSG_MAX}" placeholder="Cuéntanos qué pasó o qué mejorarías…"></textarea></label>
          <div class="fb-meta"><span class="fb-who"></span><span class="fb-count">0/${MSG_MAX}</span></div>
          <div class="bg-err" role="alert"></div>
          <div class="fb-acts"><button class="bg-btn ghost fb-cancel" type="button">Cancelar</button><button class="bg-btn fb-send" type="submit">Enviar</button></div>
        </div>
      </form>
      <div class="fb-done hidden"><div class="bg-seal">${svgIcon('envelope')}</div><h2>¡Gracias por tu opinión!</h2><p class="bg-p">Tu mensaje llegó a ARKADEN Studio. Así hacemos mejor a Kromi.</p><button class="bg-btn fb-ok" type="button">Volver</button></div>
    </div></div>`;
  document.body.appendChild(root);
  root.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (e.target === root || e.target.classList.contains('bg-scroll')) close(); });
  root.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') close(); });
  const f = root.querySelector('form');
  for (const b of root.querySelectorAll('.fb-cats button')) b.onclick = () => { sfxTap(); st.categoria = b.dataset.c; paint(); };
  for (const b of root.querySelectorAll('.fb-stars button')) b.onclick = () => { sfxTap(); haptic(8); st.rating = +b.dataset.r; paint(); };
  f.contexto.addEventListener('change', () => { st.contexto = f.contexto.value; });
  f.mensaje.addEventListener('input', () => { root.querySelector('.fb-count').textContent = `${f.mensaje.value.length}/${MSG_MAX}`; root.querySelector('.bg-err').classList.remove('show'); });
  root.querySelector('.fb-cancel').onclick = () => { sfxTap(); close(); };
  root.querySelector('.fb-ok').onclick = () => { sfxTap(); close(); };
  f.addEventListener('submit', send);
  // Teclado en pantalla: el campo activo queda a la vista dentro del scroll
  root.addEventListener('focusin', (e) => setTimeout(() => { if (/TEXTAREA|SELECT/.test(e.target.tagName)) e.target.scrollIntoView({ block: 'center' }); }, 300));
}

const RTXT = ['Toca las estrellas', 'Muy mal', 'Mejorable', 'Bien', 'Muy bien', '¡Excelente!'];
function paint() {
  for (const b of root.querySelectorAll('.fb-cats button')) b.classList.toggle('on', b.dataset.c === st.categoria);
  for (const b of root.querySelectorAll('.fb-stars button')) b.classList.toggle('on', +b.dataset.r <= st.rating);
  root.querySelector('.fb-rtxt').textContent = RTXT[st.rating];
}

async function send(e) {
  e?.preventDefault();
  const f = root.querySelector('form'), go = root.querySelector('.fb-send'), errEl = root.querySelector('.bg-err');
  if (go.disabled) return;
  const data = { categoria: st.categoria, contexto: f.contexto.value, rating: st.rating, mensaje: f.mensaje.value };
  const bad = feedbackError(data);
  if (bad) { sfxDeny(); errEl.textContent = bad; errEl.classList.add('show'); return; }
  go.disabled = true; go.textContent = 'Enviando…';
  document.activeElement?.blur?.();
  let r;
  try { r = await (await feedbackApi()).submitBetaFeedback(data); } catch { r = { ok: false, error: 'Sin conexión: tu mensaje no se envió.' }; }
  go.disabled = false; go.textContent = 'Enviar';
  if (!r.ok) { sfxDeny(); errEl.textContent = r.error; errEl.classList.add('show'); return; }
  sfxFanfare(); haptic([15, 30, 15]);
  f.classList.add('hidden');
  root.querySelector('.fb-done').classList.remove('hidden');
}

// o.contexto: contexto preseleccionado (desde la Pausa) · o.onClose
export function openFeedback(o = {}) {
  if (!root) build();
  onClose = o.onClose || null;
  const f = root.querySelector('form');
  f.reset();
  Object.assign(st, { categoria: 'opinion', contexto: FEEDBACK_CONTEXTS.includes(o.contexto) ? o.contexto : 'Otro', rating: 0 });
  f.contexto.value = st.contexto;
  f.classList.remove('hidden');
  root.querySelector('.fb-done').classList.add('hidden');
  root.querySelector('.bg-err').classList.remove('show');
  root.querySelector('.fb-count').textContent = `0/${MSG_MAX}`;
  root.querySelector('.fb-who').textContent = beta.username ? `Se envía como @${beta.username}` : '';
  paint();
  root.classList.remove('hidden');
  document.body.classList.add('modal');
}
export const feedbackOpen = () => !!root && !root.classList.contains('hidden');
export function close() {
  if (!root || root.classList.contains('hidden')) return;
  root.classList.add('hidden');
  document.activeElement?.blur?.();
  if (!document.querySelector('.lb-modal:not(.hidden), #shop:not(.hidden)')) document.body.classList.remove('modal');
  const cb = onClose; onClose = null;
  cb?.();
}
