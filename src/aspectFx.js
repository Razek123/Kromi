// v1.0 · Partículas ambientales de los Aspectos Míticos (combate y pedestal del Santuario) y el destello
// sutil de su disparo. Usa el pool de fx.js (sin basura por cuadro): ~8 partículas/s por aspecto.
import { emit } from './fx.js';
import { costumeById, shownCostume } from './customization.js';
import { rand, pick, TAU } from './utils/math.js';

// c: colores · kind: 4 = punto de luz suave, 1 = destello de 4 puntas · up: deriva vertical (negativa = sube)
const FX = {
  galaxia: { rate: 9, parts: [{ c: ['#4CD4FF', '#B9E6FF'], kind: 1, size: [3, 5] }, { c: ['#FFD23F'], kind: 1, size: [2.5, 4] }, { c: ['#7B5CFF', '#4CD4FF'], kind: 4, size: [6, 10], slow: true }], up: -6 },
  forja: { rate: 10, parts: [{ c: ['#FFB82E', '#FFD23F', '#FF8A3D'], kind: 4, size: [2.2, 3.4] }], up: -55, shot: ['#FFD23F', '#FF8A3D'] },
  hielo: { rate: 7, parts: [{ c: ['#4CD4FF', '#FFFFFF', '#B9F3FF'], kind: 1, size: [3.5, 6] }], up: -8 },
  fresa: { rate: 8, parts: [{ c: ['#FF8FB8', '#FFC2D9'], kind: 4, size: [2.5, 4] }, { c: ['#FFD23F'], kind: 1, size: [2.5, 4] }], up: -14 },
  ambar: { rate: 8, parts: [{ c: ['#FFD23F', '#FFE680'], kind: 1, size: [4, 6.5] }, { c: ['#FFB13C'], kind: 4, size: [7, 11], slow: true }], up: -10 },
  espectro: { rate: 7, parts: [{ c: ['#7CFFD4', '#4CD4FF', '#B4FFE9'], kind: 4, size: [4, 7] }], up: -22 },
};
const SHOT_C = { galaxia: ['#4CD4FF', '#FFD23F'], forja: ['#FFD23F', '#FF8A3D'], hielo: ['#B9F3FF', '#FFFFFF'], fresa: ['#FF8FB8', '#FFD23F'], ambar: ['#FFD23F', '#FFFFFF'], espectro: ['#7CFFD4', '#4CD4FF'] };

export const aspectFxOf = (id) => costumeById(id)?.fx || null;

// ---------- Fundadores: Kromi Prototipo (boceto a lápiz) y Kromi Prisma 01 (obsidiana con corona) ----------
// Mismo pool de fx.js (sin basura por cuadro). Prototipo: trazos de grafito + motas de papel; Prisma 01:
// destellos oro/prisma que orbitan la corona y la base. Ambos con un estallido propio al hacer Dash y al disparar.
const GRAPHITE = ['#3A3848', '#55536A', '#232136'];
const PAPER = ['#FFF8E7', '#F3ECD8'];
const ROYAL = ['#FFD23F', '#FFE680', '#4CD4FF', '#7B5CFF'];
const isFounderFx = (id) => id === 'skin_proto' || id === 'skin_prisma01';

function founderAmbient(state, dt, x, y, r, id) {
  state.acc = (state.acc || 0) + dt * (id === 'skin_proto' ? 12 : 10);
  while (state.acc >= 1) {
    state.acc -= 1;
    if (id === 'skin_proto') {
      // trazos de grafito que «dibujan» el contorno y alguna mota de papel
      const a = rand(0, TAU), d = r * rand(0.85, 1.2);
      const tx = -Math.sin(a), ty = Math.cos(a);   // tangente: el trazo sigue el borde del boceto
      if (Math.random() < 0.75) emit(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.9, pick(GRAPHITE), { vx: tx * rand(14, 26), vy: ty * rand(14, 26) - 6, life: rand(0.5, 0.9), size: rand(8, 13), drag: 1.5, kind: 5 });
      else emit(x + Math.cos(a) * d, y + Math.sin(a) * d, pick(PAPER), { vx: rand(-10, 10), vy: rand(-22, -10), life: rand(0.7, 1.1), size: rand(3, 4.5), drag: 0.8, kind: 6 });
    } else {
      // destellos que orbitan: arriba (corona) o abajo (base), con velocidad tangencial
      const top = Math.random() < 0.6, cy = top ? y - r * 0.95 : y + r * 0.7, rr = r * (top ? 0.45 : 0.95);
      const a = rand(0, TAU), dir = top ? 1 : -1;
      emit(x + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.35, pick(ROYAL), {
        vx: -Math.sin(a) * rr * 2.2 * dir, vy: Math.cos(a) * rr * 0.8 * dir - 6,
        life: rand(0.5, 0.9), size: rand(2.5, 4.2), drag: 1.2, kind: Math.random() < 0.65 ? 1 : 4,
      });
    }
  }
}

// Cada cuadro del Dash (player.js): líneas de velocidad de cómic + papel, o estela real azul-oro con estrellas
export function founderDashFx(p, dt, id = shownCostume()) {
  if (!isFounderFx(id)) return;
  p._fdAcc = (p._fdAcc || 0) + dt * 70;
  while (p._fdAcc >= 1) {
    p._fdAcc -= 1;
    const nx = -p.dashY, ny = p.dashX, off = rand(-1, 1) * p.r;
    if (id === 'skin_proto') {
      if (Math.random() < 0.8) emit(p.x + nx * off - p.dashX * p.r * 0.6, p.y + ny * off - p.dashY * p.r * 0.6, pick(GRAPHITE), { vx: -p.dashX * rand(260, 380), vy: -p.dashY * rand(260, 380), life: rand(0.18, 0.3), size: rand(14, 24), drag: 6, kind: 5 });
      else emit(p.x + nx * off, p.y + ny * off, pick(PAPER), { vx: -p.dashX * rand(60, 120) + rand(-30, 30), vy: -p.dashY * rand(60, 120) + rand(-30, 30), life: rand(0.4, 0.7), size: rand(3, 5), drag: 3, kind: 6 });
    } else {
      emit(p.x + nx * off * 0.7, p.y + ny * off * 0.7, Math.random() < 0.5 ? '#4CD4FF' : '#7B5CFF', { vx: -p.dashX * rand(80, 140), vy: -p.dashY * rand(80, 140), life: rand(0.25, 0.4), size: rand(4, 6.5), drag: 5, kind: 4 });
      if (Math.random() < 0.45) emit(p.x + nx * off, p.y + ny * off, Math.random() < 0.7 ? '#FFD23F' : '#FFFFFF', { vx: -p.dashX * rand(40, 100) + rand(-40, 40), vy: -p.dashY * rand(40, 100) + rand(-40, 40), life: rand(0.3, 0.5), size: rand(4, 7), drag: 4, kind: 1 });
    }
  }
}

// Disparo: trazo entintado en la boca (Prototipo) o micro-destello oro/cian (Prisma 01)
function founderShotFx(p, ax, ay, id) {
  const mx = p.x + ax * p.r * 0.9, my = p.y - 0.28 * p.r + ay * p.r * 0.75;
  if (id === 'skin_proto') {
    emit(mx, my, '#232136', { vx: ax * 160, vy: ay * 160, life: 0.14, size: 11, drag: 9, kind: 5 });
    emit(mx, my, '#3A3848', { vx: ax * 110 - ay * 70, vy: ay * 110 + ax * 70, life: 0.12, size: 7, drag: 9, kind: 5 });
    emit(mx, my, '#3A3848', { vx: ax * 110 + ay * 70, vy: ay * 110 - ax * 70, life: 0.12, size: 7, drag: 9, kind: 5 });
  } else {
    emit(mx, my, '#FFD23F', { vx: ax * 50, vy: ay * 50, life: 0.2, size: 6, drag: 6, kind: 1 });
    emit(mx, my, '#4CD4FF', { vx: ax * 120 + rand(-30, 30), vy: ay * 120 + rand(-30, 30), life: 0.16, size: 3.5, drag: 6, kind: 1 });
  }
}

// Llamar cada cuadro: x, y = centro de Kromi, r = radio. state = { acc } (contador propio por instancia).
export function mythicAmbient(state, dt, x, y, r, id = shownCostume()) {
  if (isFounderFx(id)) { founderAmbient(state, dt, x, y, r, id); return; }
  const F = FX[aspectFxOf(id)];
  if (!F) return;
  state.acc = (state.acc || 0) + dt * F.rate;
  while (state.acc >= 1) {
    state.acc -= 1;
    const P = pick(F.parts);
    const a = rand(0, TAU), d = r * rand(0.5, 1.25);
    emit(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.85, pick(P.c), {
      vx: rand(-12, 12), vy: F.up * rand(0.6, 1.3), life: P.slow ? rand(0.9, 1.4) : rand(0.6, 1.1),
      size: rand(P.size[0], P.size[1]), drag: 0.6, kind: P.kind,
    });
  }
}

// Destello sutil en la boca al disparar (solo aspectos míticos)
export function mythicShotFx(p, ax, ay) {
  const id = shownCostume();
  if (isFounderFx(id)) { founderShotFx(p, ax, ay, id); return; }
  const C = SHOT_C[aspectFxOf(shownCostume())];
  if (!C) return;
  const mx = p.x + ax * p.r * 0.9, my = p.y - 0.28 * p.r + ay * p.r * 0.75;
  for (let i = 0; i < 3; i++) {
    emit(mx, my, C[i % C.length], { vx: ax * rand(60, 140) + rand(-40, 40), vy: ay * rand(60, 140) + rand(-40, 40), life: rand(0.18, 0.3), size: rand(3, 5), drag: 5, kind: i ? 1 : 4 });
  }
}
