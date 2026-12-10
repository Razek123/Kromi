import { area } from './world.js';
import { view } from './canvas.js';
import { damp, clamp } from './utils/math.js';

export const camera = { x: 0, y: 0, trauma: 0, sx: 0, sy: 0 };

export function snapCamera(x, y) { camera.x = x; camera.y = y; }
export function addShake(a) { camera.trauma = Math.min(1, camera.trauma + a); }

// topPad: margen extra arriba (combate de jefe: lo que quede bajo la barra del HUD es solo seto)
export function updateCamera(tx, ty, dt, topPad = 0) {
  camera.x = damp(camera.x, tx, 6, dt);
  camera.y = damp(camera.y, ty, 6, dt);
  const hw = view.w / 2, hh = view.h / 2;
  camera.x = area.w > view.w ? clamp(camera.x, hw, area.w - hw) : area.w / 2;
  camera.y = area.h > view.h ? clamp(camera.y, hh - topPad, area.h - hh) : area.h / 2;

  camera.trauma = Math.max(0, camera.trauma - dt * 1.6);
  const s = camera.trauma * camera.trauma * 14; // micro-sacudida (trauma²)
  camera.sx = (Math.random() * 2 - 1) * s;
  camera.sy = (Math.random() * 2 - 1) * s;
}

export function applyCamera(ctx) {
  ctx.translate(view.w / 2 - camera.x + camera.sx, view.h / 2 - camera.y + camera.sy);
}
