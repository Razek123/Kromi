// SIMULADOR del Panel Maestro · solo desarrollo local / vista previa (MOCK): datos inventados, nada toca Firebase.
// Comparte los regalos con el juego simulado (giftsMock.js). @DevArkaden es la sesión del Sandbox Local, y su tiempo
// y sus compras simuladas salen de la telemetría real de este navegador.
import { readGifts, writeGifts } from '../firebase/giftsMock.js';
import { dayKey } from '../data/liveops.js';

const D = 86400000, FB = 'kromi_admin_mock_feedback';
const wait = (t = 200) => new Promise((r) => setTimeout(r, t));
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const NAMES = ['PrismaLu', 'TintaNegra', 'Gotita_07', 'MaxAlquimia', 'Fundador_01', 'NubeAcida', 'Cristalina', 'ReyBarril', 'PintorZen', 'Solaria', 'Kiwi_MX', 'DashMaster', 'Obsidiana9', 'Lila_Prisma', 'ElTintero', 'Marea', 'Zafiro_22', 'Brocha', 'NeonSur', 'Violeta_X', 'Pixelin', 'Cometa', 'Ambar_01', 'Jaleo'];
const SKU = ['kromi_vip_no_ads', 'kromi_welcome_pack', 'kromi_gems_small', 'kromi_gems_mega'];

function build() {
  seed = 7;
  const now = Date.now(), out = { users: [], testers: [], progress: [], feedback: [], gifts: [], failed: [] };
  NAMES.forEach((name, i) => {
    const id = i === 4 ? 'mock-uid-fundador' : `demo-uid-${String(i).padStart(2, '0')}`, email = `${name.toLowerCase()}@example.com`, founder = i < 9;
    out.users.push({ id, uid: id, username: name, email, isFounder: founder });
    if (i < 14) out.testers.push({ id: email, uid: id, username: name, activo: true, betaRewardsUnlocked: true });
    const dias = {}, lastAgo = i < 2 ? ri(0, 4) * 60000 : i < 9 ? ri(1, 22) * 3600000 : ri(1, 25) * D;
    let total = 0;
    for (let d = Math.ceil(lastAgo / D); d < 32; d++) if (rnd() < 0.42) { const s = ri(300, 6200); dias[dayKey(now - d * D)] = s; total += s; }
    const rango = { rooms: ri(10, 260), waves: ri(0, 180), bosses: ri(0, 22) }, ordenes = [];
    for (let k = 0; k < SKU.length; k++) if (rnd() < [0.4, 0.3, 0.36, 0.2][k]) ordenes.push({ id: `o${i}${k}`, sku: SKU[k], at: now - ri(0, 29) * D - ri(0, 8) * 3600000, canal: rnd() < 0.6 ? 'play' : 'sim' });
    if (i === 11) ordenes.push({ id: 'opaque', sku: '', at: now - 3 * D, canal: 'play' });
    const skus = ordenes.map((o) => o.sku).filter((s) => s === SKU[0] || s === SKU[1]);
    out.progress.push({
      id, uid: id, updatedAt: now - lastAgo, rango, nivelXp: ri(200, 24000), abismoRecord: ri(0, 46), perfil: { nivel: ri(2, 40), fundador: founder },
      pradera: { tintero: rnd() < 0.7 }, jardin: { reina: rnd() < 0.45 }, fortaleza: { monocromo: rnd() < 0.25 }, lienzoCero: rnd() < 0.1,
      compras: { vipNoAds: skus.includes(SKU[0]), skus, ordenes }, clientVersion: '2.0.0-beta.1',
      ...(i % 5 === 3 ? {} : { playTimeSec: total, actividad: { dias, previoEst: i % 4 === 0 ? 5400 : 0 }, plataforma: ['android', 'ios-pwa', 'web', 'android-web'][i % 4] }),
    });
  });
  for (let i = 0; i < 6; i++) out.testers.push({ id: `cupo${i}@example.com`, activo: i < 5, username: null });
  // Sesión del Sandbox Local
  let t = {}, sv = {};
  try { t = JSON.parse(localStorage.getItem('kromi_telemetry_v1'))?.['local-dev'] || {}; sv = JSON.parse(localStorage.getItem('kromi_save_v1')) || {}; } catch { /* sin datos */ }
  out.users.push({ id: 'local-dev', uid: 'local-dev', username: 'DevArkaden', email: 'dev@localhost', isFounder: true });
  out.progress.push({ id: 'local-dev', uid: 'local-dev', updatedAt: now - 20 * 60000, rango: sv.rank, nivelXp: sv.xp, abismoRecord: sv.abyssBest, pradera: { tintero: sv.boss }, jardin: { reina: sv.reina }, fortaleza: { monocromo: sv.monocromo },
    compras: { vipNoAds: sv.vipNoAds, skus: sv.purchases || [], ordenes: t.orders || [], vipRegalo: t.giftVip }, playTimeSec: t.total || 0, actividad: { dias: t.days || {}, previoEst: t.prev || 0 }, plataforma: 'web', clientVersion: 'sandbox' });
  const TXT = [['bug', 2, 'En el Jardín de Cristal el portal no se abrió al limpiar la sala y tuve que salir.'], ['opinion', 5, 'Me encanta la alquimia, las reacciones se sienten muy bien en el celular.'], ['sugerencia', 4, 'Estaría bueno poder ver el daño de cada carta antes de elegirla.'],
    ['bug', 3, 'El sonido se corta al volver de una llamada en iPhone.'], ['opinion', 4, 'El Abismo engancha. Los jefes podrían avisar un poco más sus ataques.'], ['sugerencia', 5, 'Un modo cooperativo con un amigo, por favor.'], ['bug', 1, 'Perdí la racha diaria aunque sí entré ayer.']];
  let st = {};
  try { st = JSON.parse(localStorage.getItem(FB)) || {}; } catch { /* nada */ }
  TXT.forEach(([categoria, rating, mensaje], i) => { const u = out.users[i * 2]; out.feedback.push({ id: `fb${i}`, uid: u.id, username: u.username, email: u.email, categoria, rating, mensaje, contexto: 'Otro', appVersion: '2.0.0-beta.1', platform: 'iOS · PWA · 844x390', timestamp: now - (i * 1.7 + 0.2) * D, estado: st[`fb${i}`] }); });
  out.gifts = readGifts();
  return out;
}

export const mock = true;
export async function restore() { return { uid: 'mock-admin', email: 'panel simulado' }; }
export async function login() { return restore(); }
export async function refresh() { /* sin sesión */ }
export async function idToken() { return ''; }
export async function logout() { /* sin sesión */ }
export async function loadAll() { await wait(); return build(); }
export async function setFeedbackStatus(id, estado) { await wait(); let st = {}; try { st = JSON.parse(localStorage.getItem(FB)) || {}; } catch { /* nada */ } st[id] = estado; localStorage.setItem(FB, JSON.stringify(st)); }
export async function findUser() { await wait(); return null; }
export async function sendGift(g) {
  await wait();
  const id = `g${Date.now().toString(36)}`;
  writeGifts([...readGifts(), { ...g, id, sentBy: 'mock-admin', createdAt: Date.now(), claimed: false }]);
  return id;
}
