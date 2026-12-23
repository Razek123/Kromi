// Máquina de estados de animación frame-by-frame de Kromi (atlas kromi-atlas.webp/json y los 14 aspectos).
// Prioridad: hurt > rainbow > dash > attack > move > idle.
// v1.0 · Opción A — de vuelta al ciclo clásico ágil (idle ×3 · move ×3 · dash ×2 · attack · hurt · rainbow):
//  - hurt:    al recibir daño, 12 FPS, una vez.
//  - rainbow: Ulti. Con el atlas de boca limpia (kromi-fluid-atlas → inhale/mouth): inhala 140 ms y mantiene
//             la boca abierta sin rayo mientras dura el chorro (el rayo es solo el VFX). Sin él, los cuadros
//             antiguos (entra 1–2, mantiene el 3 y cierra con 4–5).
//  - dash:    Dash Cromático, 16 FPS, una vez completa.
//  - attack:  disparo: el cuadro limpio de cachetes inflados (kromi-shoot-puff / columna 8 de las Formas
//             Míticas) se sostiene PUFF s; cada disparo nuevo lo reinicia (micro-squash en render/kromi.js).
//  - move:    caminando, 11 FPS escalados con la velocidad real (y Deslizamiento).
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
export const FLUID = { inhale: 0.14 };   // anticipación de la Ulti (el rayo sale al terminar: player.js)
export const PUFF = 0.17;                // cuadro de disparo sostenido (s)
export const PUFF_SQUASH = 0.08;         // micro-squash al escupir (s)

export function makeAnim() {
  return { state: 'idle', f: 0, t: 0, st: 0, mc: 0, wait: 1, rbOut: false, hurtQ: false, dashQ: false, atkQ: false, moveBoost: 0 };
}

// st: segundos en el estado actual · mc: reloj del ciclo de caminar (escalado por Deslizamiento y velocidad).
// Ambos los usan los disfraces integrales (render/kromi.js).
const set = (a, state, f = 0) => { a.st = 0; a.state = state; a.f = f; a.t = 0; a.rbOut = false; };

// in: { beam, moving, slide, speedK, fluid } — eventos: a.hurtQ / a.dashQ / a.atkQ (los consume)
// beam = Ulti en curso (inhalar + chorro). fluid = hay cuadros limpios de boca abierta para la Ulti.
export function animate(a, dt, inp) {
  // 1) Eventos (cada uno respeta la prioridad del estado actual)
  if (a.hurtQ) { a.hurtQ = false; set(a, 'hurt'); }
  if (a.dashQ) { a.dashQ = false; if (a.state !== 'hurt') set(a, 'dash'); }
  if (a.atkQ) {
    a.atkQ = false;
    if (a.state === 'attack') { a.st = 0; a.t = 0; }                  // disparo continuo: cachetes inflados
    else if (a.state === 'idle' || a.state === 'move') set(a, 'attack');
  }
  if (inp.beam && a.state !== 'hurt' && (a.state !== 'rainbow' || a.rbOut)) set(a, 'rainbow');

  a.st += dt;
  const mk = (inp.slide ? 1.35 : 1) * (inp.speedK || 1);
  // 2a) Estados por tiempo
  if (a.state === 'attack') {
    if (inp.moving) a.mc += dt * mk;
    if (a.st >= PUFF) fallback(a, inp);
    return;
  }
  if (a.state === 'rainbow' && inp.fluid) {
    if (!inp.beam) { if (!a.rbOut) { a.rbOut = true; a.t = 0; } a.t += dt; if (a.t >= 0.08) fallback(a, inp); }
    return;
  }
  // 2b) Avance del estado actual
  const S = ANIM[a.state];
  let fps = S.fps;
  if (a.state === 'move') { fps *= mk; a.mc += dt * mk; }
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
      default:                                                     // hurt, dash: una vez
        if (++a.f >= S.n) fallback(a, inp);
    }
  }
  // 3) Estados base: idle ↔ move según el movimiento
  if (a.state === 'idle' && inp.moving) set(a, 'move', 0);
  else if (a.state === 'move' && !inp.moving) { set(a, 'idle', 0); a.wait = 0.4; }
}

// Al acabar una animación de una vez: vuelve al Rayo si sigue activo, si no a move/idle
function fallback(a, inp) {
  if (inp.beam) { set(a, 'rainbow', ANIM.rainbow.hold); a.st = FLUID.inhale; return; }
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
const BOSSY = new Set(['tintero', 'reina', 'lord_monocromo', 'centinela', 'lienzo_cero', 'espectro_espejismo']);
export const enemyDieTime = (type) => (BOSSY.has(type) ? EANIM.boss.melt + EANIM.boss.hold + EANIM.boss.fade : EANIM.defeat + EANIM.fade);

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
    if (BOSSY.has(e.type)) {
      const B = EANIM.boss;
      pose(a, 'defeat', el < B.melt ? 0 : 1, el > B.melt + B.hold ? Math.max(0, 1 - (el - B.melt - B.hold) / B.fade) : 1);
    } else pose(a, 'defeat', el < EANIM.defeat / 2 ? 0 : 1, el > EANIM.defeat ? Math.max(0, 1 - (el - EANIM.defeat) / EANIM.fade) : 1);
    return;
  }
  if (e.lz) return;   // Lienzo Cero elige su cuadro en bosses/lienzoCero.js
  if (e.type === 'tintero') { bossPose(e, a, loop); return; }
  if (e.type === 'reina') { queenPose(e, a, loop); return; }
  if (e.type === 'lord_monocromo') { lordPose(e, a, loop); return; }
  if (e.T.w3) { w3Pose(e, a, loop); return; }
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
    case 'stunned': return pose(a, 'hurt', 1);                               // Postura rota: mareado
    case 'vacuum': return pose(a, 'barrage', 2);                             // Aspiradora de Tinta (boca abierta)
    case 'rainTell': return pose(a, 'barrage', 1);
    case 'burstTell': return pose(a, 'barrage', tellFrame(e.bt, e.burstTellDur));
    case 'burst': case 'spiral': return pose(a, 'barrage', 2);              // escupe (ráfaga / espiral)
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
    case 'stunned': return pose(a, 'hurt', 0);                               // Postura rota
    case 'bounceTell': case 'sweepTell': case 'wallTell': return pose(a, 'beam', 1);
    case 'bounce': case 'sweep': return pose(a, 'beam', 2);
    case 'mirrorTell': return pose(a, 'nova', 0);
  }
  if (a.hurtT > 0) return pose(a, 'hurt', 0);
  pose(a, 'move', loop);
}

// Mundo 3 (world3-atlas): Escudero, Tejedor, Cazador y Centinela (estados de fortressFoes.js)
// filas: move (2) · telegraph · attack · special · hurt · defeat
function w3Pose(e, a, loop) {
  if (e.stun > 0) return pose(a, 'hurt', 0);
  switch (e.bs) {
    case 'tell': case 'mark': return pose(a, 'telegraph', 0);
    case 'quakeTell': case 'retreat': return pose(a, 'special', 0);
    case 'charge': case 'fire': case 'shot': return pose(a, 'attack', 0);
    case 'rec': return pose(a, e.T.charge && !e.guardUp ? 'hurt' : 'special', 0);
  }
  if (a.hurtT > 0) return pose(a, 'hurt', 0);
  pose(a, 'move', loop & 1);
}

// Lord Monocromo (estados de monocromo.js): hover (2) · hammer_windup · hammer_slam · dash · barrier ·
// stunned · spear_summon · golden_forge · phase3_cracked · defeat
function lordPose(e, a, loop) {
  switch (e.bs) {
    case 'intro': case 'roar': return pose(a, 'golden_forge', 0);
    case 'hammerTell': return pose(a, 'hammer_windup', 0);
    case 'hammerAir': return pose(a, e.zv > 0 ? 'hammer_windup' : 'hammer_slam', 0);
    case 'hammerSlam': return pose(a, 'hammer_slam', 0);
    case 'spearTell': case 'spears': case 'summon': return pose(a, 'spear_summon', 0);
    case 'forge': case 'collapse': case 'spiral': return pose(a, 'golden_forge', 0);
    case 'theftTell': return pose(a, 'barrier', 0);
    case 'dashTell': case 'dash': return pose(a, 'dash', 0);
    case 'stunned': return pose(a, 'stunned', 0);
  }
  if (e.theft && e.tshieldHit > 0.2) return pose(a, 'barrier', 0);
  if (a.hurtT > 0 && e.phase < 3) return pose(a, 'hurt', 0);
  if (e.phase === 3) return pose(a, 'phase3_cracked', 0);
  pose(a, 'move', loop & 1);
}
