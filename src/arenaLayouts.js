// Arenas abiertas panorámicas (21:9): el claro ilustrado de cada Mundo es la zona caminable y la variedad de salas
// sale SOLO de props con arte real (pilares exclusivos por Mundo + rompibles: barril M1 · geoda M2 · urna M3):
//   open_clearing    claro despejado (sala 1 de cada etapa, Jefes y modos sin etapas)
//   twin_pillars     2 pilares simétricos a media arena
//   diamond_pillars  4 pilares en rombo con el centro libre sobre el emblema
//   diagonal_cover   2 pilares en diagonal + rompibles en las esquinas opuestas
// Ninguna formación tapa los dos balcones de portales del norte (roomChoice.js) ni el punto de aparición de Kromi.
// Salas de Mini-Jefe: solo formaciones abiertas al centro y un círculo libre de CENTER_CLEAR alrededor de su
// punto de aparición (arenaCenter); si algún pilar quedara dentro, se corre hacia los costados.
// Pilares que tapan a Kromi o a un Jefe/Mini-Jefe que pasa por detrás se vuelven translúcidos (nunca lo ocultan).
// Colisión: walls.js (pilar = círculo suave que también bloquea disparos). Las esquinas del claro se redondean con
// colisión escalonada (roundCorners) para que nadie camine sobre el agua, la lava o los arbustos ilustrados.
import { area } from './world.js';
import { walls, addCircleCollider, addCollider } from './walls.js';
import { TAU } from './utils/math.js';
import { OUT, floorShadow } from './render/toon.js';
import { OUTLINE_W } from './config.js';
import { sprites } from './assets.js';

// Pilares ilustrados exclusivos por mundo (Pulido Isaac): piedra con musgo · cristal · obsidiana con ámbar
const PILLAR_SPR = { pradera: 'pillarMoss', crystal: 'pillarCrystal', obsidian: 'pillarObsidian' };

export const LAYOUTS = ['open_clearing', 'twin_pillars', 'diamond_pillars', 'diagonal_cover'];
export const LAYOUT_NAMES = { open_clearing: 'Claro Abierto', twin_pillars: 'Pilares Gemelos', diamond_pillars: 'Rombo', diagonal_cover: 'Diagonal' };

// Paletas por bioma (solo para el pilar de respaldo si el sprite no cargó)
const PAL = {
  pradera: { body: '#9AA394', dark: '#6F7A6B', top: '#6CC46A', topHi: '#9BE38A', vein: null },
  crystal: { body: '#B79CFF', dark: '#7E62D6', top: '#E6DBFF', topHi: '#FFFFFF', vein: '#7FE3FF' },
  obsidian: { body: '#3A2F5C', dark: '#221A3A', top: '#4E4277', topHi: '#6C5FA0', vein: '#FFB82E' },
};

// Posiciones en fracción de la zona caminable (0..1 entre los bordes del claro)
const FORMS = {
  open_clearing: { pillars: [], spawn: [0.5, 0.86], breaks: [] },
  twin_pillars: { pillars: [[0.27, 0.5], [0.73, 0.5]], spawn: [0.5, 0.86], breaks: [] },
  diamond_pillars: { pillars: [[0.22, 0.5], [0.78, 0.5], [0.5, 0.25], [0.5, 0.72]], spawn: [0.38, 0.88], breaks: [] },
  diagonal_cover: { pillars: [[0.29, 0.69], [0.71, 0.5]], spawn: [0.5, 0.86], breaks: [[0.1, 0.24], [0.9, 0.86]] },
};

const S = { id: 'open_clearing', skin: 'pradera', pillars: [], t: 0 };
export const CENTER_CLEAR = 180;
export const MINI_LAYOUTS = ['open_clearing', 'twin_pillars'];   // abiertas al centro
export const layoutId = () => S.id;
// Zona caminable → mundo
const wx = (f) => area.wall + f * (area.w - 2 * area.wall), wy = (f) => area.wall + f * (area.h - 2 * area.wall);
// Punto de aparición de Kromi en la formación actual (nunca encima de un pilar)
export function spawnPoint(id = S.id) { const F = FORMS[id] || FORMS.open_clearing; return { x: Math.round(wx(F.spawn[0])), y: Math.round(wy(F.spawn[1])) }; }
// Esquinas donde la formación pide rompibles (barrels.js los coloca primero)
// Centro abierto de la arena (un poco arriba): aparición de los Mini-Jefes
export function arenaCenter() { return { x: Math.round(wx(0.5)), y: Math.round(wy(0.5) - 30) }; }
export function breakSpots(id = S.id) { return (FORMS[id] || FORMS.open_clearing).breaks.map(([fx, fy]) => [Math.round(wx(fx)), Math.round(wy(fy))]); }

// Arma la geometría en la arena actual (los muros ya se limpiaron). skin: 'pradera' | 'crystal' | 'obsidian'
export function buildLayout(id, skin, o = {}) {
  S.id = FORMS[id] ? id : 'open_clearing';
  S.skin = PAL[skin] ? skin : 'pradera';
  S.pillars.length = 0;
  const P = PAL[S.skin], cr = 56, mid = arenaCenter();
  roundCorners();
  for (const [fx, fy] of FORMS[S.id].pillars) {
    let cx = Math.round(wx(fx)), cy = Math.round(wy(fy));
    if (o.clearCenter) {   // Mini-Jefe: radio libre alrededor del centro; el pilar se corre hacia su costado
      const need = CENTER_CLEAR + cr, dy = cy - mid.y;
      if (Math.hypot(cx - mid.x, dy) < need) {
        const side = cx >= mid.x ? 1 : -1;
        cx = Math.round(mid.x + side * Math.sqrt(Math.max(0, need * need - dy * dy)) + side * 4);
      }
    }
    addCircleCollider(cx, cy, cr * 0.92);
    S.pillars.push({ cx, cy, cr });
    walls.push({ kind: 'wall', x: cx, y: cy + cr * 0.5, w: cr * 2.3, h: 190, sortY: cy + cr * 0.35, cr, P, fade: 1, draw: drawPillar, shadow: pillarShadow });
  }
  return S.id;
}
// Esquinas redondeadas del claro ilustrado: colisión escalonada en cuarto de círculo (radio R, escalones de st)
export function roundCorners(R = 130, st = 12) {
  const W = area.w, H = area.h, M = area.wall;
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const ox = sx > 0 ? M : W - M, oy = sy > 0 ? M : H - M;
    for (let k = 0; k * st < R; k++) {
      const d = R - (k + 0.5) * st, ext = R - Math.sqrt(Math.max(0, R * R - d * d));   // hueco hasta el arco
      if (ext < 2) continue;
      const y0 = oy + sy * k * st, y1 = oy + sy * (k + 1) * st;
      addCollider(Math.min(ox, ox + sx * ext), Math.min(y0, y1), Math.max(ox, ox + sx * ext), Math.max(y0, y1));
    }
  }
}
export function clearLayout() { S.id = 'open_clearing'; S.pillars.length = 0; }

// Fila segura para altares y cofres: el paso inferior (libre en las 4 geometrías)
export const safeRowY = () => area.h - area.wall - 120;

// ---------- IA: rodear pilares ----------
// Ajusta la velocidad deseada (tx, ty) de un enemigo de tierra que persigue a Kromi. Sin asignaciones.
export function steerAround(e, pl, tx, ty, out) {
  out.x = tx; out.y = ty;
  if (!S.pillars.length || e.fly) return out;
  const sp = Math.hypot(tx, ty);
  if (sp < 1) return out;
  let dx = pl.x - e.x, dy = pl.y - e.y;
  const d = Math.hypot(dx, dy) || 1;
  if ((tx * dx + ty * dy) / (sp * d) < 0.3) return out;   // solo cuando va hacia Kromi (no al retroceder o rodear)
  // Pilares: si el pilar está delante en la línea hacia Kromi, desviarse por el lado más cercano
  let ux = dx / d, uy = dy / d;
  for (const p of S.pillars) {
    const px = p.cx - e.x, py = p.cy - e.y, t = px * ux + py * uy;
    if (t <= 0 || t > d) continue;
    const perp = px * uy - py * ux, clear = p.cr + e.r + 14;
    if (Math.abs(perp) > clear) continue;
    const s = perp > 0 ? 1 : -1, w = (1 - Math.abs(perp) / clear) * 1.6;
    const nx = -uy, ny = ux;   // normal izquierda: giro hacia el lado libre del pilar
    ux += nx * s * w; uy += ny * s * w;
    const n = Math.hypot(ux, uy) || 1;
    ux /= n; uy /= n;
  }
  out.x = ux * sp; out.y = uy * sp;
  return out;
}

// ---------- Dibujo ----------
function pillarShadow(ctx, w) { floorShadow(ctx, w.x, w.y - w.cr * 0.45, w.cr * 1.15, w.cr * 0.42); }

// Quién no debe quedar oculto detrás de un pilar: main.js registra Kromi + Jefes/Mini-Jefes vivos.
// fn(visit) llama visit(x, y, r, sortY) por cada uno. Sin asignaciones por cuadro.
let focusFn = null;
export const setPillarFocus = (fn) => { focusFn = fn; };
let occW = null, occHit = false;
const occVisit = (x, y, r, sy) => {
  const w = occW, H = w.h * 1.08, half = w.cr * 1.25 + r * 0.6;
  if (sy < w.sortY && Math.abs(x - w.x) < half && y + r * 0.4 > w.y - H && y - r < w.y) occHit = true;
};
function pillarAlpha(w) {
  occW = w; occHit = false;
  focusFn?.(occVisit);
  const now = performance.now(), dt = Math.min(0.05, (now - (w.fadeT || now)) / 1000);
  w.fadeT = now;
  const to = occHit ? 0.42 : 1;
  w.fade += (to - w.fade) * Math.min(1, dt * 10);
  return w.fade;
}

function drawPillar(ctx, w) {
  const a = pillarAlpha(w);
  if (a < 0.995) { ctx.save(); ctx.globalAlpha *= a; drawPillarBody(ctx, w); ctx.restore(); return; }
  drawPillarBody(ctx, w);
}
function drawPillarBody(ctx, w) {
  const spr = sprites[PILLAR_SPR[S.skin]];
  if (spr) {   // base del sprite sobre el círculo de colisión; alto ≈ el de la columna procedural
    const H = w.h * 1.08, W = H * spr.aspect;
    ctx.drawImage(spr.cv, w.x - W / 2, w.y - w.cr * 0.15 - H, W, H);
    return;
  }
  const P = w.P, r = w.cr, x = w.x, base = w.y - r * 0.5, h = w.h - 40, top = base - h;
  ctx.save();
  ctx.lineWidth = OUTLINE_W * 1.1; ctx.strokeStyle = OUT; ctx.lineJoin = 'round';
  if (S.skin === 'crystal') {
    // Monolito de cristal facetado con punta
    ctx.fillStyle = P.dark;
    ctx.beginPath(); ctx.moveTo(x - r * 0.9, base); ctx.lineTo(x - r * 0.95, top + 40); ctx.lineTo(x, top - 34); ctx.lineTo(x + r * 0.95, top + 40); ctx.lineTo(x + r * 0.9, base);
    ctx.quadraticCurveTo(x, base + r * 0.4, x - r * 0.9, base); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = P.body;
    ctx.beginPath(); ctx.moveTo(x - r * 0.3, base + r * 0.12); ctx.lineTo(x - r * 0.35, top + 40); ctx.lineTo(x, top - 34); ctx.lineTo(x + r * 0.95, top + 40); ctx.lineTo(x + r * 0.9, base); ctx.quadraticCurveTo(x + r * 0.3, base + r * 0.32, x - r * 0.3, base + r * 0.12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = P.top; ctx.globalAlpha = 0.8;
    ctx.beginPath(); ctx.moveTo(x - r * 0.62, base - 14); ctx.lineTo(x - r * 0.66, top + 46); ctx.lineTo(x - r * 0.5, top + 30); ctx.lineTo(x - r * 0.45, base - 10); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 0.55 + 0.25 * Math.sin(S.t * 2 + x);
    ctx.strokeStyle = P.vein; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x + r * 0.2, base - 20); ctx.lineTo(x + r * 0.35, top + 70); ctx.lineTo(x + r * 0.1, top + 30); ctx.stroke();
  } else {
    // Columna: cuerpo cilíndrico + tapa elíptica (musgo M1 · basalto con vetas de ámbar M3)
    ctx.fillStyle = P.dark;
    ctx.beginPath(); ctx.moveTo(x - r, top); ctx.lineTo(x - r, base); ctx.ellipse(x, base, r, r * 0.38, 0, Math.PI, 0, true); ctx.lineTo(x + r, top); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = P.body;
    ctx.beginPath(); ctx.moveTo(x - r * 0.35, top); ctx.lineTo(x - r * 0.35, base + r * 0.34); ctx.quadraticCurveTo(x + r * 0.5, base + r * 0.36, x + r, base); ctx.lineTo(x + r, top); ctx.closePath(); ctx.fill();
    // Juntas de piedra
    ctx.strokeStyle = P.dark; ctx.lineWidth = 3;
    for (const f of [0.33, 0.66]) { const yy = top + h * f; ctx.beginPath(); ctx.ellipse(x, yy, r, r * 0.36, 0, 0.15, Math.PI - 0.15); ctx.stroke(); }
    if (P.vein) {   // Obsidiana: vetas de oro fundido que laten
      ctx.globalAlpha = 0.6 + 0.35 * Math.sin(S.t * 2.4 + x * 0.01);
      ctx.strokeStyle = P.vein; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(x - r * 0.1, top + 10); ctx.lineTo(x + r * 0.25, top + h * 0.4); ctx.lineTo(x - r * 0.05, top + h * 0.7); ctx.lineTo(x + r * 0.3, base + 6); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.lineWidth = OUTLINE_W * 1.1; ctx.strokeStyle = OUT;
    ctx.fillStyle = P.top;
    ctx.beginPath(); ctx.ellipse(x, top, r * 1.08, r * 0.42, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = P.topHi;
    ctx.beginPath(); ctx.ellipse(x - r * 0.25, top - r * 0.08, r * 0.5, r * 0.16, -0.1, 0, TAU); ctx.fill();
    if (!P.vein) {   // musgo que cuelga
      ctx.fillStyle = P.top;
      for (const [ox, len] of [[-0.7, 22], [-0.2, 34], [0.45, 18]]) { ctx.beginPath(); ctx.ellipse(x + r * ox, top + r * 0.3 + len * 0.4, 8, len * 0.6, 0, 0, TAU); ctx.fill(); }
    }
  }
  ctx.restore();
}

// Capa de suelo: las arenas abiertas ya traen todo ilustrado (sin fosos ni puentes dibujados por código)
export function drawLayoutGround(ctx, time) { S.t = time; }
