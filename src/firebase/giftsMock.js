// SIMULADOR de player_gifts · solo desarrollo local / vista previa (MOCK). El Panel Maestro simulado escribe en la
// misma clave de localStorage, así que un regalo enviado en /admin aparece en /jugar del mismo navegador.
import { beta } from './betaShared.js';

export const GIFTS_KEY = 'kromi_gifts_mock_v1';
export const readGifts = () => { try { return JSON.parse(localStorage.getItem(GIFTS_KEY)) || []; } catch { return []; } };
export const writeGifts = (a) => localStorage.setItem(GIFTS_KEY, JSON.stringify(a));
const mine = () => readGifts().filter((g) => g.uid === beta.uid);

export async function listGifts() { return mine().filter((g) => !g.claimed); }
export async function getGift(id) { return mine().find((g) => g.id === id) || null; }
export async function claimGift(id, nonce) {
  const all = readGifts(), g = all.find((x) => x.id === id && x.uid === beta.uid);
  if (!g || g.claimed) throw Object.assign(new Error('denied'), { code: 'permission-denied' });
  Object.assign(g, { claimed: true, claimedAt: Date.now(), claimNonce: nonce });
  writeGifts(all);
}
