// v1.0 FASE 3 — Anuncios con recompensa (AdMob). SOLO voluntarios: sin intersticiales ni banners.
// 4 ubicaciones (IDs por variables de entorno; si faltan, el ID oficial de PRUEBA de Google):
//   daily   Cofre Diario Gratis (Tienda/Santuario): 1 vez al día, Esencia + Gemas.
//   revive  Revivir 1 vez por incursión (derrota en Campaña; no en Asalto de Jefes ni Pesadilla).
//   reroll  Dado Extra: 1 cambio de cartas gratis por incursión.
//   double  Esencia x2 en la pantalla de victoria / fin de incursión.
// Comportamiento:
//   · VIP (save.vipNoAds) → botón «RECLAMAR (VIP)» y entrega inmediata, en cualquier plataforma.
//   · Simulador (VITE_LOCAL_DEV_MODE=true) → cuenta regresiva limpia de 2 s en lugar del anuncio.
//   · Android nativo → plugin AdMob de Capacitor (platform.js).
//   · iPhone / Web → el Cofre Diario es gratis (enfriamiento de 24 h); los otros 3 botones se ocultan salvo VIP.
import { save, writeSave } from './storage.js';
import { player } from './player.js';
import { canUseAdMob, nativePlugin, SIMULATOR } from './platform.js';
import { isVip } from './billing.js';
import './ui/ads.css';
import { svgIcon } from './ui/icons.js';

const TEST_REWARDED = 'ca-app-pub-3940256099942544/5224354917';   // ID oficial de prueba de Google (rewarded)
const env = import.meta.env;
export const AD_UNITS = {
  daily: env.VITE_ADMOB_REWARD_DAILY || TEST_REWARDED,
  revive: env.VITE_ADMOB_REWARD_REVIVE || TEST_REWARDED,
  reroll: env.VITE_ADMOB_REWARD_REROLL || TEST_REWARDED,
  double: env.VITE_ADMOB_REWARD_DOUBLE || TEST_REWARDED,
};
const isTestUnit = (id) => id === TEST_REWARDED;

export const DAILY_MS = 24 * 3600 * 1000;
export const DAILY_REWARD = { essence: 120, gems: 10 };

// ¿Se muestra el botón de esta ubicación?
export function adAvailable(placement) {
  if (isVip()) return true;
  if (placement === 'daily') return true;   // en iPhone/Web el cofre es gratis con enfriamiento
  return canUseAdMob;
}
// Texto del botón según el caso
export function adLabel(placement, verb = 'RECLAMAR') {
  if (isVip()) return `${verb} (VIP)`;
  if (canUseAdMob) return `${verb} · VER ANUNCIO`;
  return placement === 'daily' ? `${verb} GRATIS` : verb;
}
// Ícono pequeño del botón (corona VIP / pantalla de anuncio)
export const adIcon = () => (isVip() ? svgIcon('crown') : canUseAdMob ? svgIcon('timer') : svgIcon('gem'));

// ---------- AdMob nativo ----------
let inited = false;
async function initNative(A) {
  if (inited) return;
  inited = true;
  try { await A.initialize?.({ initializeForTesting: Object.values(AD_UNITS).every(isTestUnit) }); } catch { /* sigue: prepare dirá si no hay red */ }
}
async function showNative(placement) {
  const A = nativePlugin('AdMob');
  if (!A?.prepareRewardVideoAd || !A?.showRewardVideoAd) return false;
  await initNative(A);
  try {
    const adId = AD_UNITS[placement] || TEST_REWARDED;
    await A.prepareRewardVideoAd({ adId, isTesting: isTestUnit(adId) });
    const r = await A.showRewardVideoAd();
    // El plugin resuelve con el ítem de recompensa solo si el anuncio se vio completo
    return !!r && (r.amount == null || r.amount > 0);
  } catch { return false; }
}

// ---------- Simulador: cuenta regresiva de 2 s ----------
function simulate(placement) {
  return new Promise((done) => {
    const o = document.createElement('div');
    o.className = 'ad-sim';
    o.innerHTML = `<div class="ad-box"><small>SIMULADOR DE ANUNCIO · ${placement.toUpperCase()}</small><b>2</b><i><em></em></i><span>Recompensa en camino…</span></div>`;
    o.addEventListener('pointerdown', (e) => e.stopPropagation());
    document.body.appendChild(o);
    const t0 = performance.now(), D = 2000, num = o.querySelector('b'), bar = o.querySelector('em');
    const step = (t) => {
      const k = Math.min(1, (t - t0) / D);
      num.textContent = Math.max(1, Math.ceil((1 - k) * 2));
      bar.style.transform = `scaleX(${k})`;
      if (k < 1) requestAnimationFrame(step);
      else { o.remove(); done(true); }
    };
    requestAnimationFrame(step);
  });
}

// Pide la recompensa: true si se debe entregar. VIP: inmediato. Nunca lanza.
let busy = false;
export async function rewarded(placement) {
  if (busy) return false;
  if (isVip()) return true;
  if (!canUseAdMob) return placement === 'daily';   // iPhone/Web: solo el cofre (sin anuncio)
  busy = true;
  try { return SIMULATOR ? await simulate(placement) : await showNative(placement); } finally { busy = false; }
}

// ---------- Cofre Diario ----------
export const dailyLeft = (now = Date.now()) => Math.max(0, (save.dailyChest || 0) + DAILY_MS - now);
export const dailyReady = () => dailyLeft() === 0;
export function fmtLeft(ms) {
  const m = Math.ceil(ms / 60000), h = Math.floor(m / 60);
  return h > 0 ? `${h} h ${String(m % 60).padStart(2, '0')} min` : `${m} min`;
}
// Devuelve la recompensa entregada o null
export async function claimDailyChest() {
  if (!dailyReady()) return null;
  if (!(await rewarded('daily'))) return null;
  if (!dailyReady()) return null;   // doble toque
  save.dailyChest = Date.now();
  player.essence += DAILY_REWARD.essence; save.essence = player.essence;
  save.gems += DAILY_REWARD.gems;
  writeSave();
  return { ...DAILY_REWARD };
}
