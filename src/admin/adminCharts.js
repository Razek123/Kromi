// Panel Maestro · gráficas de barras por día en SVG (sin librerías): columnas apiladas o simples, cuadrícula discreta,
// detalle al pasar el mouse, tocar o usar las flechas, y tabla equivalente desplegable.
const NS = 'http://www.w3.org/2000/svg';
const mk = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); p?.appendChild(e); return e; };
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const shortDay = (k) => `${+k.slice(8)} ${MES[+k.slice(5, 7) - 1]}`;

// Tope redondo con 2–4 divisiones enteras
function scale(max) {
  const raw = Math.max(1, max) / 4, pow = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= raw));
  return { step, top: Math.max(step * Math.ceil(max / step), step) };
}
// Extremo de datos redondeado (4 px), base recta
const cap = (x, y, w, h, r) => { r = Math.min(r, h, w / 2); return `M${x} ${y + h}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h}Z`; };

// box: contenedor · o = { rows: [{ day, parts: [{ c, v }] }], label, fmt(v), tip(i) → [{ c?, k, v }] }
export function drawBars(box, o) {
  box._chart = o;
  if (!box._ro) { box._ro = new ResizeObserver(() => { if (box.clientWidth !== box._w) paint(box); }); box._ro.observe(box); }
  paint(box);
}
function paint(box) {
  const o = box._chart, W = box._w = box.clientWidth;
  if (!W || !o) return;
  const H = 210, T = 12, B = 24, n = o.rows.length, sum = (r) => r.parts.reduce((s, p) => s + p.v, 0);
  const { step, top } = scale(Math.max(...o.rows.map(sum))), L = 12 + o.fmt(top).length * 7, iw = W - L - 4, ih = H - T - B, y = (v) => T + ih - (v / top) * ih;
  box.replaceChildren();
  const svg = mk('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', tabindex: 0, 'aria-label': o.label }, box);
  for (let v = 0; v <= top + 1e-6; v += step) {
    mk('line', { x1: L, x2: W - 4, y1: Math.round(y(v)) + 0.5, y2: Math.round(y(v)) + 0.5, class: 'grid' }, svg);
    mk('text', { x: L - 8, y: y(v) + 4, 'text-anchor': 'end', class: 'tick' }, svg).textContent = o.fmt(v);
  }
  const band = iw / n, bw = Math.min(24, Math.max(3, band - Math.max(2, band * 0.3)));
  const hi = mk('rect', { x: 0, y: T, width: band, height: ih, class: 'hi', visibility: 'hidden' }, svg);
  const every = Math.ceil(n / Math.max(2, Math.floor(iw / 58)));
  o.rows.forEach((r, i) => {
    const x = L + band * i + (band - bw) / 2, parts = r.parts.filter((p) => p.v > 0);
    let acc = 0;
    parts.forEach((p, k) => {
      const y1 = y(acc + p.v), h = y(acc) - y1 - (k ? 2 : 0), last = k === parts.length - 1;   // 2 px de aire entre segmentos
      acc += p.v;
      if (h > 0) mk('path', { d: last ? cap(x, y1, bw, h, 4) : `M${x} ${y1}h${bw}v${h}h${-bw}z`, fill: p.c }, svg);
    });
    if ((n - 1 - i) % every === 0) mk('text', { x: Math.min(L + band * (i + 0.5), W - 20), y: H - 6, 'text-anchor': 'middle', class: 'tick' }, svg).textContent = shortDay(r.day);
  });
  const tip = document.createElement('div');
  tip.className = 'tip'; tip.hidden = true; tip.setAttribute('role', 'status');
  box.appendChild(tip);
  let cur = -1;
  const pick = (i) => {
    cur = Math.max(0, Math.min(n - 1, i));
    hi.setAttribute('x', L + band * cur); hi.setAttribute('visibility', 'visible');
    tip.replaceChildren();
    const h = document.createElement('b'); h.textContent = shortDay(o.rows[cur].day); tip.appendChild(h);
    for (const t of o.tip(cur)) {
      const d = document.createElement('div'), s = document.createElement('span'), v = document.createElement('strong');
      if (t.c) { const i2 = document.createElement('i'); i2.style.background = t.c; s.appendChild(i2); }
      s.append(t.k); v.textContent = t.v; d.append(s, v); tip.appendChild(d);
    }
    tip.hidden = false;
    const cx = L + band * (cur + 0.5), tw = tip.offsetWidth;
    tip.style.left = `${Math.max(0, Math.min(W - tw, cx > W / 2 ? cx - tw - band / 2 - 6 : cx + band / 2 + 6))}px`;
  };
  const hide = () => { cur = -1; tip.hidden = true; hi.setAttribute('visibility', 'hidden'); };
  const at = (e) => pick(Math.floor((e.clientX - svg.getBoundingClientRect().left - L) / band));
  svg.addEventListener('pointermove', at);
  svg.addEventListener('pointerdown', at);
  svg.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hide(); });
  svg.addEventListener('blur', hide);
  svg.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') pick(cur < 0 ? n - 1 : cur - 1); else if (e.key === 'ArrowRight') pick(cur < 0 ? 0 : cur + 1); else if (e.key === 'Escape') hide(); else return;
    e.preventDefault();
  });
}
