// v1.0 — Recoloreado de la gelatina con máscara de cuerpo precalculada (scripts/build-body-masks.mjs).
// Módulo puro (sin DOM): lo usan el juego (render/tint.js, una vez por cuadro y color, luego en caché) y el
// script de build para su imagen de verificación, así los dos tiñen exactamente igual.
//   d: RGBA (Uint8ClampedArray o Buffer) · mask: 0–255 por píxel (0 = intacto bit a bit) · pal: jellyPalette()
const BASE_HUE = 155;   // tono medio de la menta original
const lerp = (a, b, t) => a + (b - a) * t;

function hue2c(p, q, t) {
  if (t < 0) t += 1; if (t > 1) t -= 1;
  if (t < 1 / 6) return p + (q - p) * 6 * t;
  if (t < 1 / 2) return q;
  if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
  return p;
}

export function recolorMasked(d, mask, pal) {
  for (let p = 0, n = mask.length; p < n; p++) {
    const m = mask[p];
    if (m === 0) continue;   // ropa, cristales, coronas, visores, ojos, mejillas: sin tocar
    const i = p * 4;
    const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, dd = mx - mn;
    let h = BASE_HUE, s = 0;
    if (dd > 0) {
      s = l > 0.5 ? dd / (2 - mx - mn) : dd / (mx + mn);
      h = 60 * (mx === r ? (g - b) / dd + (g < b ? 6 : 0) : mx === g ? (b - r) / dd + 2 : (r - g) / dd + 4);
    }
    // tono de la paleta según la luminancia (sombra → base → brillo) + un poco de la variación original
    const t = Math.max(0, Math.min(1, (l - 0.28) / 0.5));
    const ph = t < 0.5 ? lerp(pal.shadow, pal.base, t * 2) : lerp(pal.base, pal.light, (t - 0.5) * 2);
    const hh = Math.min(202, Math.max(110, h));
    const nh = ((ph + (hh - BASE_HUE) * pal.squeeze) % 360 + 360) % 360 / 360;
    // saturación: la de la gelatina (las sombras turquesa apagadas suben un poco para no quedar grises)
    const ns = Math.min(1, Math.max(s, 0.38) * pal.sat);
    const nl = Math.min(1, l * pal.lMul);
    let nr, ng, nb;
    if (ns === 0) nr = ng = nb = nl;
    else {
      const q = nl < 0.5 ? nl * (1 + ns) : nl + ns - nl * ns, pp = 2 * nl - q;
      nr = hue2c(pp, q, nh + 1 / 3); ng = hue2c(pp, q, nh); nb = hue2c(pp, q, nh - 1 / 3);
    }
    const w = m / 255;
    d[i] = Math.round(lerp(d[i], nr * 255, w));
    d[i + 1] = Math.round(lerp(d[i + 1], ng * 255, w));
    d[i + 2] = Math.round(lerp(d[i + 2], nb * 255, w));
  }
}
