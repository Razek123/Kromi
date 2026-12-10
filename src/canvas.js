import { VIEW } from './config.js';

// Estado de la vista en unidades lógicas (todo el juego dibuja en estas unidades).
export const view = {
  w: VIEW.baseW, h: VIEW.baseH,
  scale: 1, dpr: 1, cssW: 0, cssH: 0,
  ui: 1,              // px CSS por unidad de interfaz (--u)
  portrait: false,
  safe: { t: 0, r: 0, b: 0, l: 0 },
};

let canvas, ctx, probe;
const listeners = [];

export function initCanvas(el) {
  canvas = el;
  ctx = canvas.getContext('2d', { alpha: false });
  probe = document.getElementById('safe-probe');
  resize();
  window.addEventListener('resize', resize);
  window.visualViewport?.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 250));
  return ctx;
}

export function onResize(fn) { listeners.push(fn); }

function resize() {
  const cssW = window.innerWidth;
  const cssH = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2); // tope 2: nitidez sin matar batería
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  // Garantiza al menos 960x540 lógicos visibles; el sobrante amplía la vista.
  const scale = Math.min(cssW / VIEW.baseW, cssH / VIEW.baseH);
  // Unidad de interfaz: tamaño físico cómodo (≈ 0,9 px por unidad en un celular en horizontal)
  const ui = Math.min(cssW / VIEW.uiW, cssH / VIEW.uiH);
  Object.assign(view, { cssW, cssH, dpr, scale, ui, w: cssW / scale, h: cssH / scale, portrait: cssH > cssW });
  document.documentElement.style.setProperty('--u', ui.toFixed(4) + 'px');

  const cs = getComputedStyle(probe);
  view.safe.t = (parseFloat(cs.paddingTop) || 0) / scale;
  view.safe.r = (parseFloat(cs.paddingRight) || 0) / scale;
  view.safe.b = (parseFloat(cs.paddingBottom) || 0) / scale;
  view.safe.l = (parseFloat(cs.paddingLeft) || 0) / scale;

  for (const fn of listeners) fn(view);
}

export function resetTransform() {
  const k = view.dpr * view.scale;
  ctx.setTransform(k, 0, 0, k, 0, 0);
}

export const toLogical = (cx, cy) => ({ x: cx / view.scale, y: cy / view.scale });
