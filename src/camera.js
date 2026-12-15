import { view } from './canvas.js';
import { damp, clamp } from './utils/math.js';

// focus: punto que la cámara sigue en lugar de Kromi (cinemáticas); zoom/zoomT: acercamiento suave
// room: encuadre de «Sala Completa» estilo Isaac (salas de combate): { x0, y0, x1, y1 } del rectángulo a mostrar.
export const camera = { x: 0, y: 0, trauma: 0, sx: 0, sy: 0, focus: null, zoom: 1, zoomT: 1, room: null, pair: null };
// Área del mundo visible este frame (unidades lógicas): culling y capas que cubren la pantalla
export const vis = { w: 1066, h: 600 };
// Margen de pantalla que tapa el HUD superior (vida y barra de jefe): la sala se encuadra por debajo
const TOP_HUD = 54, SIDE = 18, BOT = 6;
const AIM_LEAD = 0.035;   // adelanto máximo hacia donde apunta Kromi (fracción de la vista)

export function snapCamera(x, y) { camera.x = x; camera.y = y; if (camera.room) { camera.zoom = camera.zoomT = roomFit(); const c = roomCenter(); camera.x = c.x; camera.y = c.y; } }
export function addShake(a) { camera.trauma = Math.min(1, camera.trauma + a); }
// Cinemática: centra la cámara en (x, y) con zoom z; null la devuelve a Kromi (o a la sala)
export function setCameraFocus(x, y, z = 1) {
  camera.focus = x == null ? null : { x, y };
  camera.zoomT = x == null && camera.room ? roomFit() : z;
}
// Sala completa: r = { x0, y0, x1, y1 } o null (mundo abierto: la cámara vuelve a seguir a Kromi)
export function setRoomFrame(r) {
  camera.room = r ? { ...r } : null;
  camera.zoomT = r ? roomFit() : 1;
  if (!r) camera.pair = null;
}
// Duelo de Jefe: mantiene al Jefe y a Kromi en cuadro con un zoom suave (null = sala completa)
export function setBossPair(boss) { camera.pair = boss || null; }

// Zoom que hace caber la sala entera bajo el HUD superior.
// Arena abierta (r.cover): el panorama 21:9 cubre la pantalla de borde a borde (escala «cover», sin franjas);
// en pantallas más cuadradas que 16:9 se aleja lo justo para que el claro caminable (r.walk) quepa SIEMPRE entero.
function roomFit() {
  const r = camera.room;
  if (r.cover) {
    const W = r.walk, cover = Math.max(view.w / (r.x1 - r.x0), view.h / (r.y1 - r.y0));
    const fitWalk = Math.min(view.w / (W.x1 - W.x0 + 2 * SIDE), (view.h - TOP_HUD - BOT) / (W.y1 - W.y0));
    return Math.min(cover, fitWalk);
  }
  return Math.min(1, (view.w - SIDE * 2) / (r.x1 - r.x0), (view.h - TOP_HUD - BOT) / (r.y1 - r.y0));
}
// Centro de pantalla en coordenadas del mundo para que la sala quede centrada bajo el HUD
function roomCenter(z = roomFit()) {
  const r = camera.room;
  if (r.cover) {
    // Centrado en el panorama; si recorta arriba/abajo (pantallas > 21:9), el claro y el HUD mandan
    const hh = view.h / 2 / z, W = r.walk;
    let y = (r.y0 + r.y1) / 2;
    y = Math.min(y, W.y0 - TOP_HUD / z + hh);   // el borde norte del claro queda bajo el HUD
    y = Math.max(y, W.y1 + BOT / z - hh);       // el borde sur del claro, dentro de la pantalla
    if (r.y1 - r.y0 >= hh * 2) y = clamp(y, r.y0 + hh, r.y1 - hh);   // nunca se ve fuera del panorama
    return { x: (r.x0 + r.x1) / 2, y };
  }
  return { x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2 - (TOP_HUD - BOT) / 2 / z };
}

// Mundo abierto: centrada en Kromi (más un leve adelanto al apuntar). Salas: encuadre fijo de la sala completa
// con un desplazamiento sutil (≤ 3,5 %) hacia donde apunta Kromi; en Jefes, zoom adaptativo Jefe + Kromi.
export function updateCamera(tx, ty, dt, aimX = 0, aimY = 0) {
  const f = camera.focus;
  let k = f ? 4.2 : 7;
  if (f) { tx = f.x; ty = f.y; }
  else if (camera.room) {
    const fit = roomFit();
    let z = fit, c = roomCenter(fit);
    const B = camera.pair;
    if (B && B.alive) {
      // Caja que contiene a ambos (con aire); si cabe con más zoom que la sala, se acerca (máx. +22 %)
      const pad = 230, bx0 = Math.min(tx, B.x) - pad, bx1 = Math.max(tx, B.x) + pad, by0 = Math.min(ty, B.y) - pad - 60, by1 = Math.max(ty, B.y) + pad;
      const zz = Math.min(fit * 1.22, (view.w - SIDE * 2) / (bx1 - bx0), (view.h - TOP_HUD - BOT) / (by1 - by0));
      if (zz > fit) {
        z = zz;
        const r = camera.room, hw = view.w / 2 / z, hh = view.h / 2 / z, off = (TOP_HUD - BOT) / 2 / z;
        c = { x: clamp((bx0 + bx1) / 2, r.x0 - 20 + hw, r.x1 + 20 - hw), y: clamp((by0 + by1) / 2 - off, r.y0 - 20 + hh - off * 2, r.y1 + 20 - hh) };
      }
    }
    camera.zoomT = z;
    // Adelanto al apuntar, limitado a la holgura del encuadre: nunca corta el muro ilustrado de la sala
    const r = camera.room, sx = Math.max(0, (view.w / z - (r.x1 - r.x0)) / 2), sy = Math.max(0, ((view.h - TOP_HUD - BOT) / z - (r.y1 - r.y0)) / 2);
    tx = c.x + clamp(aimX * view.w * AIM_LEAD / z, -sx, sx); ty = c.y + clamp(aimY * view.h * AIM_LEAD / z, -sy, sy);
    k = 3.2;
  }
  camera.x = damp(camera.x, tx, k, dt);
  camera.y = damp(camera.y, ty, k, dt);
  camera.zoom = Math.abs(camera.zoomT - camera.zoom) < 0.001 ? camera.zoomT : damp(camera.zoom, camera.zoomT, 4.5, dt);
  vis.w = view.w / camera.zoom; vis.h = view.h / camera.zoom;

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
// Mundo → px CSS de pantalla y al revés (iris, guías DOM, apuntado con mouse)
export const toScreenX = (x) => ((x - camera.x) * camera.zoom + view.w / 2) * view.scale;
export const toScreenY = (y) => ((y - camera.y) * camera.zoom + view.h / 2) * view.scale;
export const toWorldX = (px) => (px / view.scale - view.w / 2) / camera.zoom + camera.x;
export const toWorldY = (py) => (py / view.scale - view.h / 2) / camera.zoom + camera.y;
