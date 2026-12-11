// Santuario Vivo: compañeros rescatados que acompañan a Kromi alrededor de su pedestal (lado izquierdo
// de la escena, sin taparlo ni invadir el panel derecho). Rebote suave / flotación, sombra en el piso,
// y al tocarlos: saltito feliz, partículas de color y globo de diálogo 1,8 s.
// Cada uno aparece al cumplir su condición; la primera vez se avisa con un toast (save.rescued).
// Rendimiento: 4 sprites reducidos una sola vez a su tamaño en pantalla; nada se crea por frame.
import { view } from './canvas.js';
import { NPC_FILES, loadImage, downscale, spriteUrl } from './assets.js';
import { save, writeSave } from './storage.js';
import { RAINBOW, OUTLINE_W } from './config.js';
import { TAU } from './utils/math.js';
import { OUT, floorShadow } from './render/toon.js';
import { burst, sparkles, haptic } from './fx.js';
import { sfxBuddy } from './audio.js';

// dx/dy: posición relativa a la base del pedestal (unidades lógicas × escala del Santuario).
// h: alto en pantalla. float: flota en vez de rebotar (Búho de Cristal).
export const NPCS = [
  { id: 'npc_brush_elder', name: 'Maestro Pincel', h: 92, dx: -238, dy: -26, c: '#C98B4E',
    cond: () => save.purified.includes(0) || save.raids >= 1, how: 'Purifica la Grieta 1 o completa una incursión',
    lines: ['¡Qué buenos colores!', '¡A pintar!', 'Un trazo a la vez…', '¡Ese tono es perfecto!'] },
  { id: 'npc_mini_slimes', name: 'Gemelos Gota', h: 66, dx: -150, dy: 62, c: '#29C5F6',
    cond: () => save.purified.includes(1) || save.abyssBest >= 5, how: 'Purifica la Grieta 2 o llega a la oleada 5 del Abismo',
    lines: ['¡Plic! ¡Ploc!', '¡Otra vez, otra vez!', '¡Somos gelatina también!', '¡Jiji!'] },
  { id: 'npc_prism_flower', name: 'Flor Musical', h: 84, dx: -300, dy: 64, c: '#FFD23F',
    cond: () => save.boss, how: 'Vence a El Tintero Mayor',
    lines: ['♪♫', '♪ La la la ♪', '¡El sol volvió! ♫', '♫ ♪ ♫'] },
  { id: 'npc_crystal_owl', name: 'Búho de Cristal', h: 80, dx: -128, dy: -92, c: '#BDEFFF', float: true,
    cond: () => save.reina, how: 'Vence a La Reina de Cristal',
    lines: ['Uhuu… sabio color.', 'Veo destellos en ti.', '¡Uhu! El Jardín brilla.', 'Shh… escucha la luz.'] },
];

const S = NPCS.map((n, i) => ({ ...n, i, img: null, cv: null, pr: 0, x: 0, y: 0, hz: 0, vz: 0, sq: 0, sqv: 0, ph: i * 1.7, pop: 1, say: '', sayT: 0, hitW: 0, hitH: 0 }));
let loading = false;

// Carga perezosa (solo cuando el Santuario se abre por primera vez y hay alguien rescatado)
function ensureImages() {
  if (loading) return;
  loading = true;
  for (const n of S) loadImage(spriteUrl(NPC_FILES[n.id])).then((img) => { n.img = img; n.pr = 0; });
}
function sprite(n, k) {
  if (!n.img) return null;
  const pr = Math.min(2, view.dpr) * view.scale * k;
  if (!n.cv || Math.abs(pr - n.pr) > 0.25) {   // se reduce una vez (y solo de nuevo si cambia mucho la escala)
    n.cv = downscale(n.img, Math.round(n.h * pr * Math.max(1, n.img.width / n.img.height)));
    n.pr = pr;
  }
  return n.cv;
}

export const rescuedNow = () => S.filter((n) => n.cond());

// Al abrir el Santuario: avisa (una sola vez) de cada compañero nuevo. notify(kicker, msg)
export function checkRescues(notify) {
  const fresh = S.filter((n) => n.cond() && !save.rescued.includes(n.id));
  if (!fresh.length) return;
  for (const n of fresh) { save.rescued.push(n.id); n.pop = 0; }   // entran con un "pop"
  const names = fresh.map((n) => n.name);
  if (names.length === 1) notify?.('¡NUEVO COMPAÑERO!', `${names[0]} llegó al Santuario. ¡Tócalo para saludar!`);
  else notify?.('¡NUEVOS COMPAÑEROS!', `${names.slice(0, -1).join(', ')} y ${names.at(-1)} llegaron al Santuario. ¡Tócalos!`);
  writeSave();
}

// st = { x, base, k, l, r, t } (centro del pedestal, base, escala y límites de la escena del Santuario)
export function updateSanctuary(dt, st) {
  const on = S.some((n) => n.cond());
  if (!on) return;
  ensureImages();
  for (const n of S) {
    if (!n.cond()) continue;
    n.pop = Math.min(1, n.pop + dt * 2.2);
    // Posición: a la izquierda del pedestal, sin salirse de la escena
    const half = (n.h * 0.45) * st.k;
    n.x = Math.max(st.l + half + 6, st.x + n.dx * st.k);
    n.y = st.base + n.dy * st.k;
    // Salto al tocarlo + muelle de squash
    if (n.hz > 0 || n.vz > 0) { n.vz -= 1500 * dt; n.hz = Math.max(0, n.hz + n.vz * dt); if (n.hz === 0) { if (n.vz < -150) n.sqv += 7; n.vz = 0; } }
    n.sqv += (-110 * n.sq - 8 * n.sqv) * dt;
    n.sq = Math.max(-0.3, Math.min(0.3, n.sq + n.sqv * dt));
    if (n.sayT > 0) n.sayT -= dt;
  }
}

function bubble(ctx, x, y, text, a) {
  ctx.save();
  ctx.globalAlpha = a;
  ctx.font = '800 15px system-ui, -apple-system, sans-serif';
  const w = ctx.measureText(text).width + 22, h = 28;
  const bx = x - w / 2, by = y - h - 12;
  ctx.beginPath();
  ctx.moveTo(bx + 12, by); ctx.lineTo(bx + w - 12, by); ctx.quadraticCurveTo(bx + w, by, bx + w, by + 12);
  ctx.lineTo(bx + w, by + h - 12); ctx.quadraticCurveTo(bx + w, by + h, bx + w - 12, by + h);
  ctx.lineTo(x + 7, by + h); ctx.lineTo(x, by + h + 10); ctx.lineTo(x - 5, by + h);
  ctx.lineTo(bx + 12, by + h); ctx.quadraticCurveTo(bx, by + h, bx, by + h - 12);
  ctx.lineTo(bx, by + 12); ctx.quadraticCurveTo(bx, by, bx + 12, by); ctx.closePath();
  ctx.fillStyle = '#FFFFFF'; ctx.fill();
  ctx.lineWidth = OUTLINE_W * 0.8; ctx.strokeStyle = OUT; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.fillStyle = OUT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, by + h / 2 + 1);
  ctx.restore();
}

// Respaldo procedural: gotita del color del compañero con ojos
function blob(ctx, x, y, h, c) {
  const r = h * 0.4;
  ctx.beginPath(); ctx.ellipse(x, y - r, r, r * 1.05, 0, 0, TAU);
  ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = OUTLINE_W; ctx.strokeStyle = OUT; ctx.stroke();
  ctx.fillStyle = OUT;
  ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 1.1, r * 0.12, 0, TAU); ctx.arc(x + r * 0.3, y - r * 1.1, r * 0.12, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.beginPath(); ctx.ellipse(x - r * 0.4, y - r * 1.5, r * 0.3, r * 0.14, -0.5, 0, TAU); ctx.fill();
}

export function drawSanctuary(ctx, st) {
  for (const n of S) {
    if (!n.cond()) continue;
    const k = st.k, t = st.t + n.ph;
    // Entrada con rebote (easeOutBack) la primera vez que aparece
    const q = n.pop - 1, sc = n.pop >= 1 ? 1 : Math.max(0.05, 1 + 2.7 * q * q * q + 1.7 * q * q);
    // Rebote suave (o flotación del búho) + salto al tocarlo
    const bob = n.float ? 10 + Math.sin(t * 2.1) * 6 : Math.abs(Math.sin(t * 2.4)) * 5;
    const lift = (bob + n.hz) * k;
    const H = n.h * k * sc;
    const sh = 1 - Math.min(0.45, lift / (90 * k));
    floorShadow(ctx, n.x, n.y + 2 * k, H * 0.34 * sh, H * 0.08 * sh);
    const cv = sprite(n, k);
    const sy = 1 + n.sq + (n.float ? 0 : Math.max(0, Math.sin(t * 2.4 + Math.PI / 2)) * 0.03), sx = 1 / Math.sqrt(sy);
    const w = cv ? H * (cv.width / cv.height) : H * 0.8;
    n.hitW = w; n.hitH = H;
    ctx.save();
    ctx.translate(n.x, n.y - lift);
    ctx.scale(sx, sy);
    if (cv) ctx.drawImage(cv, -w / 2, -H, w, H);
    else blob(ctx, 0, 0, H, n.c);
    ctx.restore();
    if (n.sayT > 0) bubble(ctx, n.x, n.y - lift - H - 2, n.say, Math.min(1, n.sayT * 4, (1.8 - n.sayT) * 8));
  }
}

// Toque en la escena del Santuario: true si tocó a un compañero (x, y en unidades lógicas)
export function tapSanctuary(x, y) {
  for (let j = S.length - 1; j >= 0; j--) {
    const n = S[j];
    if (!n.cond() || !n.hitH) continue;
    if (Math.abs(x - n.x) < n.hitW * 0.5 + 6 && y < n.y + 10 && y > n.y - n.hitH - 10) {
      n.vz = 430; n.hz = Math.max(n.hz, 0.01); n.sqv -= 6;
      n.say = n.lines[(Math.random() * n.lines.length) | 0];
      n.sayT = 1.8;
      const cy = n.y - n.hitH * 0.6;
      for (let i = 0; i < 5; i++) burst(n.x, cy, RAINBOW[(i + j) % RAINBOW.length], 3, 240, { size: 4.5, life: 0.6, up: 60 });
      sparkles(n.x, cy, 3, 200);
      sfxBuddy(j);
      haptic(10);
      return true;
    }
  }
  return false;
}
