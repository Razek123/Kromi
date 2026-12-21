// Recorte de props de UI sobre papel blanco SIN halo (Fase 2.6): pensados para verse sobre fondos oscuros (#1b182c).
//  1. Flood-fill exterior del «papel» con tolerancia amplia (blancos y grises suaves, poco saturados); el delineado
//     #232136 (oscuro) es muro y nunca se atraviesa.
//  2. Huecos interiores de papel grandes y rodeados de tinta (p. ej. entre cadenas) también se borran.
//     Los brillos del arte (blancos con degradado de color alrededor) se respetan.
//  3. Erosión de 1 px: el borde exterior que aún sea claro y poco saturado se elimina (fleco blanco residual).
import { chroma } from './slice-core.mjs';

// opts.hard: además borra la neblina exterior sin delineado (volutas, chispas sueltas): todo lo que no queda
//   encerrado por el contorno oscuro #232136 (con sus huecos de antialias cerrados por una dilatación de 3 px)
export function uiCut({ px, W }, x0, y0, x1, y1, opts = {}) {
  const cw = x1 - x0, ch = y1 - y0, n = cw * ch, buf = Buffer.alloc(n * 4);
  for (let y = 0; y < ch; y++) px.copy(buf, y * cw * 4, ((y0 + y) * W + x0) * 4, ((y0 + y) * W + x1) * 4);
  const mn = (i) => Math.min(buf[i * 4], buf[i * 4 + 1], buf[i * 4 + 2]);
  const sat = (i) => chroma(buf[i * 4], buf[i * 4 + 1], buf[i * 4 + 2]);
  const paper = (i) => { const m = mn(i), s = sat(i); return (m > 196 && s < 46) || (m > 150 && s < 16); };
  const flood = (mask, ok, seeds) => {
    const q = new Int32Array(n); let qh = 0, qt = 0;
    for (const i of seeds) { if (mask[i]) q[qt++] = i; else if (ok(i)) { mask[i] = 1; q[qt++] = i; } }   // semillas ya marcadas también expanden
    while (qh < qt) {
      const i = q[qh++], x = i % cw;
      for (const j of [x > 0 ? i - 1 : -1, x < cw - 1 ? i + 1 : -1, i >= cw ? i - cw : -1, i < n - cw ? i + cw : -1]) if (j >= 0 && !mask[j] && ok(j)) { mask[j] = 1; q[qt++] = j; }
    }
    return mask;
  };
  const edge = [];
  for (let x = 0; x < cw; x++) edge.push(x, (ch - 1) * cw + x);
  for (let y = 0; y < ch; y++) edge.push(y * cw, y * cw + cw - 1);
  const bg = flood(new Uint8Array(n), paper, edge);
  // Huecos interiores de papel (p. ej. entre las cadenas de una balanza): componentes de blanco casi puro y área
  // grande que el flood exterior no alcanza. Los brillos internos del arte son pequeños o llevan tinte: se respetan.
  const pure = (i) => mn(i) > 236 && sat(i) < 12;
  const seen = new Uint8Array(n), comp = new Int32Array(n), HOLE = Math.max(500, (n / 900) | 0);
  for (let s0 = 0; s0 < n; s0++) {
    if (bg[s0] || seen[s0] || !pure(s0)) continue;
    let qh = 0, qt = 0; seen[s0] = 1; comp[qt++] = s0;
    while (qh < qt) {
      const i = comp[qh++], x = i % cw;
      for (const j of [x > 0 ? i - 1 : -1, x < cw - 1 ? i + 1 : -1, i >= cw ? i - cw : -1, i < n - cw ? i + cw : -1]) if (j >= 0 && !seen[j] && !bg[j] && pure(j)) { seen[j] = 1; comp[qt++] = j; }
    }
    if (qt < HOLE) continue;
    // ¿Hueco o brillo? Un hueco está rodeado de delineado/cadenas (oscuro); un brillo, de color claro degradado
    let ring = 0, dark = 0;
    for (let k = 0; k < qt; k++) {
      const i = comp[k], x = i % cw;
      for (const j of [x > 0 ? i - 1 : -1, x < cw - 1 ? i + 1 : -1, i >= cw ? i - cw : -1, i < n - cw ? i + cw : -1]) {
        if (j < 0 || seen[j]) continue;
        ring++;
        // 4 px hacia afuera: ¿se llega a tinta oscura?
        const dx = j - i;
        let hit = false;
        for (let t = 0, q = j; t < 5 && q >= 0 && q < n; t++, q += dx) if (mn(q) < 110) { hit = true; break; }
        if (hit) dark++;
      }
    }
    if (dark / Math.max(1, ring) > 0.55) for (let k = 0; k < qt; k++) bg[comp[k]] = 1;
  }
  if (opts.hard) {
    const D = 5, dark = new Uint8Array(n), wall = new Uint8Array(n);
    for (let i = 0; i < n; i++) if (Math.max(buf[i * 4], buf[i * 4 + 1], buf[i * 4 + 2]) < 92) dark[i] = 1;
    for (let i = 0; i < n; i++) {
      if (!dark[i]) continue;
      const x = i % cw, y = (i / cw) | 0;
      for (let yy = Math.max(0, y - D); yy <= Math.min(ch - 1, y + D); yy++) for (let xx = Math.max(0, x - D); xx <= Math.min(cw - 1, x + D); xx++) wall[yy * cw + xx] = 1;
    }
    const out = flood(new Uint8Array(n), (i) => !wall[i], edge);
    for (let i = 0; i < n; i++) if (out[i]) bg[i] = 1;
  }
  for (let i = 0; i < n; i++) if (bg[i]) buf[i * 4 + 3] = 0;
  // erosión de 1 px del fleco claro exterior
  const kill = [];
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    if (buf[o + 3] < 20) continue;
    const x = i % cw, out = [x > 0 ? i - 1 : -1, x < cw - 1 ? i + 1 : -1, i - cw, i + cw].some((j) => j < 0 || j >= n || buf[j * 4 + 3] < 20);
    if (out && Math.min(buf[o], buf[o + 1], buf[o + 2]) > 170 && chroma(buf[o], buf[o + 1], buf[o + 2]) < 50) kill.push(o);
  }
  for (const o of kill) buf[o + 3] = 0;
  return { buf, cw, ch };
}
