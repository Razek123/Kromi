// Presentación Misteriosa de Enemigos Nuevos (Pulido Isaac): la primera vez que aparece una criatura en toda
// la partida guardada → micro-pausa de 0,8 s con zoom leve sobre ella, una placa con su NOMBRE y su silueta
// (sin debilidades ni tácticas: se aprende combatiendo) y un estallido de humo de pintura al reanudar.
// Los Jefes no pasan por aquí: tienen su propia intro cinematográfica (bossIntro.js).
import { svgIcon } from './ui/icons.js';
import { save, markDirty } from './storage.js';
import { camera, clampCamera } from './camera.js';
import { burst, hitStop } from './fx.js';
import { spriteThumb } from './assets.js';
import { RAINBOW } from './config.js';
import { sfxRoar } from './audio.js';

const PAUSE = 0.8, PLATE = 1.7;
let st = null, el = null, hideT = 0;

export const foeSeen = (type) => save.seenFoes?.includes(type);
// e: enemigo recién aparecido · name: nombre del Bestiario. Devuelve true si se presentó.
export function introFoe(e, name) {
  if (!e || st || foeSeen(e.type) || e.pstMax) return false;
  save.seenFoes.push(e.type); markDirty();
  st = { e, t: 0, z0: camera.zoom, x0: camera.x, y0: camera.y };
  hitStop(PAUSE);
  showPlate(name, spriteThumb(e.type));
  sfxRoar();
  return true;
}

// main.js lo llama cada cuadro con el tiempo real (sigue corriendo durante el hit-stop)
export function tickFoeIntro(raw) {
  if (hideT > 0 && (hideT -= raw) <= 0) el?.classList.remove('show');
  if (!st) return;
  st.t += raw;
  const u = Math.min(1, st.t / PAUSE), k = Math.sin(u * Math.PI);   // entra y sale en 0,8 s
  camera.zoom = st.z0 * (1 + 0.12 * k);
  camera.x = st.x0 + (st.e.x - st.x0) * 0.35 * k;
  camera.y = st.y0 + (st.e.y - st.y0) * 0.35 * k;
  clampCamera();   // jamás fuera del escenario 21:9
  if (u >= 1) {
    const { e } = st;
    st = null;
    for (const c of RAINBOW) burst(e.x, e.y - e.r, c, 3, 260, { size: 6, life: 0.6, up: 60 });
    burst(e.x, e.y - e.r * 0.6, '#ffffff', 1, 0, { kind: 2, size: e.r * 4, life: 0.35 });
  }
}
export const foeIntroOn = () => !!st;

function showPlate(name, img) {
  if (!el) {
    el = document.createElement('div');
    el.id = 'foeplate';
    el.innerHTML = '<span class="pic"></span><div><small>¡NUEVA CRIATURA!</small><b></b></div>';
    document.body.appendChild(el);
  }
  el.querySelector('.pic').innerHTML = img ? `<img src="${img}" alt="">` : svgIcon('question');
  el.querySelector('b').textContent = `¡${String(name).toUpperCase()}!`;
  el.classList.remove('show'); void el.offsetWidth;
  el.classList.add('show');
  hideT = PLATE;
}
