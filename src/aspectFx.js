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

// Llamar cada cuadro: x, y = centro de Kromi, r = radio. state = { acc } (contador propio por instancia).
export function mythicAmbient(state, dt, x, y, r, id = shownCostume()) {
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
  const C = SHOT_C[aspectFxOf(shownCostume())];
  if (!C) return;
  const mx = p.x + ax * p.r * 0.9, my = p.y - 0.28 * p.r + ay * p.r * 0.75;
  for (let i = 0; i < 3; i++) {
    emit(mx, my, C[i % C.length], { vx: ax * rand(60, 140) + rand(-40, 40), vy: ay * rand(60, 140) + rand(-40, 40), life: rand(0.18, 0.3), size: rand(3, 5), drag: 5, kind: i ? 1 : 4 });
  }
}
