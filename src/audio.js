// Audio arcade procedural con Web Audio API (cero archivos). Sonidos cortos, limpios y alegres.
// El AudioContext nace en el primer toque (requisito de iOS Safari / Android Chrome).
// Cada sonido crea nodos efímeros que se desconectan solos; un tope de voces evita saturar.

let ctx = null, master = null, sfx = null, musicBus = null, noiseBuf = null;
let sfxOn = true, musicOn = true, paused = false, hidden = false;
let voices = 0;
const MAX_VOICES = 28;
const lastAt = {};               // anti-metralleta por tipo de sonido
const SFX_VOL = 0.9, MUSIC_VOL = 0.42, PAUSE_DUCK = 0.25;
const startHooks = [];           // music.js arranca cuando el audio despierta (primer toque)

// Pentatónica mayor (semitonos) para el combo de cristales
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];
let combo = 0, comboT = 0;

const hz = (semi, base = 523.25) => base * Math.pow(2, semi / 12);

// o: { sfx, music } (preferencias guardadas)
export function initAudio(o = {}) {
  sfxOn = o.sfx !== false; musicOn = o.music !== false;
  const unlock = () => {
    if (!ctx) create();
    if (!ctx) return;
    if (ctx.state !== 'running' && !hidden) ctx.resume();
    // iOS: un buffer silencioso dentro del gesto termina de "despertar" la salida
    const b = ctx.createBufferSource();
    b.buffer = ctx.createBuffer(1, 1, 22050);
    b.connect(ctx.destination);
    b.start(0);
    if (ctx.state === 'running') {
      removeEventListener('pointerdown', unlock, true);
      removeEventListener('touchend', unlock, true);
      removeEventListener('keydown', unlock, true);
      while (startHooks.length) startHooks.shift()(ctx);
    } else ctx.addEventListener?.('statechange', () => { if (ctx.state === 'running') while (startHooks.length) startHooks.shift()(ctx); }, { once: true });
  };
  addEventListener('pointerdown', unlock, true);
  addEventListener('touchend', unlock, true);
  addEventListener('keydown', unlock, true);
  // Segundo plano: la música se apaga suave (0,3 s) y luego se suspende todo (batería)
  let susp = 0;
  document.addEventListener('visibilitychange', () => {
    hidden = document.hidden;
    if (!ctx) return;
    clearTimeout(susp);
    if (hidden) { applyLevels(0.1); susp = setTimeout(() => { if (document.hidden) ctx.suspend(); }, 350); }
    else { ctx.resume(); applyLevels(0.12); }
  });
}
export const onAudioStart = (fn) => { if (ctx && ctx.state === 'running') fn(ctx); else startHooks.push(fn); };
export const audioCtx = () => ctx;
export const musicOut = () => musicBus;
export const noiseBuffer = () => noiseBuf;

function create() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  // Compresor suave en la salida de efectos: nada estridente aunque se apilen sonidos
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 4;
  comp.attack.value = 0.004; comp.release.value = 0.18;
  master = ctx.createGain();
  master.gain.value = 0.8;
  sfx = ctx.createGain();
  musicBus = ctx.createGain();      // música (BGM): bus propio, independiente de los efectos
  sfx.connect(comp); comp.connect(master); musicBus.connect(master); master.connect(ctx.destination);
  sfx.gain.value = 0; musicBus.gain.value = 0;
  applyLevels(0.05);
  // Ruido blanco precalculado (splats, chispas, percusión de la música)
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}

// Niveles de los dos buses según preferencias, pausa (la música se atenúa, los efectos callan) y
// segundo plano (todo a 0). tc: constante de tiempo del fundido.
function applyLevels(tc) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const s = sfxOn && !paused && !hidden ? SFX_VOL : 0;
  const m = musicOn && !hidden ? MUSIC_VOL * (paused ? PAUSE_DUCK : 1) : 0;
  sfx.gain.setTargetAtTime(s, t, tc);
  musicBus.gain.setTargetAtTime(m, t, tc * 2);
}

export function setSfxOn(on) { sfxOn = on; applyLevels(0.03); }
export function setMusicOn(on) { musicOn = on; applyLevels(0.1); }
export const isSfxOn = () => sfxOn;
export const isMusicOn = () => musicOn;

// Pausa del juego: la música baja al 25 % y los efectos (el rayo incluido) callan, con fundido suave
export function setAudioPaused(p) {
  paused = p;
  applyLevels(0.12);
}

const ready = () => ctx && ctx.state === 'running' && sfxOn && !paused && voices < MAX_VOICES;
function gate(key, minGap) {
  const t = ctx.currentTime;
  if (lastAt[key] !== undefined && t - lastAt[key] < minGap) return false;
  lastAt[key] = t;
  return true;
}

// Oscilador con barrido de tono y envolvente percusiva. Devuelve el osc (por si se quiere modular).
function tone({ type = 'sine', f0, f1 = f0, at = 0, dur = 0.12, vol = 0.3, attack = 0.005, curve = 'exp', filter, q = 1, dest = sfx }) {
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) {
    if (curve === 'exp') o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    else o.frequency.linearRampToValueAtTime(f1, t + dur);
  }
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let node = o;
  if (filter) {
    const f = ctx.createBiquadFilter();
    f.type = filter.type || 'lowpass'; f.frequency.value = filter.f; f.Q.value = q;
    o.connect(f); node = f;
  }
  node.connect(g); g.connect(dest);
  voices++;
  o.onended = () => { voices--; o.disconnect(); g.disconnect(); if (node !== o) node.disconnect(); };
  o.start(t); o.stop(t + dur + 0.02);
  return o;
}

// Ráfaga de ruido filtrado (splat, chispa).
function noise({ at = 0, dur = 0.1, vol = 0.2, type = 'bandpass', f0 = 1200, f1 = f0, q = 1.2 }) {
  const t = ctx.currentTime + at;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf;
  f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(sfx);
  voices++;
  s.onended = () => { voices--; s.disconnect(); f.disconnect(); g.disconnect(); };
  s.start(t, Math.random() * 0.3); s.stop(t + dur + 0.02);
}

// ---------- Sonidos del juego ----------

// Recolección de cristal: marimba que sube en la pentatónica si encadenas recogidas.
export function sfxCrystal() {
  if (!ready()) return;
  const now = ctx.currentTime;
  combo = now - comboT < 1.2 ? Math.min(combo + 1, PENTA.length - 1) : 0;
  comboT = now;
  const f = hz(PENTA[combo]);
  tone({ type: 'sine', f0: f * 1.02, f1: f, dur: 0.32, vol: 0.32, attack: 0.003 });
  tone({ type: 'sine', f0: f * 3.98, dur: 0.07, vol: 0.09, attack: 0.002 });         // golpe de mazo
  tone({ type: 'triangle', f0: f * 2, dur: 0.16, vol: 0.06, attack: 0.003 });
}

// Disparo: bloop gelatinoso distinto por color.
export function sfxShot(type) {
  if (!ready() || !gate('shot', type === 'cyan' ? 0.07 : 0.04)) return;
  const j = 1 + (Math.random() - 0.5) * 0.06;  // leve variación: no suena robótico
  switch (type) {
    case 'red':   // grave y cálido
      tone({ type: 'triangle', f0: 260 * j, f1: 120 * j, dur: 0.17, vol: 0.32, filter: { f: 900 } });
      tone({ type: 'sine', f0: 140 * j, f1: 70 * j, dur: 0.2, vol: 0.28 });
      noise({ dur: 0.07, vol: 0.06, type: 'lowpass', f0: 700, f1: 300 });
      break;
    case 'cyan':  // burbujeante
      tone({ type: 'sine', f0: 620 * j, f1: 1500 * j, dur: 0.07, vol: 0.16 });
      tone({ type: 'sine', f0: 900 * j, f1: 1900 * j, at: 0.035, dur: 0.05, vol: 0.08 });
      break;
    case 'gold':  // chispa aguda
      tone({ type: 'triangle', f0: 1700 * j, f1: 2500 * j, dur: 0.07, vol: 0.12 });
      tone({ type: 'sine', f0: 3300 * j, dur: 0.05, vol: 0.05, at: 0.02 });
      noise({ dur: 0.05, vol: 0.05, type: 'highpass', f0: 5000 });
      break;
    case 'violet':   // cristalino y cortante
      tone({ type: 'triangle', f0: 1200 * j, f1: 700 * j, dur: 0.09, vol: 0.13 });
      tone({ type: 'sine', f0: 2400 * j, f1: 2600 * j, dur: 0.08, vol: 0.06, at: 0.01 });
      break;
    case 'emerald':  // gloop ácido
      tone({ type: 'sine', f0: 300 * j, f1: 160 * j, dur: 0.14, vol: 0.24 });
      noise({ dur: 0.12, vol: 0.07, type: 'bandpass', f0: 1800, f1: 900, q: 2 });
      break;
    default:      // menta: bloop básico
      tone({ type: 'sine', f0: 380 * j, f1: 820 * j, dur: 0.09, vol: 0.2 });
      tone({ type: 'sine', f0: 190 * j, f1: 260 * j, dur: 0.06, vol: 0.1 });
  }
}

// Impacto en enemigo: splat elástico.
export function sfxHit() {
  if (!ready() || !gate('hit', 0.045)) return;
  noise({ dur: 0.09, vol: 0.16, f0: 1600, f1: 350, q: 1.4 });
  tone({ type: 'sine', f0: 320, f1: 150, dur: 0.09, vol: 0.14 });
}

// Enemigo derrotado: splat grande + pop.
export function sfxKill(big = false) {
  if (!ready() || !gate('kill', 0.05)) return;
  noise({ dur: big ? 0.22 : 0.15, vol: 0.22, f0: big ? 900 : 1400, f1: 200, q: 1 });
  tone({ type: 'sine', f0: big ? 160 : 230, f1: big ? 60 : 90, dur: big ? 0.25 : 0.16, vol: 0.24 });
  tone({ type: 'sine', f0: 600, f1: 1250, at: 0.06, dur: 0.07, vol: 0.18 });       // pop
}

// Daño a Kromi: rebote descendente breve (suave).
export function sfxHurt() {
  if (!ready() || !gate('hurt', 0.12)) return;
  const o = tone({ type: 'triangle', f0: 560, f1: 170, dur: 0.24, vol: 0.24, filter: { f: 1800 } });
  // "boing": vibrato rápido sobre el barrido
  const lfo = ctx.createOscillator(), lg = ctx.createGain();
  lfo.frequency.value = 22; lg.gain.value = 26;
  lfo.connect(lg); lg.connect(o.frequency);
  lfo.start(); lfo.stop(ctx.currentTime + 0.26);
  lfo.onended = () => { lfo.disconnect(); lg.disconnect(); };
  tone({ type: 'sine', f0: 140, f1: 80, dur: 0.12, vol: 0.16 });
}

// Kromi se derrama (derrota / caída en el mundo).
export function sfxDeath() {
  if (!ready()) return;
  [660, 520, 400, 300].forEach((f, i) => tone({ type: 'triangle', f0: f, f1: f * 0.9, at: i * 0.11, dur: 0.16, vol: 0.18, filter: { f: 1600 } }));
  noise({ at: 0.05, dur: 0.3, vol: 0.12, f0: 900, f1: 150 });
}

// Moneda de Esencia: tintineo cortito.
export function sfxCoin() {
  if (!ready() || !gate('coin', 0.035)) return;
  const f = 1320 * (1 + (Math.random() - 0.5) * 0.04);
  tone({ type: 'sine', f0: f, dur: 0.06, vol: 0.09 });
  tone({ type: 'sine', f0: f * 1.335, at: 0.045, dur: 0.11, vol: 0.09 });
}

// Fanfarria de 4 notas ascendentes (victoria de Grieta / compra en tienda).
export function sfxFanfare(big = false) {
  if (!ready()) return;
  const notes = [0, 4, 7, 12];
  const step = big ? 0.12 : 0.085;
  notes.forEach((s, i) => {
    const last = i === notes.length - 1, f = hz(s);
    const dur = last ? (big ? 0.6 : 0.36) : step * 1.4;
    tone({ type: 'square', f0: f, at: i * step, dur, vol: 0.07, filter: { f: 2400 } });
    tone({ type: 'triangle', f0: f, at: i * step, dur, vol: 0.16 });
    if (last) tone({ type: 'sine', f0: f * 2, at: i * step + 0.02, dur: dur * 0.8, vol: 0.06 });
  });
  if (big) [7, 12].forEach((s) => tone({ type: 'triangle', f0: hz(s, 261.63), at: 3 * step, dur: 0.7, vol: 0.1 }));
}

// Fragmento de Memoria: arpegio brillante de campanitas.
export function sfxFragment() {
  if (!ready()) return;
  [12, 16, 19, 24, 28].forEach((s, i) => {
    tone({ type: 'sine', f0: hz(s), at: i * 0.07, dur: 0.5, vol: 0.1, attack: 0.004 });
    tone({ type: 'sine', f0: hz(s) * 3.01, at: i * 0.07, dur: 0.12, vol: 0.025 });
  });
}

// Sello ARKADEN GAMES (splash): acorde de quinta y novena que se abre en campanitas, muy corto.
// Solo suena si el audio ya estaba desbloqueado (no se fuerza ningún desbloqueo).
export function sfxStudio() {
  if (!ready() || !gate('studio', 1)) return;
  [0, 7, 14].forEach((s, i) => tone({ type: 'triangle', f0: hz(s, 196), at: i * 0.05, dur: 0.9, vol: 0.09, attack: 0.02 }));
  [19, 24, 28, 31].forEach((s, i) => {
    tone({ type: 'sine', f0: hz(s, 196), at: 0.22 + i * 0.075, dur: 0.6, vol: 0.07, attack: 0.004 });
    tone({ type: 'sine', f0: hz(s, 196) * 3.01, at: 0.22 + i * 0.075, dur: 0.14, vol: 0.018 });
  });
}

// Evolución de carta: barrido ascendente + acorde mayor brillante con campanas (épico, ~1 s).
export function sfxEvolution() {
  if (!ready() || !gate('evo', 0.5)) return;
  tone({ type: 'sawtooth', f0: 180, f1: 1400, dur: 0.45, vol: 0.05, filter: { f: 2200 } });
  [0, 4, 7, 12].forEach((s, i) => {
    tone({ type: 'triangle', f0: hz(s), at: 0.3 + i * 0.06, dur: 0.9, vol: 0.12 });
    tone({ type: 'square', f0: hz(s), at: 0.3 + i * 0.06, dur: 0.5, vol: 0.035, filter: { f: 2600 } });
  });
  [24, 28, 31, 36].forEach((s, i) => tone({ type: 'sine', f0: hz(s), at: 0.55 + i * 0.07, dur: 0.5, vol: 0.06 }));
  noise({ at: 0.3, dur: 0.5, vol: 0.06, type: 'highpass', f0: 5000, f1: 9000 });
}

// Compañero del Santuario: "pip" alegre con tono propio por personaje (0..3).
export function sfxBuddy(k = 0) {
  if (!ready() || !gate('buddy', 0.08)) return;
  const b = [0, 5, 9, 14][k % 4];
  tone({ type: 'sine', f0: hz(b + 12) * 0.8, f1: hz(b + 12), dur: 0.12, vol: 0.13 });
  tone({ type: 'triangle', f0: hz(b + 19), at: 0.08, dur: 0.16, vol: 0.08 });
}

// Kromi feliz en el Santuario: "boing" ascendente + arpegio corto.
export function sfxJoy() {
  if (!ready() || !gate('joy', 0.12)) return;
  tone({ type: 'sine', f0: 380, f1: 900, dur: 0.16, vol: 0.16 });
  [12, 16, 19].forEach((s, i) => tone({ type: 'triangle', f0: hz(s), at: 0.09 + i * 0.06, dur: 0.18, vol: 0.1 }));
}

// Botones de interfaz.
export function sfxTap() {
  if (!ready() || !gate('tap', 0.04)) return;
  tone({ type: 'sine', f0: 700, f1: 1000, dur: 0.05, vol: 0.12 });
}
export function sfxDeny() {
  if (!ready() || !gate('deny', 0.15)) return;
  tone({ type: 'square', f0: 180, dur: 0.07, vol: 0.06, filter: { f: 700 } });
  tone({ type: 'square', f0: 150, at: 0.09, dur: 0.1, vol: 0.06, filter: { f: 700 } });
}

// ---------- Rayo Arcoíris: acorde prismático sostenido con modulación suave ----------
let beamV = null;
export function beamSound(on) {
  if (on) {
    if (beamV || !ready()) return;
    const t = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(0.16, t + 0.08);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 2600; lp.Q.value = 3;
    lp.connect(out); out.connect(sfx);
    // Vibrato (cents) y barrido del filtro → brillo "prismático" que respira
    const vib = ctx.createOscillator(), vibG = ctx.createGain();
    vib.frequency.value = 5.5; vibG.gain.value = 9;
    const sweep = ctx.createOscillator(), sweepG = ctx.createGain();
    sweep.frequency.value = 0.9; sweepG.gain.value = 1300;
    vib.connect(vibG); sweep.connect(sweepG); sweepG.connect(lp.frequency);
    const oscs = [0, 4, 7, 11, 14].map((s, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = i % 2 ? 'sine' : 'triangle';
      o.frequency.value = hz(s);
      o.detune.value = (i - 2) * 4;
      vibG.connect(o.detune);
      g.gain.value = i === 0 ? 0.32 : 0.2;
      o.connect(g); g.connect(lp);
      o.start(t);
      return { o, g };
    });
    // Brillo agudo: arpegio rápido sobre el acorde
    const arp = ctx.createOscillator(), arpG = ctx.createGain();
    arp.type = 'sine'; arpG.gain.value = 0.06;
    const seq = [24, 28, 31, 35, 31, 28];
    for (let i = 0; i < 80; i++) arp.frequency.setValueAtTime(hz(seq[i % seq.length]), t + i * 0.07);
    arp.connect(arpG); arpG.connect(out);
    arp.start(t); vib.start(t); sweep.start(t);
    voices += 3;
    beamV = { out, lp, vib, vibG, sweep, sweepG, oscs, arp, arpG };
  } else if (beamV) {
    const v = beamV; beamV = null;
    const t = ctx.currentTime;
    v.out.gain.cancelScheduledValues(t);
    v.out.gain.setValueAtTime(Math.max(0.0001, v.out.gain.value), t);
    v.out.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    const end = t + 0.32;
    for (const { o } of v.oscs) o.stop(end);
    v.arp.stop(end); v.vib.stop(end); v.sweep.stop(end);
    v.arp.onended = () => {
      voices -= 3;
      for (const { o, g } of v.oscs) { o.disconnect(); g.disconnect(); }
      for (const n of [v.arp, v.arpG, v.vib, v.vibG, v.sweep, v.sweepG, v.lp, v.out]) n.disconnect();
    };
  }
}

// ---------- Sprint 4: puzles, jefe y dash ----------

// Golpe correcto a un puzle: tono que sube con el progreso.
export function sfxPuzzleHit(prog = 0) {
  if (!ready() || !gate('pz', 0.07)) return;
  const f = hz(Math.round(prog * 12), 392);
  tone({ type: 'triangle', f0: f, dur: 0.12, vol: 0.14 });
  noise({ dur: 0.05, vol: 0.06, f0: 2400, q: 2 });
}
// Color equivocado: "bonk" grave y apagado.
export function sfxWrong() {
  if (!ready() || !gate('wrong', 0.25)) return;
  tone({ type: 'square', f0: 140, f1: 95, dur: 0.16, vol: 0.08, filter: { f: 520 } });
  noise({ dur: 0.07, vol: 0.08, type: 'lowpass', f0: 600 });
}
// Cofre: tapa + arpegio brillante.
export function sfxChest() {
  if (!ready()) return;
  noise({ dur: 0.12, vol: 0.14, f0: 900, f1: 300 });
  [0, 4, 7, 12, 16].forEach((s, i) => tone({ type: 'sine', f0: hz(s, 784), at: 0.08 + i * 0.06, dur: 0.22, vol: 0.12 }));
}
// Aterrizaje del jefe: golpe sordo + splat.
export function sfxSlam() {
  if (!ready()) return;
  tone({ type: 'sine', f0: 110, f1: 38, dur: 0.42, vol: 0.5 });
  noise({ dur: 0.35, vol: 0.3, type: 'lowpass', f0: 900, f1: 120 });
  noise({ at: 0.03, dur: 0.18, vol: 0.14, f0: 1500, f1: 400, q: 1.6 });
}
// Rugido: sierra grave con vibrato descendente.
export function sfxRoar() {
  if (!ready()) return;
  for (let i = 0; i < 3; i++) tone({ type: 'sawtooth', f0: 150 + i * 7, f1: 70, dur: 0.9, vol: 0.09, attack: 0.08, filter: { f: 650 } });
  noise({ dur: 0.8, vol: 0.12, type: 'lowpass', f0: 500, f1: 180 });
}
// Golpe de presentación de jefe: bombo grave + latigazo metálico + cola de tinta.
export function sfxBossImpact() {
  if (!ready()) return;
  tone({ type: 'sine', f0: 120, f1: 38, dur: 0.55, vol: 0.32, attack: 0.005 });
  tone({ type: 'square', f0: 880, f1: 220, dur: 0.18, vol: 0.05, filter: { f: 2400 } });
  noise({ dur: 0.5, vol: 0.16, type: 'lowpass', f0: 1800, f1: 160 });
}
// Embestida: carga (aviso) o salida.
export function sfxCharge(go = false) {
  if (!ready()) return;
  if (go) { noise({ dur: 0.4, vol: 0.18, f0: 400, f1: 1800, q: 0.8 }); tone({ type: 'sawtooth', f0: 90, f1: 60, dur: 0.4, vol: 0.08, filter: { f: 500 } }); }
  else tone({ type: 'square', f0: 160, f1: 420, dur: 0.75, vol: 0.06, curve: 'lin', filter: { f: 900 } });
}
// Gota de tinta disparada por el jefe.
export function sfxBossShot() {
  if (!ready() || !gate('bshot', 0.08)) return;
  tone({ type: 'sine', f0: 380, f1: 140, dur: 0.12, vol: 0.14 });
  noise({ dur: 0.06, vol: 0.08, f0: 900 });
}
// Dash cromático: barrido ascendente brillante.
export function sfxDash() {
  if (!ready() || !gate('dash', 0.1)) return;
  noise({ dur: 0.16, vol: 0.12, type: 'highpass', f0: 1200, f1: 5000 });
  tone({ type: 'triangle', f0: 520, f1: 1560, dur: 0.14, vol: 0.1 });
}

// ---------- v2.2: Reacciones Cromáticas, escudos, parry y cartas ----------
// Reacción: cada una con su timbre (eléctrico, vapor sibilante, hervor solar) + campanita de acierto.
export function sfxReaction(kind) {
  if (!ready() || !gate('react', 0.08)) return;
  if (kind === 'storm') {
    for (let i = 0; i < 4; i++) tone({ type: 'square', f0: 1800 - i * 260, f1: 140, at: i * 0.035, dur: 0.12, vol: 0.06, filter: { type: 'bandpass', f: 2200 }, q: 2 });
    noise({ dur: 0.28, vol: 0.18, type: 'highpass', f0: 3000, f1: 900 });
    tone({ type: 'sawtooth', f0: 110, f1: 55, dur: 0.3, vol: 0.08, filter: { f: 600 } });
  } else if (kind === 'steam') {
    noise({ dur: 0.55, vol: 0.24, type: 'bandpass', f0: 5200, f1: 1600, q: 0.7 });
    tone({ type: 'sine', f0: 160, f1: 45, dur: 0.4, vol: 0.4 });
    noise({ dur: 0.2, vol: 0.2, type: 'lowpass', f0: 1200, f1: 200 });
  } else if (kind === 'crystal') {   // hielo que cruje
    noise({ dur: 0.3, vol: 0.18, type: 'highpass', f0: 6000, f1: 2500 });
    for (let i = 0; i < 4; i++) tone({ type: 'triangle', f0: 2600 - i * 300, at: i * 0.04, dur: 0.12, vol: 0.07 });
  } else if (kind === 'nova') {      // succión y estallido
    tone({ type: 'sawtooth', f0: 90, f1: 420, dur: 0.8, vol: 0.08, filter: { f: 900 } });
    tone({ type: 'sine', f0: 200, f1: 40, at: 0.85, dur: 0.45, vol: 0.4 });
    noise({ dur: 0.4, vol: 0.22, type: 'lowpass', f0: 1800, f1: 200, at: 0.85 });
  } else if (kind === 'acid') {      // burbujeo tóxico
    for (let i = 0; i < 6; i++) tone({ type: 'sine', f0: 200 + Math.random() * 300, f1: 500 + Math.random() * 400, at: i * 0.06, dur: 0.07, vol: 0.1 });
    noise({ dur: 0.5, vol: 0.1, type: 'bandpass', f0: 1400, f1: 600, q: 1.5 });
  } else if (kind === 'eclipse') {   // golpe profundo y coro
    tone({ type: 'sine', f0: 120, f1: 30, dur: 0.7, vol: 0.5 });
    noise({ dur: 0.5, vol: 0.18, type: 'lowpass', f0: 900, f1: 120 });
    [0, 3, 7].forEach((s2, i) => tone({ type: 'triangle', f0: hz(s2, 440), at: 0.1 + i * 0.04, dur: 0.6, vol: 0.07 }));
  } else {
    tone({ type: 'triangle', f0: 330, f1: 660, dur: 0.35, vol: 0.14, curve: 'lin' });
    for (let i = 0; i < 5; i++) tone({ type: 'sine', f0: 500 + Math.random() * 500, f1: 900 + Math.random() * 600, at: 0.05 + i * 0.06, dur: 0.06, vol: 0.07 });
    noise({ dur: 0.35, vol: 0.1, type: 'lowpass', f0: 900, f1: 400 });
  }
  [0, 7, 12].forEach((s, i) => tone({ type: 'sine', f0: hz(s, 880), at: 0.06 + i * 0.05, dur: 0.18, vol: 0.09 }));
}
// Escudo de Color: "tink" (resiste) o estallido de cristal (crítico).
export function sfxShieldTink() {
  if (!ready() || !gate('tink', 0.07)) return;
  tone({ type: 'triangle', f0: 2400, f1: 2100, dur: 0.08, vol: 0.07 });
  tone({ type: 'sine', f0: 3600, dur: 0.05, vol: 0.04 });
}
export function sfxShieldBreak() {
  if (!ready() || !gate('sbreak', 0.06)) return;
  noise({ dur: 0.3, vol: 0.22, type: 'highpass', f0: 2500, f1: 7000 });
  for (let i = 0; i < 5; i++) tone({ type: 'triangle', f0: 1400 + i * 420, dur: 0.14, at: i * 0.025, vol: 0.07 });
  tone({ type: 'sine', f0: 220, f1: 60, dur: 0.25, vol: 0.3 });
}
// Parry "Tragar Tinta": gulp gelatinoso + destello ascendente.
export function sfxSwallow() {
  if (!ready()) return;
  tone({ type: 'sine', f0: 520, f1: 140, dur: 0.14, vol: 0.32 });
  tone({ type: 'sine', f0: 300, f1: 900, at: 0.12, dur: 0.2, vol: 0.14 });
  [0, 4, 7, 12].forEach((s, i) => tone({ type: 'sine', f0: hz(s, 1046), at: 0.16 + i * 0.045, dur: 0.16, vol: 0.08 }));
}
// Embestida contra un Gotero: golpe acolchado.
export function sfxRam() {
  if (!ready() || !gate('ram', 0.06)) return;
  tone({ type: 'sine', f0: 200, f1: 70, dur: 0.18, vol: 0.34 });
  noise({ dur: 0.1, vol: 0.12, type: 'lowpass', f0: 1400, f1: 300 });
  tone({ type: 'triangle', f0: 1200, f1: 1800, at: 0.05, dur: 0.1, vol: 0.06 });
}
// Cartas de Bendición: aparecer (barajar) y elegir.
export function sfxCards() {
  if (!ready()) return;
  for (let i = 0; i < 3; i++) { noise({ at: i * 0.09, dur: 0.07, vol: 0.1, type: 'bandpass', f0: 2600, q: 1.5 }); tone({ type: 'sine', f0: hz(i * 4, 660), at: i * 0.09, dur: 0.14, vol: 0.08 }); }
}
export function sfxPick() {
  if (!ready()) return;
  [0, 4, 7, 11, 14].forEach((s, i) => tone({ type: 'triangle', f0: hz(s, 698), at: i * 0.05, dur: 0.22, vol: 0.1 }));
  noise({ dur: 0.25, vol: 0.08, type: 'highpass', f0: 4000, f1: 8000 });
}
// Barril: golpe de madera (resiste) y crujido + astillas + chapoteo de pintura (se rompe).
// Rompibles con timbre propio por mundo: madera (M1) · geoda de cristal (M2) · urna de cerámica/piedra (M3)
export function sfxBarrelHit(skin = 'wood') {
  if (!ready() || !gate('bhit', 0.06)) return;
  if (skin === 'geode') {   // tintineo vítreo agudo
    tone({ type: 'sine', f0: 1850, f1: 1700, dur: 0.12, vol: 0.12 });
    tone({ type: 'triangle', f0: 2760, dur: 0.07, vol: 0.06 });
    return;
  }
  if (skin === 'urn') {     // golpe hueco de cerámica que resuena
    tone({ type: 'triangle', f0: 340, f1: 320, dur: 0.22, vol: 0.16 });
    tone({ type: 'sine', f0: 680, dur: 0.16, vol: 0.06 });
    noise({ dur: 0.03, vol: 0.06, type: 'bandpass', f0: 1500, q: 3 });
    return;
  }
  tone({ type: 'triangle', f0: 260, f1: 170, dur: 0.09, vol: 0.18 });
  noise({ dur: 0.05, vol: 0.08, type: 'bandpass', f0: 900, q: 2 });
}
export function sfxBarrelBreak(skin = 'wood') {
  if (!ready() || !gate('bbreak', 0.05)) return;
  if (skin === 'geode') {   // cristal quebrándose: chasquido + lluvia de esquirlas brillantes
    noise({ dur: 0.08, vol: 0.18, type: 'highpass', f0: 3200, q: 0.8 });
    for (let i = 0; i < 6; i++) tone({ type: 'sine', at: 0.02 + i * 0.03, f0: 2200 + ((i * 523) % 1400), dur: 0.09, vol: 0.07 });
    tone({ type: 'triangle', f0: 1200, f1: 600, dur: 0.25, vol: 0.08 });
    return;
  }
  if (skin === 'urn') {     // cerámica/piedra: crujido grave + campana de barro que resuena
    tone({ type: 'sine', f0: 140, f1: 70, dur: 0.25, vol: 0.3 });
    tone({ type: 'triangle', f0: 410, f1: 395, dur: 0.45, vol: 0.12 });
    tone({ type: 'sine', f0: 823, dur: 0.3, vol: 0.05 });
    noise({ dur: 0.16, vol: 0.16, type: 'bandpass', f0: 1100, f1: 400, q: 1.6 });
    for (let i = 0; i < 3; i++) noise({ at: 0.05 + i * 0.05, dur: 0.05, vol: 0.08, type: 'bandpass', f0: 1600 - i * 300, q: 2.5 });
    return;
  }
  tone({ type: 'sine', f0: 180, f1: 60, dur: 0.22, vol: 0.32 });
  noise({ dur: 0.22, vol: 0.2, type: 'bandpass', f0: 1800, f1: 500, q: 1.4 });
  for (let i = 0; i < 4; i++) noise({ at: 0.03 + i * 0.035, dur: 0.04, vol: 0.09, type: 'bandpass', f0: 2200 + i * 500, q: 3 });
  noise({ at: 0.08, dur: 0.18, vol: 0.1, type: 'lowpass', f0: 900, f1: 250 });
}
// Corazón de Gelatina: campanitas ascendentes suaves.
export function sfxHeal() {
  if (!ready()) return;
  [0, 4, 7, 12].forEach((s, i) => tone({ type: 'sine', f0: hz(s, 880), at: i * 0.055, dur: 0.24, vol: 0.1 }));
  tone({ type: 'triangle', f0: 440, f1: 660, dur: 0.3, vol: 0.06 });
}
// Astillas de pintura: chorrito que llena un color.
export function sfxRefill() {
  if (!ready()) return;
  tone({ type: 'sine', f0: 300, f1: 1100, dur: 0.22, vol: 0.14 });
  noise({ dur: 0.16, vol: 0.06, type: 'bandpass', f0: 1500, f1: 3500, q: 1.2 });
}
