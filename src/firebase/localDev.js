// v1.0 — Sandbox Local de pruebas (SOLO desarrollo en tu propia máquina / red de casa).
// Solo existe en `vite` (servidor de desarrollo). Se activa con VITE_LOCAL_DEV_MODE=true Y además solo si la página se abre desde
// localhost, 127.0.0.1, ::1 o una IP privada de la red local (192.168.x.x, 10.x.x.x, 172.16–31.x.x),
// p. ej. el celular en la misma WiFi. En cualquier dominio público (kromi-beta.web.app, GitHub Pages…)
// queda APAGADO aunque la bandera se haya colado en el build: doble candado.
// Con el sandbox activo:
//   · no se muestra el Login/Whitelist de la Beta Cerrada y se entra como @DevArkaden;
//   · Firebase NO se inicializa (firebaseConfig.js lo bloquea): cero lecturas/escrituras en el proyecto
//     de los testers; el feedback y el progreso van al simulador local (betaMock.js, localStorage);
//   · el Santuario muestra el panel «DEV v1.0» en Ajustes y un chip DEV en partida.
// Pieza ligera: no importa Firebase.
const host = typeof location !== 'undefined' ? location.hostname : '';
export function isLocalHost(h = host) {
  if (h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '[::1]') return true;
  const m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(h);
  if (!m) return false;
  const a = +m[1], b = +m[2];
  return a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31);
}
// Triple candado: import.meta.env.DEV es una constante de compilación (false en `npm run build`), así que en
// producción LOCAL_DEV se reduce a `false` y Rollup elimina por tree-shaking el bypass del login, el simulador
// y el panel DEV. Además exige la bandera VITE_LOCAL_DEV_MODE y abrir la página desde localhost/LAN.
export const LOCAL_DEV = import.meta.env.DEV && import.meta.env.VITE_LOCAL_DEV_MODE === 'true' && isLocalHost();
export const DEV_USERNAME = 'DevArkaden';

// Sesión simulada: lista, con @DevArkaden y marcada como "offline" (progressSync nunca sube nada)
export function enterLocalDev(beta) {
  Object.assign(beta, { status: 'ready', uid: 'local-dev', email: 'dev@localhost', username: DEV_USERNAME, founder: null, offline: true, mock: true });
}
