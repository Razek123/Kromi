// Anti-derretido de jefes (Parche de Balance Beta) — módulo aparte para fusionarlo fácil con v1.
//  · Muros de fase: la vida se detiene EXACTO en el umbral; el daño sobrante se descarta y,
//    mientras la transición está pendiente, el jefe no recibe daño (la fase salta de inmediato).
//  · Rayo Arcoíris vs jefes: ×0,42 y tope del 11 % de la vida máx. por activación completa.
//  · Lienzo Cero: tope suave de DPS (rendimientos decrecientes sobre el 8 % de vida en 1 s, fuera del aturdido).
import { TINTERO } from './data/bosses.js';
import { LORD } from './data/fortress.js';
import { LIENZO_CERO } from './data/lienzoCero.js';
import { beam } from './projectiles.js';

export const GATES = {
  beamMul: 0.42,      // resistencia de jefes al Rayo
  beamCap: 0.11,      // % de vida máx. por activación completa del Rayo
  dpsWin: 1,          // ventana (s) del tope suave del Lienzo
  dpsFrac: 0.08,      // daño libre por ventana
  dpsSoft: 0.3,       // el exceso entra al 30 %
};

// Fracción de vida de la PRÓXIMA fase (null = sin muro pendiente)
function nextGate(t) {
  switch (t.type) {
    case 'tintero': return t.p2 ? null : TINTERO.ai.p2At;
    case 'reina': return t.p2 ? null : 0.5;
    case 'lord_monocromo': return t.phase === 1 ? LORD.ai.p2 : t.phase === 2 ? LORD.ai.p3 : null;
    case 'lienzo_cero': return LIENZO_CERO.phases[t.phase]?.at ?? null;
    default: return null;
  }
}

function now() { return performance.now() / 1000; }

// Se llama justo antes de restar la vida. Devuelve el daño final (puede ser 0).
export function bossGate(t, amt, o) {
  if (!t.T.boss || amt <= 0) return amt;
  if (o.beam) {
    amt *= GATES.beamMul;
    if (t.beamId !== beam.id) { t.beamId = beam.id; t.beamAcc = 0; }
    amt = Math.max(0, Math.min(amt, t.max * GATES.beamCap - t.beamAcc));
    t.beamAcc += amt;
  }
  if (t.lz && !(t.stunT > 0)) {
    const tn = now();
    if (!t.dpsT0 || tn - t.dpsT0 > GATES.dpsWin) { t.dpsT0 = tn; t.dpsAcc = 0; }
    const free = Math.max(0, t.max * GATES.dpsFrac - t.dpsAcc);
    if (amt > free) amt = free + (amt - free) * GATES.dpsSoft;
    t.dpsAcc += amt;
  }
  const g = nextGate(t);
  if (g != null) {
    const floor = g * t.max;
    if (t.hp <= floor) return 0;               // transición pendiente: el exceso se descarta
    amt = Math.min(amt, t.hp - floor);         // se queda EXACTO en el umbral
  }
  return amt;
}
