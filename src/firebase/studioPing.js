// Aviso al estudio (Panel Maestro): tras guardar el progreso, pide al servidor de avisos (push/) que revise si este
// jugador es nuevo o tiene una compra nueva. No envía datos: solo la sesión, y el servidor lee lo que ya está en Firestore.
// Nunca bloquea ni interrumpe el juego; si falla, se intenta en el siguiente guardado.
export const PUSH_SERVER = 'https://kromi-avisos.razieldlc.workers.dev';
const KEY = 'kromi_studio_ping_v1';

export async function pingStudio(user, snapshot) {
  try {
    const orders = snapshot?.compras?.ordenes, sig = user.uid + '|' + (Array.isArray(orders) ? orders.map((o) => o.id).join(',') : '');
    if (localStorage.getItem(KEY) === sig) return;
    const r = await fetch(PUSH_SERVER + '/event', { method: 'POST', headers: { Authorization: 'Bearer ' + await user.getIdToken() } });
    if (r.ok && (await r.json()).known) localStorage.setItem(KEY, sig);   // sin @usuario todavía: se repite después
  } catch { /* sin red o servidor caído */ }
}
