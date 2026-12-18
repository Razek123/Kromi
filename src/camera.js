import { view } from './canvas.js';
import { damp, clamp } from './utils/math.js';

// focus: punto que la cámara sigue en lugar de Kromi (cinemáticas); zoom/zoomT: acercamiento suave
// room: encuadre de «Sala Completa» estilo Isaac (salas de combate): { x0, y0, x1, y1 } del rectángulo a mostrar.
export const camera = { x: 0, y: 0, trauma: 0, sx: 0, sy: 0, focus: null, zoom: 1, zoomT: 1, room: null, pair: null, boost: 0, punch: 0, lx: 0, ly: 0 };

// ---------- Encuadre dinámico en combate (arenas abiertas) ----------
// Look-ahead: el foco se corre un 12 % del vector Kromi → amenaza (Jefe en duelo, si no el enemigo vivo más
// cercano a ≤ 420 u), con tope de 50 px de pantalla. Micro-zoom sobre el zoom táctico: +6 % cerca de un
// Mini-Jefe/Jefe y +5 % un instante en Reacciones de Alquimia y Parry (total máx. +8 %), interpolado lento.
export const CAM_DYN = { lead: 0.12, leadMax: 50, near: 420, bossBoost: 0.06, punchBoost: 0.05, maxBoost: 0.08, punchT: 0.7, leadK: 2.4, zoomK: 1.6 };
let threatFn = null;   // main.js: (x, y) → { x, y, boss } | null
export function setCameraThreat(fn) { threatFn = fn; }
export function cameraPunch(t = CAM_DYN.punchT) { camera.punch = Math.max(camera.punch, t); }
// Área del mundo visible este frame (unidades lógicas): culling y capas que cubren la pantalla
export const vis = { w: 1066, h: 600 };
// Margen de pantalla que tapa el HUD superior (vida y barra de jefe): la sala se encuadra por debajo
const TOP_HUD = 54, SIDE = 18, BOT = 6;
const AIM_LEAD = 0.035;   // adelanto máximo hacia donde apunta Kromi (fracción de la vista)

export function snapCamera(x, y) { camera.x = x; camera.y = y; camera.lx = camera.ly = 0; camera.boost = 0; camera.punch = 0; if (camera.room) { camera.zoom = camera.zoomT = roomFit(); const c = roomCenter(camera.zoom, x, y); camera.x = c.x; camera.y = c.y; } }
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
// Arena abierta (r.cover): el panorama 21:9 (r = su rectángulo BG en el mundo) cubre la pantalla física de
// borde a borde con escala «cover» real + 4 % de overscan. Sin reserva para el HUD: el HUD flota encima.
const OVERSCAN = 1.04;
export const coverZoom = (r = camera.room) => Math.max(view.w / (r.x1 - r.x0), view.h / (r.y1 - r.y0)) * OVERSCAN;
// Zoom táctico de las arenas abiertas: acerca el cover para que Kromi, enemigos y proyectiles se lean bien.
// 1,35 en pantallas muy bajas (≤ 330 px CSS de alto) · 1,38 en celulares (360–500 px) · 1,42 en grandes (≥ 700 px).
export const TACTICAL_ZOOM = { min: 1.35, mid: 1.38, max: 1.42 };
export function tacticalZoom() {
  const h = view.cssH || 390, Z = TACTICAL_ZOOM;
  if (h <= 330) return Z.min;
  if (h < 360) return Z.min + (Z.mid - Z.min) * (h - 330) / 30;
  if (h <= 500) return Z.mid;
  if (h < 700) return Z.mid + (Z.max - Z.mid) * (h - 500) / 200;
  return Z.max;
}
export const arenaZoom = (r = camera.room) => coverZoom(r) * tacticalZoom();
const LOOK_AHEAD = 24;   // px de mundo hacia donde apunta Kromi
const FOLLOW_K = 7.5;    // seguimiento suave: 1 − e^(−7,5·dt)
// Centro clampeado: el rectángulo visible [x ± halfW] × [y ± halfH] nunca sale de [x0, x1] × [y0, y1]
function clampIn(r, x, y, z) {
  const hw = view.w / 2 / z, hh = view.h / 2 / z;
  return { x: clamp(x, r.x0 + hw, r.x1 - hw), y: clamp(y, r.y0 + hh, r.y1 - hh) };
}
function roomFit() {
  const r = camera.room;
  if (r.cover) return arenaZoom(r);
  return Math.min(1, (view.w - SIDE * 2) / (r.x1 - r.x0), (view.h - TOP_HUD - BOT) / (r.y1 - r.y0));
}
// Centro de pantalla en coordenadas del mundo. Cover: el centro del panorama; si el claro no cabe entero en
// un eje (pantallas 4:3), en ese eje sigue a Kromi (tx, ty) — siempre dentro del panorama.
function roomCenter(z = roomFit(), tx = null, ty = null) {
  const r = camera.room;
  if (r.cover) return clampIn(r, tx ?? (r.x0 + r.x1) / 2, ty ?? (r.y0 + r.y1) / 2, z);   // sigue a Kromi
  return { x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2 - (TOP_HUD - BOT) / 2 / z };
}

// Mundo abierto: centrada en Kromi (más un leve adelanto al apuntar). Salas: encuadre fijo de la sala completa
// con un desplazamiento sutil (≤ 3,5 %) hacia donde apunta Kromi; en Jefes, zoom adaptativo Jefe + Kromi.
export function updateCamera(tx, ty, dt, aimX = 0, aimY = 0) {
  const f = camera.focus;
  let k = f ? 4.2 : 7;
  const cov = camera.room?.cover ? camera.room : null;
  if (f) { tx = f.x; ty = f.y; if (cov) camera.zoomT = Math.max(camera.zoomT, arenaZoom(cov)); }
  else if (cov) {
    // Arena abierta: zoom táctico sobre el cover y seguimiento suave a Kromi con un leve adelanto hacia
    // donde apunta; en duelos el centro se corre un poco hacia el Jefe. Siempre dentro del panorama.
    const z = arenaZoom(cov);
    const D = CAM_DYN, B = camera.pair;
    const T = B && B.alive ? { x: B.x, y: B.y, boss: true } : threatFn?.(tx, ty, D.near) || null;
    // Look-ahead suave hacia la amenaza (12 %, tope 50 px de pantalla) — sin la amenaza vuelve a Kromi
    let lx = 0, ly = 0;
    if (T) {
      lx = (T.x - tx) * D.lead; ly = (T.y - ty) * D.lead;
      const L = Math.hypot(lx, ly), cap = D.leadMax / (camera.zoom || z);
      if (L > cap) { lx *= cap / L; ly *= cap / L; }
    }
    const fl = 1 - Math.exp(-D.leadK * dt);
    camera.lx += (lx - camera.lx) * fl; camera.ly += (ly - camera.ly) * fl;
    // Micro-zoom: +6 % con Jefe/Mini-Jefe cerca, +5 % un instante en Reacción/Parry (máx. +8 %)
    camera.punch = Math.max(0, camera.punch - dt);
    const nearBoss = T?.boss && Math.hypot(T.x - tx, T.y - ty) < D.near * 1.6;
    const bT = Math.min(D.maxBoost, (nearBoss ? D.bossBoost : 0) + (camera.punch > 0 ? D.punchBoost : 0));
    camera.boost += (bT - camera.boost) * (1 - Math.exp(-D.zoomK * dt));
    const zz = z * (1 + camera.boost);
    const c = clampIn(cov, tx + aimX * LOOK_AHEAD + camera.lx, ty + aimY * LOOK_AHEAD + camera.ly, zz);
    camera.zoomT = zz; tx = c.x; ty = c.y; k = FOLLOW_K;
  }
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
  if (cov) {   // nunca por debajo del cover y el encuadre jamás sale del panorama (ni durante cinemáticas)
    camera.zoom = Math.max(camera.zoom, coverZoom(cov));   // (el zoom táctico ya está por encima del cover)
    const c = clampIn(cov, camera.x, camera.y, camera.zoom);
    camera.x = c.x; camera.y = c.y;
  }
  vis.w = view.w / camera.zoom; vis.h = view.h / camera.zoom;

  camera.trauma = Math.max(0, camera.trauma - dt * 1.6);
  const s = camera.trauma * camera.trauma * 14; // micro-sacudida (trauma²)
  camera.sx = (Math.random() * 2 - 1) * s;
  camera.sy = (Math.random() * 2 - 1) * s;
  if (cov) {   // la sacudida también se recorta: el centro efectivo (x − sx/zoom) queda dentro del panorama
    const z = camera.zoom, c = clampIn(cov, camera.x - camera.sx / z, camera.y - camera.sy / z, z);
    camera.sx = (camera.x - c.x) * z; camera.sy = (camera.y - c.y) * z;
  }
}

// Clamp estricto para quien mueve la cámara a mano (presentación de enemigos): en arenas abiertas el encuadre
// jamás sale del panorama, ni con zoom ni con sacudida.
export function clampCamera() {
  const cov = camera.room?.cover ? camera.room : null;
  if (!cov) return;
  camera.zoom = Math.max(camera.zoom, coverZoom(cov));
  const c = clampIn(cov, camera.x, camera.y, camera.zoom);
  camera.x = c.x; camera.y = c.y;
  vis.w = view.w / camera.zoom; vis.h = view.h / camera.zoom;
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
