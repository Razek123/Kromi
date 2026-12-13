import { view } from './canvas.js';
import { damp } from './utils/math.js';

// focus: punto que la cámara sigue en lugar de Kromi (cinemáticas); zoom/zoomT: acercamiento suave
export const camera = { x: 0, y: 0, trauma: 0, sx: 0, sy: 0, focus: null, zoom: 1, zoomT: 1 };

export function snapCamera(x, y) { camera.x = x; camera.y = y; }
export function addShake(a) { camera.trauma = Math.min(1, camera.trauma + a); }
// Cinemática: centra la cámara en (x, y) con zoom z; null la devuelve a Kromi
export function setCameraFocus(x, y, z = 1) {
  camera.focus = x == null ? null : { x, y };
  camera.zoomT = z;
}

// Cámara siempre centrada en Kromi (más un leve adelanto al apuntar): no se frena en los bordes del
// mapa; lo que queda fuera de los muros es decorado (world.js → drawOutside).
export function updateCamera(tx, ty, dt) {
  const f = camera.focus, k = f ? 4.2 : 7;
  if (f) { tx = f.x; ty = f.y; }
  camera.x = damp(camera.x, tx, k, dt);
  camera.y = damp(camera.y, ty, k, dt);
  camera.zoom = Math.abs(camera.zoomT - camera.zoom) < 0.001 ? camera.zoomT : damp(camera.zoom, camera.zoomT, 4.5, dt);

  camera.trauma = Math.max(0, camera.trauma - dt * 1.6);
  const s = camera.trauma * camera.trauma * 14; // micro-sacudida (trauma²)
  camera.sx = (Math.random() * 2 - 1) * s;
  camera.sy = (Math.random() * 2 - 1) * s;
}

export function applyCamera(ctx) {
  const z = camera.zoom;
  if (z === 1) { ctx.translate(view.w / 2 - camera.x + camera.sx, view.h / 2 - camera.y + camera.sy); return; }
  ctx.translate(view.w / 2 + camera.sx, view.h / 2 + camera.sy);
  ctx.scale(z, z);
  ctx.translate(-camera.x, -camera.y);
}
