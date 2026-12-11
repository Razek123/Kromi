// Respaldo de Partida (Ajustes): exporta el guardado como código de texto e importa uno validado.
//   Formato: KROMI1:<base64 del JSON en UTF-8>.<checksum FNV-1a 32 bits en hex (8 chars) del base64>
// Al importar se comprueban prefijo, checksum, JSON y forma mínima del guardado ANTES de sobrescribir;
// luego se escribe tal cual y se recarga (loadSave hace la migración segura de siempre).
import { save, writeSave, replaceSave } from './storage.js';

const PREFIX = 'KROMI1:';

function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, '0');
}
const toB64 = (txt) => { const b = new TextEncoder().encode(txt); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };
const fromB64 = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0)));

export function exportCode() {
  writeSave();
  const b64 = toB64(JSON.stringify(save));
  return `${PREFIX}${b64}.${fnv1a(b64)}`;
}

// Devuelve { ok: true, data } o { ok: false, why }
export function checkCode(code) {
  const s = String(code || '').replace(/\s+/g, '');
  if (!s.startsWith(PREFIX)) return { ok: false, why: 'El código debe empezar con KROMI1:' };
  const body = s.slice(PREFIX.length), dot = body.lastIndexOf('.');
  if (dot < 1) return { ok: false, why: 'Código incompleto.' };
  const b64 = body.slice(0, dot), sum = body.slice(dot + 1).toLowerCase();
  if (fnv1a(b64) !== sum) return { ok: false, why: 'El código está dañado (checksum no coincide).' };
  let data = null;
  try { data = JSON.parse(fromB64(b64)); } catch { return { ok: false, why: 'El código no se pudo leer.' }; }
  const valid = data && typeof data === 'object' && !Array.isArray(data) && Number.isFinite(data.essence) &&
    Array.isArray(data.purified) && data.upgrades && typeof data.upgrades === 'object' && data.cos && typeof data.cos === 'object';
  if (!valid) return { ok: false, why: 'El código no es una partida de KROMI.' };
  return { ok: true, data };
}

export function importCode(code) {
  const r = checkCode(code);
  if (!r.ok) return r;
  if (!replaceSave(r.data)) return { ok: false, why: 'No se pudo guardar en este navegador.' };
  setTimeout(() => location.reload(), 350);
  return { ok: true };
}

// Copia al portapapeles (API moderna si hay contexto seguro; si no, selección + execCommand)
export async function copyText(txt, field) {
  try { if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(txt); return true; } } catch { /* respaldo */ }
  try {
    field.value = txt; field.focus(); field.select(); field.setSelectionRange(0, txt.length);
    return document.execCommand('copy');
  } catch { return false; }
}
