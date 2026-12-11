// Máquina de estados de animación frame-by-frame de Kromi (atlas kromi-atlas.webp/json).
// Prioridad: hurt > rainbow > dash > attack > move > idle.
//  - hurt:    al recibir daño, 12 FPS, una vez.
//  - rainbow: durante el Rayo Arcoíris, 12 FPS: entra (1–2), mantiene el frame 3 en bucle mientras dura
//             el chorro y al terminar cierra con 4–5.
//  - dash:    Dash Cromático, 16 FPS, una vez completa.
//  - attack:  al disparar, 14 FPS; disparos seguidos vuelven al frame de escupir sin reiniciar la carga.
//  - move:    caminando, 11 FPS (más rápido en Deslizamiento y según la velocidad real).
//  - idle:    6 FPS con pausa natural (frame 1 quieto) entre ciclos de parpadeo.
// Sin asignaciones por frame: cada personaje guarda su propio objeto de estado.

export const ANIM = {
  idle: { fps: 6, n: 6 },
  move: { fps: 11, n: 6 },
  dash: { fps: 16, n: 6 },
  attack: { fps: 14, n: 6 },
  hurt: { fps: 12, n: 5 },
  rainbow: { fps: 12, n: 5, hold: 2 },   // índice del frame que se repite mientras dura el chorro
};
const ATTACK_REFIRE = 1;   // un disparo nuevo durante el ataque vuelve a este frame (boca lista)
const SPIT_FROM = 2;       // …si ya había pasado el escupitajo

export function makeAnim() {
  return { state: 'idle', f: 0, t: 0, st: 0, mc: 0, wait: 1, rbOut: false, hurtQ: false, dashQ: false, atkQ: false, moveBoost: 0 };
}

// st: segundos en el estado actual · mc: reloj del ciclo de caminar (ya escalado por Deslizamiento y
// velocidad). Ambos los usan los disfraces integrales (render/kromi.js), que tienen menos cuadros.
const set = (a, state, f = 0) => { a.st = 0; a.state = state; a.f = f; a.t = 0; a.rbOut = false; };

// in: { beam, moving, slide, speedK } — eventos: a.hurtQ / a.dashQ / a.atkQ (los consume)
export function animate(a, dt, inp) {
  // 1) Eventos (cada uno respeta la prioridad del estado actual)
  if (a.hurtQ) { a.hurtQ = false; set(a, 'hurt'); }
  if (a.dashQ) { a.dashQ = false; if (a.state !== 'hurt') set(a, 'dash'); }
  if (a.atkQ) {
    a.atkQ = false;
    if (a.state === 'attack') { if (a.f >= SPIT_FROM) { a.f = ATTACK_REFIRE; a.t = 0; } }
    else if (a.state === 'idle' || a.state === 'move') set(a, 'attack');
  }
  if (inp.beam && a.state !== 'hurt' && (a.state !== 'rainbow' || a.rbOut)) set(a, 'rainbow');

  // 2) Avance del estado actual
  const S = ANIM[a.state];
  let fps = S.fps;
  const mk = (inp.slide ? 1.35 : 1) * (inp.speedK || 1);
  if (a.state === 'move') { fps *= mk; a.mc += dt * mk; }
  a.st += dt;
  a.t += dt;
  const step = 1 / fps;
  while (a.t >= step) {
    a.t -= step;
    switch (a.state) {
      case 'idle':
        if (a.f === 0 && a.wait > 0) { a.wait -= step; break; }   // pausa natural con los ojos abiertos
        if (++a.f >= S.n) { a.f = 0; a.wait = 0.8 + Math.random() * 1.8; }
        break;
      case 'move':
        a.f = (a.f + 1) % S.n;
        break;
      case 'rainbow':
        if (!a.rbOut && !inp.beam) a.rbOut = true;               // el chorro terminó: cierre 4–5
        if (a.rbOut) { if (a.f < S.hold) a.f = S.hold; if (++a.f >= S.n) fallback(a, inp); }
        else if (a.f < S.hold) a.f++;                              // entrada; luego se queda en el 3
        break;
      default:                                                     // hurt, dash, attack: una vez
        if (++a.f >= S.n) fallback(a, inp);
    }
  }
  // 3) Estados base: idle ↔ move según el movimiento
  if (a.state === 'idle' && inp.moving) set(a, 'move', 0);
  else if (a.state === 'move' && !inp.moving) { set(a, 'idle', 0); a.wait = 0.4; }
}

// Al acabar una animación de una vez: vuelve al Rayo si sigue activo, si no a move/idle
function fallback(a, inp) {
  if (inp.beam) { set(a, 'rainbow', ANIM.rainbow.hold); return; }
  if (inp.moving) set(a, 'move', 0);
  else { set(a, 'idle', 0); a.wait = 0.5; }
}

// ======================= Enemigos (gotero, manchador, bruto, Tintero Mayor) =======================
// Los cuadros de ataque NO avanzan por reloj: salen del propio temporizador de la IA, así el golpe o
// el proyectil coinciden siempre con el frame 3 (índice 2):
//   aviso (tell)  → frames 1–2 según el progreso del aviso
//   golpe (goT)   → frame 3 (el disparo/impulso/impacto ocurre en el mismo instante en que aparece)
//   recuperación  → frame 4
// Prioridad: defeat > aturdido (hurt 2, mareo) > ataque > golpe recibido (hurt 1, 0,15 s) > move.
export const EANIM = {
  hurt: 0.15,                 // golpe recibido (no interrumpe un aviso de ataque)
  defeat: 0.45, fade: 0.2,    // salpicadura + charco, y luego se desvanece
  boss: { melt: 0.35, hold: 1.5, fade: 0.3 },   // Tintero: se derrite y deja el charquito con corona
};
export const enemyDieTime = (type) => (type === 'tintero' || type === 'reina' ? EANIM.boss.melt + EANIM.boss.hold + EANIM.boss.fade : EANIM.defeat + EANIM.fade);

export function makeEnemyAnim(a = {}) {
  return Object.assign(a, { state: 'move', f: 0, mt: Math.random() * 4, hurtT: 0, alpha: 1 });
}

const pose = (a, state, f, alpha = 1) => { a.state = state; a.f = f; a.alpha = alpha; };
const tellFrame = (left, dur) => ((dur > 0 ? 1 - left / dur : 1) < 0.5 ? 0 : 1);

// e: enemigo de enemies.js (usa e.an). kingTell: duración del aviso de la onda del Bruto Rey.
export function animateEnemy(e, dt, kingTell = 1) {
  const a = e.an;
  a.hurtT = Math.max(0, a.hurtT - dt);
  // Reloj del ciclo move: 8–10 FPS según la velocidad real (más lento casi quieto: "respira")
  const k = Math.min(1.3, Math.max(0.35, Math.hypot(e.vx, e.vy) / (e.T.speed || 1)));
  const dash = e.bs === 'dash';
  a.mt += dt * (dash ? 16 : (8 + 2 * Math.min(1, k)) * k);
  const loop = (a.mt | 0) % 4;

  if (!e.alive) {                                    // defeat: últimos 2 cuadros y desvanecido
    const total = enemyDieTime(e.type), el = total - e.dieT;
    if (e.type === 'tintero' || e.type === 'reina') {
      const B = EANIM.boss;
      pose(a, 'defeat', el < B.melt ? 0 : 1, el > B.melt + B.hold ? Math.max(0, 1 - (el - B.melt - B.hold) / B.fade) : 1);
    } else pose(a, 'defeat', el < EANIM.defeat / 2 ? 0 : 1, el > EANIM.defeat ? Math.max(0, 1 - (el - EANIM.defeat) / EANIM.fade) : 1);
    return;
  }
  if (e.type === 'tintero') { bossPose(e, a, loop); return; }
  if (e.type === 'reina') { queenPose(e, a, loop); return; }
  if (e.stun > 0) return pose(a, 'hurt', 1);
  if (e.tell > 0) return pose(a, 'attack', tellFrame(e.tell, e.tellDur));
  if (e.kingTell > 0) return pose(a, 'attack', tellFrame(e.kingTell, kingTell));
  if (e.goT > 0) return pose(a, 'attack', 2);
  if (e.recT > 0) return pose(a, 'attack', 3);
  if (a.hurtT > 0) return pose(a, 'hurt', 0);
  pose(a, 'move', loop);
}

// Tintero Mayor: estados de boss.js → filas move / slam / barrage / hurt
function bossPose(e, a, loop) {
  switch (e.bs) {
    case 'intro': case 'roar': return pose(a, 'barrage', 2);                 // rugido
    case 'slamTell': return pose(a, 'slam', 0);                              // se agacha
    case 'slamAir': return pose(a, 'slam', 1);                               // salto con los brazos arriba
    case 'dashTell': return pose(a, 'slam', 0);
    case 'dash': return pose(a, 'move', loop);                               // carrera a 16 FPS
    case 'burstTell': return pose(a, 'barrage', tellFrame(e.bt, e.burstTellDur));
    case 'burst': return pose(a, 'barrage', 2);                              // escupe (los 3 proyectiles)
    case 'recover':
      if (e.slamHit > 0) return pose(a, 'slam', 2);                          // impacto: frame 3 al aterrizar
      if (e.dazed) return pose(a, 'hurt', 1);                                // chocó contra el muro
      return pose(a, 'slam', 3);
  }
  if (e.burstRec > 0) return pose(a, 'barrage', 3);
  if (a.hurtT > 0) return pose(a, 'hurt', 0);
  pose(a, 'move', loop);
}

// Reina de Cristal: estados de queen.js → filas move / beam / nova / hurt
//  beam: 1 brazos arriba (carga) · 2 apunta · 3 dispara · 4 cierre — nova: 1 se encoge · 2 estalla · 3–4 cierre
function queenPose(e, a, loop) {
  switch (e.bs) {
    case 'intro': case 'roar': return pose(a, 'nova', 2);
    case 'beamTell': return pose(a, 'beam', e.bt > e.tellDur * 0.5 ? 0 : 1);
    case 'beam': return pose(a, 'beam', 2);
    case 'novaTell': return pose(a, 'nova', 0);
    case 'nova': return pose(a, 'nova', 1);
    case 'fanTell': return pose(a, 'beam', 1);
    case 'recover': return pose(a, e.rec === 'nova' ? 'nova' : 'beam', 3);
  }
  if (a.hurtT > 0) return pose(a, 'hurt', 0);
  pose(a, 'move', loop);
}
