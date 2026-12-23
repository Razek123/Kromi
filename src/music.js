// Música de fondo (BGM) dinámica 100 % procedural con Web Audio API: cero archivos de audio.
// Un solo secuenciador ligero programa las notas ~150 ms por adelantado sobre el reloj del AudioContext
// (setInterval de 40 ms, sin un timer por nota). Cada nota son 1–2 osciladores efímeros que se
// desconectan solos; los filtros y el eco viven en buses fijos por pista.
//
// Pistas (crossfade de 0,6 s al cambiar):
//   calm   — Santuario / Exploración · 104 BPM · Do mayor · kalimba con eco, bajo redondo, pad suave
//   combat — Grietas, Asalto, Abismo  · 128 BPM · La menor · bajo marcado en corcheas, arpegios ágiles
//   boss   — El Tintero Mayor         · 136 BPM · Re menor · stabs, riff juguetón; Fase 2: +6 % y capa
//            extra de ritmo (semicorcheas, bombo sincopado y arpegio agudo)
//   forge / forgeBoss — Fortaleza de Obsidiana (Mundo 3) · 132/142 BPM · Mi frigio · forja synth-arcade
// Las preferencias, la pausa (atenuación) y el segundo plano los resuelve el bus de música de audio.js.
import { onAudioStart, musicOut, noiseBuffer, isMusicOn } from './audio.js';

const LOOK = 0.15;      // s que se programan por adelantado
const TICK = 40;        // ms entre pasadas del secuenciador
const XFADE = 0.6;      // s de crossfade entre pistas
const mf = (n) => 440 * Math.pow(2, (n - 69) / 12);   // nota MIDI → Hz
const _ = null;

let ctx = null, out = null, timer = 0, want = null, phase2 = false;
const players = [];

// ---------------------------------------------------------------- Instrumentos
function env(g, t, v, a, d) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
}
function osc(dest, type, f, t, v, a, d) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = f;
  env(g, t, v, a, d);
  o.connect(g); g.connect(dest);
  o.onended = () => { o.disconnect(); g.disconnect(); };
  o.start(t); o.stop(t + d + 0.03);
  return o;
}
// Kalimba / marimba: triángulo + armónico de campana muy corto
function pluck(dest, n, t, v, d = 0.5) {
  osc(dest, 'triangle', mf(n), t, v, 0.004, d);
  osc(dest, 'sine', mf(n) * 4.01, t, v * 0.18, 0.002, d * 0.18);
}
function lead(dest, n, t, v, d = 0.22) { osc(dest, 'square', mf(n), t, v, 0.006, d); }
function bass(dest, n, t, v, d) {
  osc(dest, 'sine', mf(n), t, v, 0.008, d);
  osc(dest, 'triangle', mf(n), t, v * 0.45, 0.008, d * 0.8);
}
function pad(dest, notes, t, v, d) {
  for (const n of notes) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = mf(n);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + d * 0.3);
    g.gain.setTargetAtTime(0.0001, t + d * 0.75, d * 0.12);
    o.connect(g); g.connect(dest);
    o.onended = () => { o.disconnect(); g.disconnect(); };
    o.start(t); o.stop(t + d * 1.3);
  }
}
function stab(dest, notes, t, v) { for (const n of notes) osc(dest, 'sawtooth', mf(n), t, v, 0.005, 0.16); }
function kick(dest, t, v) {
  const o = osc(dest, 'sine', 140, t, v, 0.003, 0.22);
  o.frequency.setValueAtTime(140, t);
  o.frequency.exponentialRampToValueAtTime(44, t + 0.12);
}
function noiseHit(dest, t, v, d, type, f, q = 1) {
  const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuffer();
  fl.type = type; fl.frequency.value = f; fl.Q.value = q;
  env(g, t, v, 0.002, d);
  s.connect(fl); fl.connect(g); g.connect(dest);
  s.onended = () => { s.disconnect(); fl.disconnect(); g.disconnect(); };
  s.start(t, Math.random() * 0.4); s.stop(t + d + 0.02);
}
const hat = (dest, t, v) => noiseHit(dest, t, v, 0.035, 'highpass', 7200);
const shaker = (dest, t, v) => noiseHit(dest, t, v, 0.05, 'bandpass', 5200, 0.8);
function snare(dest, t, v) { noiseHit(dest, t, v, 0.13, 'bandpass', 1900, 0.9); osc(dest, 'triangle', 190, t, v * 0.5, 0.002, 0.07); }
function tom(dest, t, v, f) { const o = osc(dest, 'sine', f, t, v, 0.003, 0.18); o.frequency.exponentialRampToValueAtTime(f * 0.6, t + 0.16); }

// Acordes: [raíz MIDI, menor?]
const triad = (r, minor, oct = 0) => [r + oct, r + oct + (minor ? 3 : 4), r + oct + 7];

// ---------------------------------------------------------------- Pistas
const TRACKS = {
  // Santuario / Exploración: alegre y luminoso (Do mayor, I–V–vi–IV)
  calm: {
    bpm: 104, bars: 8, level: 1, echo: 3, melLP: 3200,
    chords: [[48, 0], [43, 0], [45, 1], [41, 0], [48, 0], [43, 0], [41, 0], [43, 0]],
    mel: [ // semitonos sobre Do5 (72), semicorcheas
      [0, _, 4, _, 7, _, 4, _, 9, _, 7, _, 4, _, 2, _], [2, _, 7, _, 11, _, 7, _, 14, _, 11, _, 7, _, _, _],
      [9, _, 12, _, 16, _, 12, _, 14, _, 12, _, 9, _, 7, _], [5, _, 9, _, 12, _, 9, _, 7, _, 5, _, 4, _, _, _],
      [7, _, 12, _, 16, _, 14, _, 12, _, _, _, 7, _, 9, _], [11, _, _, _, 7, _, 11, _, 14, _, _, _, 12, _, 11, _],
      [9, _, _, _, 5, _, 9, _, 12, _, _, _, 9, _, 7, _], [7, _, _, _, 11, _, 14, _, 17, _, 14, _, 11, _, _, _],
    ],
    step(p, i, b, t, sd) {
      const [r, m] = this.chords[b];
      if (i === 0) pad(p.pad, triad(r, m, 12), t, 0.028, sd * 16);
      if (i === 0) bass(p.bass, r - 12, t, 0.3, sd * 6);
      else if (i === 8) bass(p.bass, r - 5, t, 0.24, sd * 5);
      else if (i === 14 && b % 2) bass(p.bass, r - 12, t, 0.16, sd * 2);
      const n = this.mel[b][i];
      if (n !== null) pluck(p.mel, 72 + n, t, 0.15, 0.55);
      if (i === 0 || i === 8) kick(p.drum, t, 0.26);
      if (i % 4 === 2) shaker(p.drum, t, 0.05);
      if (i === 12 && b % 2) noiseHit(p.drum, t, 0.06, 0.06, 'bandpass', 2600, 2);   // rim suave
    },
  },
  // Combate: enérgico (La menor, i–VI–III–VII … V mayor para tensar)
  combat: {
    bpm: 128, bars: 8, level: 0.9, echo: 0, melLP: 2200,
    chords: [[45, 1], [41, 0], [48, 0], [43, 0], [45, 1], [41, 0], [43, 0], [40, 0]],
    lead: [ // sobre La4 (69); la primera mitad solo arpegios
      null, null, null, null,
      [12, _, 10, _, 7, _, 10, _, 12, _, 15, _, 14, _, 12, _], [8, _, _, _, 12, _, 8, _, 7, _, 5, _, 3, _, 5, _],
      [7, _, _, _, 10, _, 14, _, 12, _, 10, _, 7, _, _, _], [7, _, 11, _, 14, _, _, _, 19, _, _, _, 14, _, 11, _],
    ],
    ARP: [0, 1, 2, 3, 4, 3, 2, 1],
    BASS: [0, 0, 12, 0, 0, 7, 12, 0],
    step(p, i, b, t, sd) {
      const [r, m] = this.chords[b];
      if (i === 0) pad(p.pad, triad(r, m, 12), t, 0.016, sd * 16);
      if (i % 2 === 0) bass(p.bass, r - 12 + this.BASS[i >> 1], t, i === 0 ? 0.34 : 0.26, sd * 1.6);
      const tones = [...triad(r, m, 24), r + 36];
      tones.push(tones[1] + 12);
      pluck(p.mel, tones[this.ARP[i % 8]], t, 0.05, 0.16);
      const l = this.lead[b]?.[i];
      if (l !== null && l !== undefined) lead(p.lead, 69 + l, t, 0.045, sd * 1.8);
      if (i === 0 || i === 8 || (i === 10 && b % 2)) kick(p.drum, t, 0.36);
      if (i === 4 || i === 12) snare(p.drum, t, 0.15);
      if (i % 2 === 0) hat(p.drum, t, i % 4 === 2 ? 0.06 : 0.03);
    },
  },
  // Jefe: épico-juguetón (Re menor, i–VI–VII–V)
  boss: {
    bpm: 136, bars: 8, level: 0.95, echo: 0, melLP: 2000,
    chords: [[50, 1], [46, 0], [48, 0], [45, 0], [50, 1], [46, 0], [43, 1], [45, 0]],
    lead: [ // sobre Re5 (74)
      [0, _, _, 3, _, _, 5, _, 7, _, 8, _, 7, _, 5, _], [3, _, _, _, -4, _, 0, _, 3, _, 5, _, 3, _, 0, _],
      [5, _, _, _, 2, _, -2, _, 2, _, 5, _, 7, _, 5, _], [-1, _, 2, _, 7, _, 11, _, 14, _, 11, _, 7, _, 2, _],
      [0, _, _, 3, _, _, 5, _, 7, _, 8, _, 10, _, 12, _], [8, _, _, _, 7, _, 3, _, 5, _, 7, _, 8, _, 7, _],
      [5, _, _, 8, _, _, 12, _, 10, _, 8, _, 7, _, 5, _], [-1, _, 2, _, 7, _, 11, _, 14, _, _, _, 13, _, 14, _],
    ],
    BASSSTEP: { 0: 0, 3: 0, 6: 12, 8: 0, 11: 0, 14: 12 },
    step(p, i, b, t, sd) {
      const [r, m] = this.chords[b];
      const bs = this.BASSSTEP[i];
      if (bs !== undefined) bass(p.bass, r - 24 + bs + 12, t, i === 0 ? 0.36 : 0.27, sd * 1.7);
      if (i === 0 || i === 6 || i === 10) stab(p.stab, triad(r, m, 12), t, i === 0 ? 0.03 : 0.022);
      const l = this.lead[b][i];
      if (l !== null) lead(p.lead, 74 + l, t, 0.05, sd * 1.7);
      if (i === 0 || i === 8 || (i === 10 && b % 2 === 0)) kick(p.drum, t, 0.4);
      if (i === 4 || i === 12) snare(p.drum, t, 0.17);
      if (i % 2 === 0) hat(p.drum, t, 0.045);
      if (b % 4 === 3 && i >= 12) tom(p.drum, t, 0.22, [260, 220, 180, 150][i - 12]);   // redoble de cierre
      if (phase2) {   // Fase 2: capa extra de ritmo
        if (i % 2) hat(p.drum, t, 0.028);
        if (i === 6 || i === 14) kick(p.drum, t, 0.26);
        const tones = triad(r, m, 24);
        pluck(p.mel, tones[i % 3] + (i % 6 < 3 ? 0 : 12), t, 0.035, 0.12);
      }
    },
  },
  // v1.0 — Fortaleza de Obsidiana (Mundo 3): forja synth-arcade (Mi frigio, 132 BPM).
  // Yunque metálico en los tiempos, bajo en semicorcheas "pistón", stabs de sierra y lead cuadrado ámbar.
  forge: {
    bpm: 132, bars: 8, level: 0.9, echo: 0, melLP: 2400,
    chords: [[40, 1], [41, 0], [40, 1], [38, 0], [40, 1], [41, 0], [43, 0], [41, 0]],
    lead: [
      null, null, [12, _, _, 13, _, _, 12, _, 10, _, 8, _, 7, _, _, _], [5, _, 7, _, 8, _, 7, _, 5, _, 3, _, 1, _, _, _],
      [12, _, 13, _, 15, _, 13, _, 12, _, _, _, 15, _, 17, _], [13, _, _, _, 12, _, 8, _, 13, _, 12, _, 8, _, 5, _],
      [7, _, 10, _, 14, _, 10, _, 15, _, 14, _, 10, _, 7, _], [8, _, _, _, 13, _, _, _, 12, _, 10, _, 8, _, 7, _],
    ],
    PISTON: [0, 0, 12, 0, 0, 0, 12, 7, 0, 0, 12, 0, 1, 0, 12, 0],
    step(p, i, b, t, sd) {
      const [r, m] = this.chords[b];
      if (i === 0) pad(p.pad, triad(r, m, 12), t, 0.014, sd * 16);
      bass(p.bass, r - 12 + this.PISTON[i], t, i % 4 === 0 ? 0.3 : 0.17, sd * 0.9);
      if (i === 0 || i === 7 || i === 10) stab(p.stab, triad(r, m, 24), t, 0.018);
      const l = this.lead[b]?.[i];
      if (l !== null && l !== undefined) lead(p.lead, 64 + l, t, 0.042, sd * 1.6);
      if (i === 0 || i === 8 || (i === 11 && b % 2)) kick(p.drum, t, 0.38);
      if (i === 4 || i === 12) { snare(p.drum, t, 0.14); noiseHit(p.drum, t, 0.05, 0.09, 'bandpass', 3400, 6); }   // martillo
      if (i % 4 === 2) osc(p.drum, 'square', 1870, t, 0.02, 0.001, 0.05);   // yunque
      if (i % 2 === 1) hat(p.drum, t, 0.025);
    },
  },
  // Lord Monocromo: la forja enloquece (Mi frigio, 142 BPM; Fase 2+ añade capa de ritmo como el Tintero)
  forgeBoss: {
    bpm: 142, bars: 8, level: 0.95, echo: 0, melLP: 2000,
    chords: [[40, 1], [41, 0], [43, 0], [41, 0], [40, 1], [36, 0], [38, 0], [39, 0]],
    lead: [
      [0, _, 1, _, 0, _, _, 7, _, 8, _, 7, _, 5, _, 1], [0, _, _, _, 12, _, _, 13, _, 12, _, 8, _, 7, _, _],
      [3, _, 5, _, 7, _, 10, _, 12, _, 10, _, 7, _, 5, _], [1, _, _, _, 5, _, 8, _, 13, _, 12, _, 8, _, 5, _],
      [12, _, 13, _, 12, _, _, 10, _, 8, _, 7, _, 8, _, 10], [12, _, _, _, 15, _, 13, _, 12, _, 8, _, 7, _, _, _],
      [7, _, 8, _, 10, _, 12, _, 14, _, 12, _, 10, _, 8, _], [11, _, _, _, 12, _, _, 13, _, _, 15, _, 16, _, _, _],
    ],
    step(p, i, b, t, sd) {
      const [r, m] = this.chords[b];
      bass(p.bass, r - 12 + (i % 4 === 2 ? 12 : 0), t, i % 4 === 0 ? 0.34 : 0.2, sd * 0.95);
      if (i === 0 || i === 3 || i === 6 || i === 10) stab(p.stab, triad(r, m, 12), t, i ? 0.022 : 0.032);
      const l = this.lead[b][i];
      if (l !== null) lead(p.lead, 76 + l, t, 0.048, sd * 1.5);
      if (i % 4 === 0 || (i === 14 && b % 2)) kick(p.drum, t, 0.4);
      if (i === 4 || i === 12) snare(p.drum, t, 0.17);
      if (i % 2 === 0) hat(p.drum, t, 0.04);
      if (i === 8) osc(p.drum, 'square', 1680, t, 0.024, 0.001, 0.07);
      if (b % 4 === 3 && i >= 12) tom(p.drum, t, 0.22, [240, 200, 170, 140][i - 12]);
      if (phase2) {
        if (i % 2) hat(p.drum, t, 0.03);
        if (i === 6 || i === 14) kick(p.drum, t, 0.28);
        pluck(p.mel, triad(r, m, 24)[i % 3] + (i % 8 < 4 ? 0 : 12), t, 0.035, 0.1);
      }
    },
  },
};

// ---------------------------------------------------------------- Reproductores
function makePlayer(name) {
  const tr = TRACKS[name], t = ctx.currentTime + 0.05;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(tr.level, t + XFADE);
  g.connect(out);
  const lp = (f, q = 0.7) => { const x = ctx.createBiquadFilter(); x.type = 'lowpass'; x.frequency.value = f; x.Q.value = q; x.connect(g); return x; };
  const p = {
    name, tr, g, step: 0, bar: 0, next: t, end: 0,
    mel: lp(tr.melLP), lead: lp(1700, 1.2), bass: lp(900), pad: lp(1400), stab: lp(1600, 2), drum: ctx.createGain(),
  };
  p.drum.connect(g);
  if (tr.echo) {   // eco de corchea con puntillo en la melodía (kalimba "luminosa")
    const dl = ctx.createDelay(1), fb = ctx.createGain(), wet = ctx.createGain(), hp = ctx.createBiquadFilter();
    dl.delayTime.value = (60 / tr.bpm / 4) * tr.echo;
    fb.gain.value = 0.28; wet.gain.value = 0.3; hp.type = 'highpass'; hp.frequency.value = 500;
    p.mel.connect(hp); hp.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(g);
    p.fx = [dl, fb, wet, hp];
  }
  return p;
}
function retire(p, t) {
  p.end = t + XFADE;
  p.g.gain.cancelScheduledValues(t);
  p.g.gain.setValueAtTime(p.g.gain.value, t);
  p.g.gain.linearRampToValueAtTime(0.0001, t + XFADE);
}
function dispose(p) {
  for (const k of ['mel', 'lead', 'bass', 'pad', 'stab', 'drum', 'g']) p[k].disconnect();
  if (p.fx) for (const n of p.fx) n.disconnect();
}

function tick() {
  if (!ctx || ctx.state !== 'running') return;
  // Música apagada en Ajustes: no se programa ni una nota (cero CPU); al encenderla vuelve la pista
  if (!isMusicOn()) { while (players.length) dispose(players.pop()); return; }
  if (want && !players.some((p) => !p.end)) apply();
  const now = ctx.currentTime;
  for (let k = players.length - 1; k >= 0; k--) {
    const p = players[k];
    if (p.end && now > p.end + 0.3) { dispose(p); players.splice(k, 1); continue; }
    if (p.next < now - 0.2) p.next = now + 0.02;   // tras un tirón (pestaña lenta) no se dispara una ráfaga
    const horizon = p.end ? Math.min(now + LOOK, p.end) : now + LOOK;
    while (p.next < horizon) {
      const rate = (p.name === 'boss' || p.name === 'forgeBoss') && phase2 ? 1.06 : 1;
      const sd = 60 / (p.tr.bpm * rate) / 4;      // duración de una semicorchea
      p.tr.step(p, p.step, p.bar, p.next, sd);
      p.next += sd;
      if (++p.step === 16) { p.step = 0; p.bar = (p.bar + 1) % p.tr.bars; }
    }
  }
}

function apply() {
  if (!ctx) return;
  const cur = players.find((p) => !p.end);
  if ((cur?.name || null) === want) return;
  const t = ctx.currentTime;
  if (cur) retire(cur, t);
  if (want && isMusicOn()) players.push(makePlayer(want));
  if (!timer) timer = setInterval(tick, TICK);
  tick();
}

// API: pista deseada ('calm' | 'combat' | 'boss' | null). Llamarla cada frame es barato (no-op si no cambia).
export function setMusic(name) {
  if (name === want) return;
  want = name;
  if (name !== 'boss' && name !== 'forgeBoss') phase2 = false;
  apply();
}
// El Tintero Mayor entra en Fase 2 (<50 % de vida): +6 % de tempo y capa extra de ritmo
export function setBossPhase2(on) { phase2 = !!on; }
export const musicState = () => ({ want, phase2, players: players.map((p) => p.name + (p.end ? '↓' : '')) });

onAudioStart((c) => { ctx = c; out = musicOut(); apply(); });
