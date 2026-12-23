// «¿Olvidaste tu contraseña?» (pantalla de acceso y modal de Vincular correo): pide el correo de
// restablecimiento a Firebase (o al simulador local) con el correo escrito en el formulario.
import { authApi } from '../firebase/betaShared.js';
import { sfxTap, sfxDeny } from '../audio.js';

export const FORGOT_BTN = '<button class="bg-link bg-forgot" type="button">¿Olvidaste tu contraseña?</button>';

// btn: el botón · emailInput: campo de correo · msgEl: caja .bg-err (se pinta en verde con .ok si salió bien)
export function bindForgot(btn, emailInput, msgEl) {
  if (!btn) return;
  btn.addEventListener('click', async () => {
    if (btn.disabled) return;
    sfxTap();
    btn.disabled = true; const label = btn.textContent; btn.textContent = 'Enviando…';
    let r;
    try { r = await (await authApi()).resetPassword(emailInput.value); } catch { r = { ok: false, error: 'Sin conexión a internet. Revisa tu red y vuelve a intentar.' }; }
    btn.disabled = false; btn.textContent = label;
    msgEl.textContent = r.ok ? r.message : r.error;
    msgEl.classList.toggle('ok', !!r.ok); msgEl.classList.add('show');
    if (!r.ok) { sfxDeny(); emailInput.focus({ preventScroll: true }); }
  });
}
