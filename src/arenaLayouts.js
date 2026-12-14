// v1.0 Campaña Parte 2 — 4 geometrías de arena por mundo (rompen el rectángulo plano):
//   open_arena         sala 1 de cada etapa y salas finales de Jefe (sin obstáculos interiores)
//   twin_pillars       2 pilares simétricos (piedra con musgo M1 · monolitos de cristal M2 · columnas de obsidiana y ámbar M3)
//   chamfered_octagon  las 4 esquinas cortadas en diagonal por muros del bioma
//   central_bridge     2 fosos laterales (arroyo M1 · grieta de cristal M2 · canal de lava ámbar M3) con un
//                      puente central ancho y pasos arriba/abajo. Kromi lo cruza con Dash; voladores y disparos pasan.
// Colisión: walls.js (pilar = círculo suave que también bloquea disparos; foso = solo bloquea el paso por tierra).
// Dibujo: pilares y bloques de esquina como piezas 'wall' con Y-sorting (draw propio); fosos y rincones en el suelo.
import { area } from './world.js';
import { walls, addCircleCollider, addMoat, addCollider } from './walls.js';
import { TAU } from './utils/math.js';
import { OUT, floorShadow } from './render/toon.js';
import { OUTLINE_W } from './config.js';
import { sprites } from './assets.js';

// Pilares ilustrados exclusivos por mundo (Pulido Isaac): piedra con musgo · cristal · obsidiana con ámbar
const PILLAR_SPR = { pradera: 'pillarMoss', crystal: 'pillarCrystal', obsidian: 'pillarObsidian' };

export const LAYOUTS = ['open_arena', 'twin_pillars', 'chamfered_octagon', 'central_bridge'];
export const LAYOUT_NAMES = { open_arena: 'Arena Abierta', twin_pillars: 'Pilares Gemelos', chamfered_octagon: 'Octágono', central_bridge: 'Puente Central' };

// Paletas por bioma: piedra con musgo · cristal · obsidiana con ámbar
const PAL = {
  pradera: { body: '#9AA394', dark: '#6F7A6B', top: '#6CC46A', topHi: '#9BE38A', vein: null, moat: '#29C5F6', moatHi: '#BDF3FF', moatDeep: '#1B86C9', bank: '#7C6A4E', bridge: '#B98A57', bridgeHi: '#DDB27C', void: '#3F5A3A' },
  crystal: { body: '#B79CFF', dark: '#7E62D6', top: '#E6DBFF', topHi: '#FFFFFF', vein: '#7FE3FF', moat: '#2A1E4A', moatHi: '#B79CFF', moatDeep: '#140E28', bank: '#8E7CE0', bridge: '#CFC2FF', bridgeHi: '#F1ECFF', void: '#3A2F66' },
  obsidian: { body: '#3A2F5C', dark: '#221A3A', top: '#4E4277', topHi: '#6C5FA0', vein: '#FFB82E', moat: '#FF7A1A', moatHi: '#FFD23F', moatDeep: '#B8420E', bank: '#2B2140', bridge: '#4E4277', bridgeHi: '#6C5FA0', void: '#120E20' },
};

const S = { id: 'open_arena', skin: 'pradera', pillars: [], channels: [], corners: [], L: 0, t: 0 };
export const layoutId = () => S.id;

// Arma la geometría en la arena actual (los muros ya se limpiaron). skin: 'pradera' | 'crystal' | 'obsidian'
export function buildLayout(id, skin) {
  S.id = LAYOUTS.includes(id) ? id : 'open_arena';
  S.skin = PAL[skin] ? skin : 'pradera';
  S.pillars.length = 0; S.channels.length = 0; S.corners.length = 0;
  const W = area.w, H = area.h, M = area.wall, P = PAL[S.skin];
  if (S.id !== 'chamfered_octagon') frameCorners();
  if (S.id === 'twin_pillars') {
    const cr = 58;
    for (const fx of [0.3, 0.7]) {
      const cx = Math.round(W * fx), cy = Math.round(H * 0.5);
      addCircleCollider(cx, cy, cr * 0.92);
      S.pillars.push({ cx, cy, cr });
      walls.push({ kind: 'wall', x: cx, y: cy + cr * 0.5, w: cr * 2.3, h: 190, sortY: cy + cr * 0.35, cr, P, draw: drawPillar, shadow: pillarShadow });
    }
  } else if (S.id === 'chamfered_octagon') {
    const L = 240, st = 24;
    S.L = L;
    for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const ox = sx > 0 ? M : W - M, oy = sy > 0 ? M : H - M;   // vértice de la esquina
      S.corners.push({ ox, oy, sx, sy });
      // Relleno escalonado del triángulo (nada aparece ni camina detrás del muro diagonal)
      for (let k = 0; k * st < L; k++) {
        const ext = L - k * st, y0 = oy + sy * k * st, y1 = oy + sy * (k + 1) * st;
        addCollider(Math.min(ox, ox + sx * ext), Math.min(y0, y1), Math.max(ox, ox + sx * ext), Math.max(y0, y1));
      }
      // Bloques del muro a lo largo de la diagonal (dibujo con Y-sorting)
      const n = 7;
      for (let i = 0; i <= n; i++) {
        const f = i / n, bx = ox + sx * L * (1 - f), by = oy + sy * L * f;
        walls.push({ kind: 'wall', x: bx, y: by + 10, w: 62, h: 70, sortY: by + 10, P, seed: i * 7 + (sx > 0 ? 1 : 3) + (sy > 0 ? 0 : 5), draw: drawBlock, shadow: blockShadow });
      }
    }
  } else if (S.id === 'central_bridge') {
    const cw = 96, cy = Math.round(H * 0.5), gap = 98, y0 = M + 150, y1 = H - M - 150;
    for (const fx of [0.3, 0.7]) {
      const x = Math.round(W * fx);
      addMoat(x - cw / 2, y0, x + cw / 2, cy - gap);
      addMoat(x - cw / 2, cy + gap, x + cw / 2, y1);
      S.channels.push({ x, w: cw, y0, y1, gy0: cy - gap, gy1: cy + gap, cy });
    }
  }
  return S.id;
}
// Rincones achaflanados del muro ilustrado (los 3 fondos de arena los traen en las 4 esquinas): colisión
// escalonada a lo largo de la diagonal para que Kromi no se meta "dentro" del muro dibujado.
export function frameCorners(L = 96, st = 16) {
  const W = area.w, H = area.h, M = area.wall;
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const ox = sx > 0 ? M : W - M, oy = sy > 0 ? M : H - M;
    for (let k = 0; k * st < L; k++) {
      const ext = L - k * st, y0 = oy + sy * k * st, y1 = oy + sy * (k + 1) * st;
      addCollider(Math.min(ox, ox + sx * ext), Math.min(y0, y1), Math.max(ox, ox + sx * ext), Math.max(y0, y1));
    }
  }
}
export function clearLayout() { S.id = 'open_arena'; S.pillars.length = 0; S.channels.length = 0; S.corners.length = 0; }

// Fila segura para altares y cofres: el paso inferior (libre en las 4 geometrías)
export const safeRowY = () => area.h - area.wall - 120;

// ---------- IA: rodear pilares y buscar el puente ----------
// Ajusta la velocidad deseada (tx, ty) de un enemigo de tierra que persigue a Kromi. Sin asignaciones.
const segHitsRect = (ax, ay, bx, by, x0, y0, x1, y1) => {
  // Liang–Barsky
  let t0 = 0, t1 = 1;
  const dx = bx - ax, dy = by - ay;
  const p = [-dx, dx, -dy, dy], q = [ax - x0, x1 - ax, ay - y0, y1 - ay];
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) { if (q[i] < 0) return false; continue; }
    const r = q[i] / p[i];
    if (p[i] < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; }
  }
  return true;
};
export function steerAround(e, pl, tx, ty, out) {
  out.x = tx; out.y = ty;
  if (S.id === 'open_arena' || S.id === 'chamfered_octagon' || e.fly) return out;
  const sp = Math.hypot(tx, ty);
  if (sp < 1) return out;
  let dx = pl.x - e.x, dy = pl.y - e.y;
  const d = Math.hypot(dx, dy) || 1;
  if ((tx * dx + ty * dy) / (sp * d) < 0.3) return out;   // solo cuando va hacia Kromi (no al retroceder o rodear)
  // Fosos: si el camino recto cruza un canal, ir al cruce más corto (puente central o pasos arriba/abajo)
  for (const c of S.channels) {
    const m = e.r + 6, hit = segHitsRect(e.x, e.y, pl.x, pl.y, c.x - c.w / 2 - m, c.y0 - m, c.x + c.w / 2 + m, c.gy0 + m)
      || segHitsRect(e.x, e.y, pl.x, pl.y, c.x - c.w / 2 - m, c.gy1 - m, c.x + c.w / 2 + m, c.y1 + m);
    if (!hit) continue;
    let best = 1e9, wy = c.cy;
    for (const y of [c.cy, c.y0 - e.r - 34, c.y1 + e.r + 34]) {
      const L = Math.hypot(c.x - e.x, y - e.y) + Math.hypot(pl.x - c.x, pl.y - y);
      if (L < best) { best = L; wy = y; }
    }
    // Primero alinearse con el cruce desde su lado del canal, luego cruzarlo
    const side = e.x < c.x ? -1 : 1, ax = c.x + side * (c.w / 2 + e.r + 18);
    const aligned = Math.abs(e.y - wy) < (wy === c.cy ? c.gy1 - c.cy - e.r - 4 : 40);
    dx = (aligned ? c.x - side * 40 : ax) - e.x; dy = wy - e.y;
    const k = sp / (Math.hypot(dx, dy) || 1);
    out.x = dx * k; out.y = dy * k;
    return out;
  }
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
function blockShadow(ctx, w) { floorShadow(ctx, w.x, w.y - 4, 34, 11); }

function drawPillar(ctx, w) {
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

function drawBlock(ctx, w) {
  const P = w.P, x = w.x, b = w.y - 6, bw = w.w, bh = w.h - (w.seed % 3) * 8;
  ctx.save();
  ctx.lineWidth = OUTLINE_W; ctx.strokeStyle = OUT; ctx.lineJoin = 'round';
  if (S.skin === 'crystal') {
    ctx.fillStyle = P.dark;
    ctx.beginPath(); ctx.moveTo(x - bw * 0.45, b); ctx.lineTo(x - bw * 0.3, b - bh); ctx.lineTo(x - bw * 0.05, b - bh * 0.7); ctx.lineTo(x + bw * 0.15, b - bh * 1.15); ctx.lineTo(x + bw * 0.45, b - bh * 0.5); ctx.lineTo(x + bw * 0.45, b); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = P.body;
    ctx.beginPath(); ctx.moveTo(x - bw * 0.05, b); ctx.lineTo(x - bw * 0.05, b - bh * 0.7); ctx.lineTo(x + bw * 0.15, b - bh * 1.15); ctx.lineTo(x + bw * 0.45, b - bh * 0.5); ctx.lineTo(x + bw * 0.45, b); ctx.closePath(); ctx.fill();
    ctx.fillStyle = P.topHi; ctx.globalAlpha = 0.7;
    ctx.beginPath(); ctx.moveTo(x + bw * 0.08, b - bh * 0.75); ctx.lineTo(x + bw * 0.15, b - bh * 1.05); ctx.lineTo(x + bw * 0.2, b - bh * 0.7); ctx.closePath(); ctx.fill();
  } else {
    ctx.fillStyle = P.dark;
    ctx.beginPath(); ctx.roundRect(x - bw / 2, b - bh, bw, bh, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = P.body;
    ctx.beginPath(); ctx.roundRect(x - bw / 2 + 5, b - bh + 14, bw - 10, bh - 20, 7); ctx.fill();
    ctx.fillStyle = P.top;
    ctx.beginPath(); ctx.roundRect(x - bw / 2, b - bh, bw, 18, [10, 10, 4, 4]); ctx.fill(); ctx.stroke();
    if (P.vein) {
      ctx.globalAlpha = 0.55 + 0.35 * Math.sin(S.t * 2.2 + w.seed);
      ctx.strokeStyle = P.vein; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x - bw * 0.25, b - bh + 22); ctx.lineTo(x, b - bh * 0.5); ctx.lineTo(x + bw * 0.2, b - 8); ctx.stroke();
    } else {
      ctx.fillStyle = P.topHi;
      ctx.beginPath(); ctx.ellipse(x - bw * 0.15, b - bh + 6, bw * 0.22, 4, 0, 0, TAU); ctx.fill();
    }
  }
  ctx.restore();
}

// Capa de suelo: rincones cortados (zona muerta) y fosos animados con su puente
export function drawLayoutGround(ctx, time) {
  S.t = time;
  if (S.id === 'open_arena' || S.id === 'twin_pillars') return;
  const P = PAL[S.skin];
  ctx.save();
  if (S.id === 'chamfered_octagon') {
    for (const c of S.corners) {
      ctx.beginPath(); ctx.moveTo(c.ox - c.sx * 60, c.oy - c.sy * 60); ctx.lineTo(c.ox + c.sx * (S.L + 10), c.oy - c.sy * 60); ctx.lineTo(c.ox + c.sx * (S.L + 10), c.oy); ctx.lineTo(c.ox, c.oy + c.sy * (S.L + 10)); ctx.lineTo(c.ox - c.sx * 60, c.oy + c.sy * (S.L + 10)); ctx.closePath();
      rim(ctx);   // sombra de contacto: la esquina se despega limpia del suelo ilustrado
      ctx.fillStyle = P.void; ctx.fill();
    }
  } else if (S.id === 'central_bridge') {
    for (const c of S.channels) {
      for (const [a, b] of [[c.y0, c.gy0], [c.gy1, c.y1]]) drawMoat(ctx, c.x - c.w / 2, a, c.w, b - a, P, time);
      // Puente central ancho: tablones (M1), losa de cristal (M2) u obsidiana (M3)
      const bx = c.x - c.w / 2 - 14, bw = c.w + 28, by = c.gy0 - 10, bh = c.gy1 - c.gy0 + 20;
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 10);
      rim(ctx);
      ctx.lineWidth = OUTLINE_W; ctx.strokeStyle = OUT;
      ctx.fillStyle = P.bridge;
      ctx.fill(); ctx.stroke();
      ctx.strokeStyle = P.bridgeHi; ctx.lineWidth = 3;
      for (let y = by + 22; y < by + bh - 10; y += 24) { ctx.beginPath(); ctx.moveTo(bx + 8, y); ctx.lineTo(bx + bw - 8, y); ctx.stroke(); }
    }
  }
  ctx.restore();
}

// Halo oscuro translúcido bajo el trazo actual (más barato que shadowBlur en móvil): contraste sobre el piso ilustrado
function rim(ctx) {
  ctx.save();
  ctx.strokeStyle = 'rgba(20,16,40,0.32)'; ctx.lineJoin = 'round';
  ctx.lineWidth = 16; ctx.stroke();
  ctx.strokeStyle = 'rgba(20,16,40,0.22)'; ctx.lineWidth = 28; ctx.stroke();
  ctx.restore();
}

function drawMoat(ctx, x, y, w, h, P, t) {
  ctx.beginPath(); ctx.roundRect(x - 8, y - 6, w + 16, h + 12, 16);
  rim(ctx);
  ctx.lineWidth = OUTLINE_W; ctx.strokeStyle = OUT;
  ctx.fillStyle = P.bank;
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = P.moatDeep;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
  ctx.fillStyle = P.moat;
  ctx.beginPath(); ctx.roundRect(x + 6, y + 4, w - 12, h - 8, 10); ctx.fill();
  if (S.skin === 'crystal') {   // Grieta de cristal: esquirlas a ambos lados del borde
    ctx.fillStyle = P.top; ctx.strokeStyle = OUT; ctx.lineWidth = 3;
    for (let yy = y + 18; yy < y + h - 10; yy += 46) for (const sx of [-1, 1]) {
      const bx = sx < 0 ? x - 4 : x + w + 4, hh = 18 + ((yy * 7) % 11);
      ctx.beginPath(); ctx.moveTo(bx - 7, yy + 8); ctx.lineTo(bx + sx * 3, yy - hh); ctx.lineTo(bx + 7, yy + 8); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
  // Ondas / destellos que fluyen (arroyo, brillo de cristal o burbujas de lava)
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 6, y + 4, w - 12, h - 8); ctx.clip();
  ctx.strokeStyle = P.moatHi; ctx.lineWidth = 3; ctx.lineCap = 'round';
  const sp = S.skin === 'obsidian' ? 14 : 38;
  for (let k = 0; k < h / 42 + 1; k++) {
    const yy = y + ((k * 42 + t * sp) % (h + 20)) - 10, xx = x + w * (0.3 + 0.4 * ((k * 37) % 10) / 10);
    ctx.globalAlpha = 0.65;
    if (S.skin === 'obsidian') { ctx.fillStyle = P.moatHi; ctx.beginPath(); ctx.arc(xx, yy, 4 + 3 * Math.abs(Math.sin(t * 2 + k)), 0, TAU); ctx.fill(); }
    else { ctx.beginPath(); ctx.moveTo(xx - 10, yy); ctx.quadraticCurveTo(xx, yy - 5, xx + 10, yy); ctx.stroke(); }
  }
  ctx.restore();
}
