// Íconos vectoriales únicos de KROMI (reemplazan a TODOS los emojis del sistema operativo).
// Cada ícono es una lista de capas en una caja de 24×24: { d, f (relleno), s (grosor de trazo), sc (color de trazo) }.
// El mismo dato sirve para la interfaz (svgIcon → <svg> inline) y para el Canvas (drawIcon → Path2D en caché),
// así que el HUD, las cartas, los altares y el mapa comparten exactamente el mismo dibujo.
// Estilo GDD §2: rellenos planos + contorno oscuro #232136 (sin degradados). 'C' = color de acento (parámetro).
const OUT = '#232136', W = '#FFFFFF';
const C = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
// Trazo doble (contorno oscuro + línea de color) para íconos de líneas
const L2 = (d, c, w = 2.6) => [{ d, f: 'none', s: w + 2.4, sc: OUT }, { d, f: 'none', s: w, sc: c }];

export const ICONS = {
  // Beta · Drops de Jefes y teaser de Lienzo Cero
  dropInk: { c: '#4A3FA8', l: [{ d: 'M12 2.5c3.2 4.6 6.5 8.2 6.5 12a6.5 6.5 0 0 1-13 0c0-3.8 3.3-7.4 6.5-12z', f: 'C' }, { d: 'M9.2 13.4a3 3 0 0 0 1.6 3.6', f: 'none', s: 1.8, sc: W }] },
  dropPrism: { c: '#B79CFF', l: [{ d: 'M12 2.5l6.5 7-6.5 12-6.5-12z', f: 'C' }, { d: 'M5.5 9.5h13M12 2.5v19', f: 'none', s: 1.2 }, { d: 'M8.6 8.4L12 4.6v4z', f: W, s: 0, a: 0.7 }] },
  dropObsidian: { c: '#6A6290', l: [{ d: 'M9 2.5l7.5 4.5-1.5 9.5L9 21.5 5 12z', f: 'C' }, { d: 'M9 2.5l1.6 8.5 4.4-4M10.6 11L9 21.5', f: 'none', s: 1.3, sc: '#FFB82E' }] },
  seal: { c: '#F4F1FF', l: [{ d: C(12, 12, 8.5), f: 'C' }, { d: C(12, 12, 5.4), f: 'none', s: 1.4 }, { d: 'M12 7.6l1.3 2.9 3.1.3-2.4 2 .7 3.1-2.7-1.6-2.7 1.6.7-3.1-2.4-2 3.1-.3z', f: '#FFD23F', s: 1.1 }] },
  lockStar: { c: '#FFD23F', l: [{ d: 'M7.5 11V8a4.5 4.5 0 0 1 9 0v3', f: 'none', s: 2.8 }, { d: 'M7 11h10a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2z', f: 'C' }, { d: 'M12 12.6l1.1 2.2 2.4.3-1.8 1.6.5 2.4-2.2-1.2-2.2 1.2.5-2.4-1.8-1.6 2.4-.3z', f: W, s: 1 }] },
  lock: { c: '#FFD23F', l: [{ d: 'M7.5 11V8a4.5 4.5 0 0 1 9 0v3', f: 'none', s: 2.8 }, { d: 'M7 11h10a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2z', f: 'C' }, { d: C(12, 15.5, 1.6), f: OUT, s: 0 }] },
  crown: { c: '#FFD23F', l: [{ d: 'M3 8.5l4.6 3.8L12 4.5l4.4 7.8L21 8.5l-2 11H5z', f: 'C' }, { d: C(12, 15, 1.6), f: '#FF4D6D', s: 1.4 }, { d: 'M5.6 17h12.8', f: 'none', s: 1.6 }] },
  check: { c: '#57D9A3', l: L2('M5 12.5l4.5 4.5L19 7.5', 'C', 3) },
  close: { c: OUT, l: [{ d: 'M6.5 6.5l11 11M17.5 6.5l-11 11', f: 'none', s: 3.2, sc: 'C' }] },
  warn: { c: '#FFD23F', l: [{ d: 'M12 3.2l9.6 17H2.4z', f: 'C' }, { d: 'M12 9.4v5', f: 'none', s: 2.6 }, { d: C(12, 17.4, 1.3), f: OUT, s: 0 }] },
  skull: { c: '#F4F1FF', l: [{ d: 'M12 3C7 3 4 6.5 4 11c0 2.6 1.2 4.3 3 5.3V20.5h10v-4.2c1.8-1 3-2.7 3-5.3 0-4.5-3-8-8-8z', f: 'C' }, { d: C(9, 11.4, 2) + C(15, 11.4, 2), f: OUT, s: 0 }, { d: 'M10.2 17v3.5M13.8 17v3.5', f: 'none', s: 1.6 }] },
  swords: { c: '#D9E2F2', l: [...L2('M5 5l11.5 11.5M19 5L7.5 16.5', 'C'), ...L2('M14 19l5-5M5 14l5 5', '#C98B4E')] },
  flame: { c: '#FF6B3D', l: [{ d: 'M12 2.5c1 3.5 5.5 5.5 5.5 11a5.5 5.5 0 0 1-11 0c0-3 1.6-4.6 2.6-6 .4 1.8 1.2 2.8 2.2 3.3C11.6 8.6 11 5.6 12 2.5z', f: 'C' }, { d: 'M12 13c1 1.2 2.4 2.2 2.4 4a2.4 2.4 0 0 1-4.8 0c0-1.5.9-2.6 2.4-4z', f: '#FFD23F', s: 0 }] },
  sparkle: { c: '#FFD23F', l: [{ d: 'M11 3l2 7.2 7.2 2-7.2 2-2 7.2-2-7.2-7.2-2 7.2-2z', f: 'C', s: 1.8 }, { d: 'M19 2.5l.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9z', f: W, s: 1.3 }] },
  flask: { c: '#9B5DE5', l: [{ d: 'M10.4 3.5v4.8L5.1 18.4A2.1 2.1 0 0 0 7 21.5h10a2.1 2.1 0 0 0 1.9-3.1L13.6 8.3V3.5z', f: W }, { d: 'M7.4 14.6h9.2l2 3.9a1.1 1.1 0 0 1-1 1.6H6.4a1.1 1.1 0 0 1-1-1.6z', f: 'C', s: 0 }, { d: 'M8.8 3.5h6.4', f: 'none', s: 2.4 }, { d: C(10.5, 17, 1), f: W, s: 0 }] },
  hammer: { c: '#9AA6C0', l: [...L2('M11 11.5l8.5 8.5', '#C98B4E', 2.8), { d: 'M3.2 8.4l5-5 6.6 6.6-5 5z', f: 'C' }, { d: 'M5.4 7.6l3-3', f: 'none', s: 1.4, sc: W }] },
  bag: { c: '#FFD23F', l: [{ d: 'M8.2 7.5h7.6l1.6-3.6c-1.6-.8-3.4-1.2-5.4-1.2s-3.8.4-5.4 1.2z', f: '#E0A82E' }, { d: 'M7.6 8.5C4.5 11 3.5 14 3.5 16.5c0 3 2.5 4.5 8.5 4.5s8.5-1.5 8.5-4.5c0-2.5-1-5.5-4.1-8z', f: 'C' }, { d: C(12, 15.2, 2.6), f: '#FFF3B0', s: 1.6 }] },
  spectrum: { c: '#FFFFFF', l: [{ d: C(12, 12.4, 2.2), f: W, s: 1.4 }, { d: 'M12.0 2.2L14.9 5.8L12.0 9.4L9.1 5.8z', f: '#FF4D6D', s: 1.5 }, { d: 'M10.8 5.2l1.2-1.6', f: 'none', s: 1, sc: W }, { d: 'M18.3 6.8L21.2 10.4L18.3 14.0L15.4 10.4z', f: '#29C5F6', s: 1.5 }, { d: 'M17.1 9.8l1.2-1.6', f: 'none', s: 1, sc: W }, { d: 'M15.9 14.1L18.8 17.7L15.9 21.3L13.0 17.7z', f: '#FFD23F', s: 1.5 }, { d: 'M14.7 17.1l1.2-1.6', f: 'none', s: 1, sc: W }, { d: 'M8.1 14.1L11.0 17.7L8.1 21.3L5.2 17.7z', f: '#9B5DE5', s: 1.5 }, { d: 'M6.9 17.1l1.2-1.6', f: 'none', s: 1, sc: W }, { d: 'M5.7 6.8L8.6 10.4L5.7 14.0L2.8 10.4z', f: '#2FD38A', s: 1.5 }, { d: 'M4.5 9.8l1.2-1.6', f: 'none', s: 1, sc: W }] },
  gem: { c: '#29C5F6', l: [{ d: 'M6.2 3.5h11.6l3.7 5L12 21 2.5 8.5z', f: 'C' }, { d: 'M2.5 8.5h19M9 3.5L7.4 8.5 12 21l4.6-12.5L15 3.5', f: 'none', s: 1.3 }, { d: 'M7.5 5h3L9.6 7.2H5.9z', f: W, s: 0 }] },
  shield: { c: '#7FDBFF', l: [{ d: 'M12 2.5l8 3v6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10v-6z', f: 'C' }, { d: 'M12 5.6v13c3-1.3 5-4.1 5-7.4V7.4z', f: W, s: 0, a: 0.45 }] },
  rainbow: { c: '#FF4D6D', l: [{ d: 'M3 18.5a9 9 0 0 1 18 0M6.2 18.5a5.8 5.8 0 0 1 11.6 0M9.4 18.5a2.6 2.6 0 0 1 5.2 0', f: 'none', s: 5.4, sc: OUT }, { d: 'M3 18.5a9 9 0 0 1 18 0', f: 'none', s: 3, sc: 'C' }, { d: 'M6.2 18.5a5.8 5.8 0 0 1 11.6 0', f: 'none', s: 3, sc: '#FFD23F' }, { d: 'M9.4 18.5a2.6 2.6 0 0 1 5.2 0', f: 'none', s: 3, sc: '#29C5F6' }] },
  trophy: { c: '#FFD23F', l: [{ d: 'M7 5.5H4.6a3 3 0 0 0 3 4.2M17 5.5h2.4a3 3 0 0 1-3 4.2', f: 'none', s: 2 }, { d: 'M7 3.5h10v5a5 5 0 0 1-10 0z', f: 'C' }, { d: 'M12 13.5v3.6', f: 'none', s: 2.2 }, { d: 'M8 20.8h8l-1-3.7H9z', f: '#C98B4E' }] },
  medal: { c: '#FFD23F', l: [...L2('M8 2.5l2.6 7M16 2.5l-2.6 7', '#FF4D6D', 2.4), { d: C(12, 15, 6), f: 'C' }, { d: 'M12 11.6l1.1 2.2 2.4.3-1.8 1.7.5 2.4-2.2-1.2-2.2 1.2.5-2.4-1.8-1.7 2.4-.3z', f: '#FFF3B0', s: 1 }] },
  bolt: { c: '#FFD23F', l: [{ d: 'M13.6 2L5 13.6h6.2L9.6 22 19 9.6h-6.3z', f: 'C' }] },
  sun: { c: '#FFD23F', l: [...L2('M12 1.8v2.6M12 19.6v2.6M1.8 12h2.6M19.6 12h2.6M4.8 4.8l1.8 1.8M17.4 17.4l1.8 1.8M4.8 19.2l1.8-1.8M17.4 6.6l1.8-1.8', '#FF9F43', 2), { d: C(12, 12, 5), f: 'C' }] },
  snow: { c: '#BDEFFF', l: [...L2('M12 2.5v19M3.8 7.2l16.4 9.6M3.8 16.8l16.4-9.6', 'C', 2.4), { d: C(12, 12, 2.4), f: W, s: 1.6 }] },
  spiral: { c: '#9B5DE5', l: L2('M12 12a1.5 1.5 0 0 1 3 0a3 3 0 0 1-6 0a4.5 4.5 0 0 1 9 0a6 6 0 0 1-12 0a7.5 7.5 0 0 1 15 0', 'C', 2.4) },
  drop: { c: '#29C5F6', l: [{ d: 'M12 2.5C9 7 6 10.5 6 14.5a6 6 0 0 0 12 0C18 10.5 15 7 12 2.5z', f: 'C' }, { d: 'M8.6 14.8a3.4 3.4 0 0 0 2 3', f: 'none', s: 1.8, sc: W }] },
  acid: { c: '#8BE04E', l: [{ d: 'M12 2.5C9 7 6 10.5 6 14.5a6 6 0 0 0 12 0C18 10.5 15 7 12 2.5z', f: 'C' }, { d: C(10, 15.5, 1.6) + C(14, 12.5, 1), f: W, s: 0 }] },
  moon: { c: '#5C4A8A', l: [{ d: 'M15 3a9 9 0 1 0 6 15.5A7.5 7.5 0 0 1 15 3z', f: 'C' }, { d: C(9, 13, 1.2) + C(12, 17, .9), f: '#8E7CE0', s: 0 }] },
  cloud: { c: '#E8F2FF', l: [{ d: 'M7 17.5a4 4 0 0 1-.6-8 5.5 5.5 0 0 1 10.7-1 4.3 4.3 0 0 1 .4 9z', f: 'C' }, { d: 'M5 21h5M13 21h5', f: 'none', s: 1.8 }] },
  storm: { c: '#B9C6E0', l: [{ d: 'M7 14a4 4 0 0 1-.6-8 5.5 5.5 0 0 1 10.7-1 4.3 4.3 0 0 1 .4 9z', f: 'C' }, { d: 'M12.6 12.2L9.4 17.6h3l-1.4 4.6 4.6-6.2h-3l1.6-3.8z', f: '#FFD23F', s: 1.5 }] },
  heart: { c: '#FF4D6D', l: [{ d: 'M12 20.5S3.5 15.2 3.5 9.2A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8.5 2.2c0 6-8.5 11.3-8.5 11.3z', f: 'C' }, { d: 'M6.8 8.8a2.4 2.4 0 0 1 2.6-1.4', f: 'none', s: 1.6, sc: W }] },
  gear: { c: '#FFD23F', l: [{ d: 'M10.4 2.5h3.2l.5 2.6 1.6.7 2.2-1.5 2.3 2.3-1.5 2.2.7 1.6 2.6.5v3.2l-2.6.5-.7 1.6 1.5 2.2-2.3 2.3-2.2-1.5-1.6.7-.5 2.6h-3.2l-.5-2.6-1.6-.7-2.2 1.5-2.3-2.3 1.5-2.2-.7-1.6-2.6-.5v-3.2l2.6-.5.7-1.6-1.5-2.2 2.3-2.3 2.2 1.5 1.6-.7z', f: 'C', s: 1.7 }, { d: C(12, 12, 3), f: '#FFF8E7', s: 1.7 }] },
  timer: { c: '#7FDBFF', l: [{ d: 'M10 2.5h4M12 2.5v3', f: 'none', s: 2.2 }, { d: C(12, 13.5, 8), f: W }, { d: 'M12 13.5a8 8 0 0 0 0-8z', f: 'C', s: 0 }, { d: 'M12 13.5V9.2M12 13.5l3.2 1.8', f: 'none', s: 2.2 }] },
  burst: { c: '#FF9F43', l: [{ d: 'M12 2l2 5.5 5.5-2-2.5 5 5 1.5-5 2.5 2.5 5-5.5-2-2 5.5-2-5.5-5.5 2 2.5-5-5-2.5 5-1.5-2.5-5 5.5 2z', f: 'C', s: 1.8 }, { d: 'M12 8.5l1.2 2.3 2.4.2-1.8 1.7.6 2.4L12 13.9l-2.4 1.2.6-2.4L8.4 11l2.4-.2z', f: '#FFD23F', s: 0 }] },
  door: { c: '#C98B4E', l: [{ d: 'M6 21.5V9a6 6 0 0 1 12 0v12.5z', f: 'C' }, { d: 'M3.5 21.5h17', f: 'none', s: 2.2 }, { d: C(14.6, 14.5, 1.1), f: OUT, s: 0 }] },
  camera: { c: '#9AA6C0', l: [{ d: 'M3 8.2h4l1.5-2.7h7L17 8.2h4V19H3z', f: 'C' }, { d: C(12, 13.2, 3.6), f: '#29C5F6' }, { d: C(10.8, 12, 1), f: W, s: 0 }] },
  chat: { c: W, l: [{ d: 'M4 4.5h16a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5H10l-4.5 4v-4H4A1.5 1.5 0 0 1 2.5 15V6A1.5 1.5 0 0 1 4 4.5z', f: 'C' }, { d: C(8, 10.5, 1.3) + C(12, 10.5, 1.3) + C(16, 10.5, 1.3), f: OUT, s: 0 }] },
  bulb: { c: '#FFD23F', l: [{ d: 'M12 2.5a6.5 6.5 0 0 0-3.8 11.8c.8.6 1.3 1.5 1.3 2.5v.7h5v-.7c0-1 .5-1.9 1.3-2.5A6.5 6.5 0 0 0 12 2.5z', f: 'C' }, { d: 'M9.5 20h5M10.5 22h3', f: 'none', s: 2 }, { d: 'M9 8.4a3.4 3.4 0 0 1 2.4-2.4', f: 'none', s: 1.6, sc: W }] },
  bug: { c: '#FF4D6D', l: [{ d: 'M6.5 12H3M6.5 16.2H3.5M17.5 12H21M17.5 16.2h3', f: 'none', s: 1.8 }, { d: 'M12 7.5c3.3 0 5.5 2.7 5.5 6.5S15.3 21 12 21s-5.5-3.2-5.5-7 2.2-6.5 5.5-6.5z', f: 'C' }, { d: 'M9 8a3 3 0 0 1 6 0z', f: OUT, s: 1.6 }, { d: 'M12 8.5V21', f: 'none', s: 1.6 }] },
  pencil: { c: '#FFD23F', l: [{ d: 'M15.5 3.5l5 5L9 20H4v-5z', f: 'C' }, { d: 'M4 15l5 5M13 6l5 5', f: 'none', s: 1.8 }, { d: 'M4 20l2.2-.6-1.6-1.6z', f: OUT, s: 0 }] },
  brush: { c: '#FF6B81', l: [...L2('M20.5 3.5L11.5 12.5', '#C98B4E', 2.8), { d: 'M11.8 12.2c1.6 1.6 1.4 3.6-.2 5.2-1.8 1.8-4.8 2.3-7.8 2.3 0-3 .5-6 2.3-7.8 1.6-1.6 4.1-1.3 5.7.3z', f: 'C' }] },
  note: { c: '#FFD23F', l: [{ d: 'M9 18V5l11-2v13', f: 'none', s: 2.2 }, { d: C(6.5, 18, 2.6) + C(17.5, 16, 2.6), f: 'C' }] },
  owl: { c: '#BDEFFF', l: [{ d: 'M6 4.5l3 2.6h6l3-2.6v9.5a6 6 0 0 1-12 0z', f: 'C' }, { d: C(9.4, 11.2, 2.3) + C(14.6, 11.2, 2.3), f: W, s: 1.5 }, { d: C(9.4, 11.2, 1) + C(14.6, 11.2, 1), f: OUT, s: 0 }, { d: 'M11 14.2h2l-1 1.7z', f: '#FF9F43', s: 1 }] },
  bat: { c: '#5C4A8A', l: [{ d: 'M12 9.5c-1-2-3-2.5-4.5-1.5C5.5 6.5 3 7 2 9.5c1.5-.2 2.6.4 3 1.5 1-.6 2.4-.4 3 .8 1-.8 2.5-.5 4 2.2 1.5-2.7 3-3 4-2.2.6-1.2 2-1.4 3-.8.4-1.1 1.5-1.7 3-1.5-1-2.5-3.5-3-5.5-1.5-1.5-1-3.5-.5-4.5 1.5z', f: 'C', s: 1.7 }, { d: C(10.8, 10.2, .7) + C(13.2, 10.2, .7), f: '#FF4D6D', s: 0 }] },
  bubble: { c: '#BDEFFF', l: [{ d: C(11, 13, 8), f: 'C' }, { d: 'M7 10a5 5 0 0 1 3.5-2.6', f: 'none', s: 2, sc: W }, { d: C(19.5, 4.5, 2), f: 'C', s: 1.5 }] },
  candy: { c: '#FF6B81', l: [{ d: 'M7.5 9.6L3 7v10l4.5-2.6zM16.5 9.6L21 7v10l-4.5-2.6z', f: '#FFB3C7', s: 1.7 }, { d: C(12, 12, 5), f: 'C' }, { d: 'M9.6 12.4a2.4 2.4 0 0 1 4.8-.8', f: 'none', s: 1.6, sc: W }] },
  trident: { c: '#FFD23F', l: L2('M12 21.5V5.5M6 3.5V8a6 6 0 0 0 12 0V3.5M12 2.5v3', 'C', 2.4) },
  card: { c: '#9B5DE5', l: [{ d: 'M6 3h12a1.5 1.5 0 0 1 1.5 1.5v15A1.5 1.5 0 0 1 18 21H6a1.5 1.5 0 0 1-1.5-1.5v-15A1.5 1.5 0 0 1 6 3z', f: 'C' }, { d: 'M12 7.5l1.3 2.8 3 .3-2.3 2 .7 3L12 14l-2.7 1.6.7-3-2.3-2 3-.3z', f: '#FFD23F', s: 1.3 }] },
  fountain: { c: '#29C5F6', l: [...L2('M12 14V6.5M12 6.5c-2.5 0-4.5 2-5 5.5M12 6.5c2.5 0 4.5 2 5 5.5', 'C', 2.2), { d: 'M3 14h18l-2 5.5H5z', f: '#9AA6C0' }, { d: C(12, 5, 1.7), f: 'C', s: 1.4 }] },
  comet: { c: '#FFD23F', l: [...L2('M3 21l8-8M3.5 15.5l6-3.5M8.5 20.5l3.5-6', '#FF9F43', 2.4), { d: C(15, 9, 5.2), f: 'C' }, { d: 'M12.8 7.4a2.6 2.6 0 0 1 2.4-1.4', f: 'none', s: 1.6, sc: W }] },
  castle: { c: '#9AA6C0', l: [{ d: 'M12 9V3.5l3.6 1.6L12 6.6', f: '#FF4D6D', s: 1.6 }, { d: 'M4 21V9h3v2h2.5V9h5v2H17V9h3v12z', f: 'C' }, { d: 'M10 21v-4a2 2 0 0 1 4 0v4z', f: OUT, s: 0 }] },
  map: { c: '#FFF3C4', l: [{ d: 'M3 6l5.5-2.5 7 2.5L21 3.5V18l-5.5 2.5-7-2.5L3 20.5z', f: 'C' }, { d: 'M8.5 3.5V18M15.5 6v14.5', f: 'none', s: 1.5 }, { d: 'M10.6 10l2.4 2.4m0-2.4-2.4 2.4', f: 'none', s: 1.8, sc: '#FF4D6D' }] },
  paw: { c: '#C98B4E', l: [{ d: 'M12 12.6c3 0 5.5 2.6 5.5 5 0 1.8-1.6 2.8-3 2.8-1 0-1.6-.6-2.5-.6s-1.5.6-2.5.6c-1.4 0-3-1-3-2.8 0-2.4 2.5-5 5.5-5z', f: 'C', s: 1.8 }, { d: C(5.6, 10.4, 2) + C(9.4, 6.4, 2) + C(14.6, 6.4, 2) + C(18.4, 10.4, 2), f: 'C', s: 1.6 }] },
  star: { c: '#FFD23F', l: [{ d: 'M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17l-5.9 3.3 1.3-6.5L2.5 9.3l6.6-.8z', f: 'C' }, { d: 'M9.4 9.6l1.6-.2', f: 'none', s: 1.6, sc: W }] },
  up: { c: '#57D9A3', l: [{ d: 'M12 3.2l7.6 8.2H15v9.1H9v-9.1H4.4z', f: 'C' }] },
  chest: { c: '#C98B4E', l: [{ d: 'M3.5 10V8A3.5 3.5 0 0 1 7 4.5h10A3.5 3.5 0 0 1 20.5 8v2z', f: 'C' }, { d: 'M3.5 10h17v10h-17z', f: '#A66A35' }, { d: 'M10.4 8.6h3.2v4.4h-3.2z', f: '#FFD23F', s: 1.5 }] },
  ticket: { c: '#FFD23F', l: [{ d: 'M3 7h18v3.2a1.8 1.8 0 0 0 0 3.6V17H3v-3.2a1.8 1.8 0 0 0 0-3.6z', f: 'C' }, { d: 'M15 8.5v1.6M15 11.2v1.6M15 13.9v1.6', f: 'none', s: 1.5 }] },
  chevL: { c: 'currentColor', l: [{ d: 'M15 4.5L7.5 12l7.5 7.5', f: 'none', s: 3.6, sc: 'C' }] },
  chevR: { c: 'currentColor', l: [{ d: 'M9 4.5l7.5 7.5L9 19.5', f: 'none', s: 3.6, sc: 'C' }] },
  arrowR: { c: 'currentColor', l: [{ d: 'M3.5 12h15M13 5.5l6.5 6.5-6.5 6.5', f: 'none', s: 3.2, sc: 'C' }] },
  eye: { c: W, l: [{ d: 'M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z', f: 'C' }, { d: C(12, 12, 3.2), f: OUT, s: 0 }, { d: C(13, 11, 1), f: W, s: 0 }] },
  envelope: { c: '#FF9FB8', l: [{ d: 'M3 5.5h18v13H3z', f: W }, { d: 'M3 6l9 7 9-7', f: 'none', s: 2 }, { d: 'M12 18.6s-3.4-2-3.4-4.2a1.8 1.8 0 0 1 3.4-.8 1.8 1.8 0 0 1 3.4.8c0 2.2-3.4 4.2-3.4 4.2z', f: 'C', s: 1.2 }] },
  question: { c: '#8E7CE0', l: [{ d: C(12, 12, 9.5), f: 'C' }, { d: 'M9.2 9.5a2.8 2.8 0 1 1 4 2.6c-.8.4-1.2 1-1.2 1.9', f: 'none', s: 2.4, sc: W }, { d: C(12, 17.2, 1.3), f: W, s: 0 }] },
  dice: { c: W, l: [{ d: 'M5 3.5h14A1.5 1.5 0 0 1 20.5 5v14a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V5A1.5 1.5 0 0 1 5 3.5z', f: 'C' }, { d: C(8.4, 8.4, 1.6) + C(12, 12, 1.6) + C(15.6, 15.6, 1.6), f: OUT, s: 0 }] },
  flag: { c: '#FF4D6D', l: [{ d: 'M5 3.5h12l-2.6 4L17 11.5H5z', f: 'C' }, { d: 'M5 21.5V3', f: 'none', s: 2.4 }] },
  fist: { c: '#FFC9A8', l: [{ d: 'M5.5 11V8.6a1.8 1.8 0 0 1 3.6 0V7.4a1.8 1.8 0 0 1 3.6 0v.4a1.8 1.8 0 0 1 3.6 0v1.4a1.8 1.8 0 0 1 3.4.9v4.6c0 3.6-2.8 6.3-6.5 6.3h-1.6c-3.4 0-6.1-2.7-6.1-6.1z', f: 'C' }, { d: 'M9.1 8.6v2.6M12.7 7.8v3M16.3 8v3', f: 'none', s: 1.5 }] },
  target: { c: '#FF4D6D', l: [{ d: C(12, 12, 9), f: W }, { d: C(12, 12, 5.6), f: 'C', s: 1.6 }, { d: C(12, 12, 2.2), f: W, s: 1.4 }] },
  quill: { c: '#3B2D54', l: [{ d: 'M20 3.5c-6 .5-11 5-12.5 11.5L6 20.5l3-4c5-1 9.5-5.5 11-13z', f: W }, { d: 'M6 20.5l7.4-9.4', f: 'none', s: 1.6, sc: 'C' }] },
  column: { c: '#E8E2F5', l: [{ d: 'M3.5 8.5L12 3.5l8.5 5z', f: 'C' }, { d: 'M7 10v8M12 10v8M17 10v8', f: 'none', s: 2.6 }, { d: 'M4.5 9h15M4.5 19h15M3 21.5h18', f: 'none', s: 2 }] },
  palette: { c: '#FFF3C4', l: [{ d: 'M12 3a9 9 0 0 0 0 18c1.4 0 2-1 1.6-2.1-.4-1.2.4-2.4 1.7-2.4H18a3.5 3.5 0 0 0 3.5-3.5C21.5 7 17.3 3 12 3z', f: 'C' }, { d: C(7.5, 11, 1.5), f: '#FF4D6D', s: 1 }, { d: C(10, 7, 1.5), f: '#FFD23F', s: 1 }, { d: C(15, 7, 1.5), f: '#29C5F6', s: 1 }, { d: C(17.5, 11, 1.5), f: '#57D9A3', s: 1 }] },
  tap: { c: '#FFF3C4', l: [{ d: 'M9.5 13V4.5a1.6 1.6 0 0 1 3.2 0V11l4.8.9c1.4.3 2.3 1.6 2.1 3l-.6 4.1c-.2 1.4-1.4 2.5-2.9 2.5h-4.3c-1 0-1.9-.5-2.4-1.3L5.6 16.4a1.5 1.5 0 0 1 2.4-1.8z', f: 'C' }] },
  cross: { c: '#4AE3B5', l: [{ d: 'M9 3.5h6v5.5h5.5v6H15v5.5H9V15H3.5V9H9z', f: 'C' }, { d: 'M10.6 5.2h2.8', f: 'none', s: 1.5, sc: W }] },
  wing: { c: '#FFF3C4', l: [{ d: 'M3 13c3-6 9-9 18-9-1 6-5 11-11 12l2-3-4 1.5 1.5-3z', f: 'C' }] },
};

// ---------- Interfaz (DOM) ----------
// svgIcon('lock') → '<svg class="ki ki-lock">…</svg>'. color: acento opcional (relleno 'C').
const SVG_CACHE = new Map();
export function svgIcon(name, color = null, cls = '') {
  const I = ICONS[name];
  if (!I) return '';
  const key = name + '|' + (color || '') + '|' + cls;
  let s = SVG_CACHE.get(key);
  if (s) return s;
  const acc = color || I.c;
  const paint = (v) => (v === 'C' ? acc : v);
  s = `<svg class="ki ki-${name}${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">${I.l.map((p) => {
    const sw = p.s === undefined ? 2 : p.s;
    return `<path d="${p.d}" fill="${paint(p.f || 'none')}"${sw ? ` stroke="${paint(p.sc || OUT)}" stroke-width="${sw}"` : ''}${p.a ? ` opacity="${p.a}"` : ''}/>`;
  }).join('')}</svg>`;
  SVG_CACHE.set(key, s);
  return s;
}
export const hasIcon = (name) => !!ICONS[name];
// ic('flask') → <svg>; cualquier otro texto/HTML pasa tal cual (sprites con fallback, etiquetas)
export const ic = (v, color = null, cls = '') => (typeof v === 'string' && ICONS[v] ? svgIcon(v, color, cls) : v ?? '');

// Título con ícono: '@lock MAESTRÍA ★★' → [svg, 'MAESTRÍA ★★']. Para toasts y banners (texto escapado).
export function splitIconTitle(t) {
  const m = /^@([a-zA-Z]+)\s+/.exec(t || '');
  return m && ICONS[m[1]] ? [m[1], t.slice(m[0].length)] : [null, t || ''];
}
// Quita el prefijo '@icono ' (resúmenes en texto plano)
export const plainTitle = (t) => splitIconTitle(t)[1];

// ---------- Canvas ----------
// drawIcon(ctx, 'flask', x, y, size): centrado en (x, y), size = lado en px del mundo. Path2D en caché.
const P2D = new Map();
const path2d = (d) => { let p = P2D.get(d); if (!p) { p = new Path2D(d); P2D.set(d, p); } return p; };
export function drawIcon(ctx, name, x, y, size, color = null, alpha = 1) {
  const I = ICONS[name];
  if (!I) return false;
  const acc = color || (I.c === 'currentColor' ? '#FFFFFF' : I.c);
  const k = size / 24;
  ctx.save();
  ctx.translate(x - size / 2, y - size / 2);
  ctx.scale(k, k);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const p of I.l) {
    const pp = path2d(p.d);
    ctx.globalAlpha = alpha * (p.a || 1);
    const f = p.f === 'C' ? acc : p.f;
    if (f && f !== 'none') { ctx.fillStyle = f; ctx.fill(pp); }
    const sw = p.s === undefined ? 2 : p.s;
    if (sw) { ctx.lineWidth = sw; ctx.strokeStyle = p.sc === 'C' ? acc : p.sc || OUT; ctx.stroke(pp); }
  }
  ctx.restore();
  return true;
}
