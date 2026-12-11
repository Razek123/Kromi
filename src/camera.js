import { view } from './canvas.js';
import { damp } from './utils/math.js';

export const camera = { x: 0, y: 0, trauma: 0, sx: 0, sy: 0 };

export function snapCamera(x, y) { camera.x = x; camera.y = y; }
export function addShake(a) { camera.trauma = Math.min(1, camera.trauma + a); }

// Cámara siempre centrada en Kromi (más un leve adelanto al apuntar): no se frena en los bordes del
// mapa; lo que queda fuera de los muros es decorado (world.js → drawOutside).
export function updateCamera(tx, ty, dt) {
  camera.x = damp(camera.x, tx, 7, dt);
  camera.y = damp(camera.y, ty, 7, dt);

  camera.trauma = Math.max(0, camera.trauma - dt * 1.6);
  const s = camera.trauma * camera.trauma * 14; // micro-sacudida (trauma²)
  camera.sx = (Math.random() * 2 - 1) * s;
  camera.sy = (Math.random() * 2 - 1) * s;
}

export function applyCamera(ctx) {
  ctx.translate(view.w / 2 - camera.x + camera.sx, view.h / 2 - camera.y + camera.sy);
}
