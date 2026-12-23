// Santuario Vivo: compañeros rescatados que acompañan a Kromi alrededor de su pedestal (lado izquierdo
// de la escena, sin taparlo ni invadir el panel derecho; el Espíritu Prisma flota a su derecha). Rebote suave / flotación, sombra en el piso,
// y al tocarlos: saltito feliz, partículas de color y globo de diálogo 1,8 s.
// Cada uno aparece al cumplir su condición; la primera vez se avisa con un toast (save.rescued).
// Rendimiento: 4 sprites reducidos una sola vez a su tamaño en pantalla; nada se crea por frame.
// v1.0 — Animados (sanctuary-npcs-atlas): ciclo idle de 5 cuadros respirar → despegue → salto → saludo,
// y al tocarlos (pointerdown) pasan a «celebrate» con partículas. Sin atlas: el sprite fijo de siempre.
import { view } from './canvas.js';
import { NPC_FILES, loadImage, downscale, spriteUrl, npcAtlas, w3Props } from './assets.js';
import { save, writeSave } from './storage.js';
import { RAINBOW, OUTLINE_W } from './config.js';
import { TAU } from './utils/math.js';
import { OUT, floorShadow } from './render/toon.js';
import { burst, sparkles, haptic } from './fx.js';
import { sfxBuddy } from './audio.js';
import { equipped as buddyEquipped } from './companions.js';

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
  // Compañero #5 (v1.0): sprites del world3-props-atlas; flota alternando idle y hop con chispas arcoíris
  { id: 'npc_prism_spirit', name: 'Espíritu Prisma', h: 76, dx: 132, dy: -58, c: '#9BF3E0', float: true, spirit: true,
    cond: () => save.monocromo || devSpirit, how: 'Vence a Lord Monocromo',
    cycle: [['breathe', 1.5], ['hop', 0.6], ['breathe', 1.0], ['hop', 0.6]],
    lines: ['¡El color es libre!', '¡Brillo, brillo!', '¡Gracias por salvarme!', '✦ ¡Arcoíris! ✦'] },
];

// DEV v1.0: muestra al Espíritu Prisma sin haber vencido a Lord Monocromo (solo esta sesión, no se guarda)
let devSpirit = false;
export function devShowSpirit() { devSpirit = true; }

// Cuadros del Espíritu Prisma con los nombres de estado del Santuario (se arma una vez)
let spiritA = null;
function spiritAtlas() {
  if (spiritA) return spiritA;
  const P = w3Props?.npc_prism_spirit;
  if (!P?.idle) return null;
  return (spiritA = { breathe: [P.idle], hop: [P.hop || P.idle], celebrate: [P.celebrate || P.idle] });
}

const S = NPCS.map((n, i) => ({ ...n, i, cycleT: n.cycle ? n.cycle.reduce((a, c) => a + c[1], 0) : 0, img: null, cv: null, pr: 0, x: 0, y: 0, hz: 0, vz: 0, sq: 0, sqv: 0, ph: i * 1.7, pop: 1, say: '', sayT: 0, hitW: 0, hitH: 0, at: i * 0.9, celT: 0 }));
// Ciclo idle (s por estado) y salto del cuadro «hop»; celebrate dura CEL s tras el toque
const CYCLE = [['breathe', 1.7], ['takeoff', 0.16], ['hop', 0.38], ['breathe', 0.5], ['wave', 0.95]];
const CYCLE_T = CYCLE.reduce((a, c) => a + c[1], 0), HOP = 24, CEL = 1.15;
function npcPose(n) {
  if (n.celT > 0) return ['celebrate', 0];
  const cyc = n.cycle || CYCLE, total = n.cycle ? n.cycleT : CYCLE_T;
  let t = n.at % total;
  for (const [st, d] of cyc) { if (t < d) return [st, st === 'hop' ? Math.sin((t / d) * Math.PI) : 0]; t -= d; }
  return ['breathe', 0];
}
let loading = false;

// Carga perezosa (solo cuando el Santuario se abre por primera vez y hay alguien rescatado)
function ensureImages() {
  if (loading || npcAtlas) return;   // con el atlas animado no hacen falta los sprites fijos
  loading = true;
  for (const n of S) if (NPC_FILES[n.id]) loadImage(spriteUrl(NPC_FILES[n.id])).then((img) => { n.img = img; n.pr = 0; });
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
  // (el Espíritu mostrado por el panel DEV no cuenta como rescate: su aviso queda para cuando se gane de verdad)
  const fresh = S.filter((n) => n.cond() && !save.rescued.includes(n.id) && !(n.spirit && !save.monocromo));
  if (!fresh.length) return;
  for (const n of fresh) { save.rescued.push(n.id); n.pop = 0; }   // entran con un "pop"
  const names = fresh.map((n) => n.name);
  if (names.length === 1) notify?.('¡NUEVO COMPAÑERO!', `${names[0]} llegó al Santuario. ¡Tócalo para saludar!`);
  else notify?.('¡NUEVOS COMPAÑEROS!', `${names.slice(0, -1).join(', ')} y ${names.at(-1)} llegaron al Santuario. ¡Tócalos!`);
  writeSave();
  return fresh;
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
    if (n.dx > 0 && st.r) n.x = Math.min(st.r - half - 6, n.x);   // el Espíritu flota a la derecha del pedestal sin invadir el panel
    n.y = st.base + n.dy * st.k;
    // Salto al tocarlo + muelle de squash
    if (n.hz > 0 || n.vz > 0) { n.vz -= 1500 * dt; n.hz = Math.max(0, n.hz + n.vz * dt); if (n.hz === 0) { if (n.vz < -150) n.sqv += 7; n.vz = 0; } }
    n.sqv += (-110 * n.sq - 8 * n.sqv) * dt;
    n.sq = Math.max(-0.3, Math.min(0.3, n.sq + n.sqv * dt));
    if (n.sayT > 0) n.sayT -= dt;
    n.at += dt;
    if (n.celT > 0) n.celT -= dt;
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

// Anillo dorado bajo el compañero equipado (lo acompaña en combate)
function equipRing(ctx, x, y, R, t) {
  ctx.save();
  ctx.lineWidth = 4; ctx.strokeStyle = '#FFD23F';
  ctx.setLineDash([10, 7]); ctx.lineDashOffset = -t * 30;
  ctx.beginPath(); ctx.ellipse(x, y, R, R * 0.26, 0, 0, TAU); ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 0.35 + 0.2 * Math.sin(t * 4);
  ctx.fillStyle = '#FFE680';
  ctx.beginPath(); ctx.ellipse(x, y, R * 0.8, R * 0.2, 0, 0, TAU); ctx.fill();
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
    if (buddyEquipped() === n.id) equipRing(ctx, n.x, n.y + 2 * k, H * 0.42, t);
    const A = n.spirit ? spiritAtlas() : npcAtlas?.[n.id];
    if (A) { drawAnimated(ctx, n, A, k, sc, lift); continue; }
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

// Cuadro del atlas anclado en su pivote (abajo al centro): el alto de «breathe» = alto del compañero
function drawAnimated(ctx, n, A, k, sc, lift) {
  const [st, hop] = npcPose(n);
  const list = A[st] || A.breathe, fr = list[0], ref = A.breathe[0];
  const H = n.h * k * sc, s = H / ref.h;
  const up = lift + hop * HOP * k + (st === 'celebrate' ? Math.abs(Math.sin(n.celT * 9)) * 10 * k : 0);
  const sh = 1 - Math.min(0.5, up / (90 * k));
  floorShadow(ctx, n.x, n.y + 2 * k, H * 0.34 * sh, H * 0.08 * sh);
  const breath = st === 'breathe' ? Math.sin(n.at * 3.2) * 0.025 : 0;
  const sy = 1 + n.sq + breath, sx = 1 / Math.sqrt(sy);
  n.hitW = ref.w * s * 0.9; n.hitH = H;
  ctx.save();
  ctx.translate(n.x, n.y - up);
  ctx.scale(sx, sy);
  ctx.drawImage(fr.cv, -fr.ax * s, -fr.ay * s, fr.w * s, fr.h * s);
  ctx.restore();
  if (n.spirit) spiritSparkles(ctx, n, H, up, k);
  if (n.sayT > 0) bubble(ctx, n.x, n.y - up - H - 2, n.say, Math.min(1, n.sayT * 4, (1.8 - n.sayT) * 8));
}

// Chispas arcoíris que orbitan al Espíritu Prisma (6 estrellitas de 4 puntas, sin partículas nuevas)
function spiritSparkles(ctx, n, H, up, k) {
  const cx = n.x, cy = n.y - up - H * 0.5, R = H * 0.62;
  ctx.save();
  for (let i = 0; i < 6; i++) {
    const a = n.at * 1.3 + (i * TAU) / 6, tw = 0.5 + 0.5 * Math.sin(n.at * 5 + i * 1.9);
    const x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R * 0.55, r = (2 + 3.2 * tw) * k;
    ctx.globalAlpha = 0.35 + 0.6 * tw;
    ctx.fillStyle = RAINBOW[i % RAINBOW.length];
    ctx.beginPath();
    ctx.moveTo(x, y - r * 1.6); ctx.lineTo(x + r * 0.45, y - r * 0.45); ctx.lineTo(x + r * 1.6, y); ctx.lineTo(x + r * 0.45, y + r * 0.45);
    ctx.lineTo(x, y + r * 1.6); ctx.lineTo(x - r * 0.45, y + r * 0.45); ctx.lineTo(x - r * 1.6, y); ctx.lineTo(x - r * 0.45, y - r * 0.45);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

// Toque en la escena del Santuario: true si tocó a un compañero (x, y en unidades lógicas)
export function tapSanctuary(x, y) {
  for (let j = S.length - 1; j >= 0; j--) {
    const n = S[j];
    if (!n.cond() || !n.hitH) continue;
    if (Math.abs(x - n.x) < n.hitW * 0.5 + 6 && y < n.y + 10 && y > n.y - n.hitH - 10) {
      n.vz = 430; n.hz = Math.max(n.hz, 0.01); n.sqv -= 6;
      n.celT = CEL;   // ¡celebra! (cuadro celebrate del atlas)
      n.say = n.lines[(Math.random() * n.lines.length) | 0];
      n.sayT = 1.8;
      const cy = n.y - n.hitH * 0.6;
      for (let i = 0; i < 6; i++) burst(n.x, cy, RAINBOW[(i + j) % RAINBOW.length], 4, 260, { size: 4.5, life: 0.7, up: 80 });
      burst(n.x, cy, n.c, 8, 200, { size: 5, life: 0.5, up: 120 });
      sparkles(n.x, cy, 5, 220);
      sfxBuddy(j);
      haptic(10);
      return n.id;
    }
  }
  return false;
}
