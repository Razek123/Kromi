// Copia del progreso de la Beta en player_progress/{uid} (colección aparte: en la v1.0 se reinicia a 0
// sin tocar usernames ni founder_rewards). El guardado LOCAL sigue siendo la fuente de verdad: esto
// solo sube un resumen, como mucho cada 90 s, al volver al Santuario y sin bloquear nunca el juego.
import { save } from '../storage.js';
import { rankPoints } from '../ranks.js';
import { beta, betaReady, authApi, APP_VERSION } from './betaShared.js';
import { LOCAL_DEV } from './localDev.js';
import { publicProfile } from '../profile.js';
import { achSnapshot } from '../achievements.js';
import { suspendSnapshot } from '../abyssSave.js';
import { purchasesSnapshot, mergeCloudPurchases } from '../billing.js';
import { telemetrySnapshot, mergeCloudTelemetry, telemetrySynced } from '../telemetry.js';
import { platformName } from '../platform.js';

const MIN_GAP = 90000;
let lastAt = 0, busy = false, pulled = false;

export function progressSnapshot() {
  const T = telemetrySnapshot();   // LiveOps: tiempo de juego, días activos y recibos (telemetry.js)
  return {
    pradera: { grietas: [...save.purified], fragmentos: save.fragments.length, tintero: !!save.boss },
    jardin: { reina: !!save.reina, probar: !!save.tryW2 },
    cartas: { evoluciones: [...save.evos], reacciones: [...(save.seenUnlocks || [])] },
    abismoRecord: save.abyssBest | 0,
    abismoHitos: (save.abyssMs || []).slice(0, 5),
    maestria: { pradera: save.mastery?.pradera | 0, jardin: save.mastery?.jardin | 0, fortaleza: save.mastery?.fortaleza | 0 },
    fortaleza: { monocromo: !!save.monocromo },
    rango: { puntos: rankPoints(), ...save.rank },
    finales: [...save.endings],
    nivelXp: save.xp | 0,
    companero: save.companion || '',
    ajustes: { moveControl: save.settings?.moveControl || 'floating' },
    // Beta · Drops de Jefes (un solo campo: player_progress tiene tope de 40 campos)
    drops: { tinta: save.drops?.tinta ?? 0, prisma: save.drops?.prisma ?? 0, obsidiana: save.drops?.obsidiana ?? 0, sellos: save.drops?.sellos ?? 0, reclamados: [...(save.drops?.claimed || [])] },
    // Kromi v1.0: Asalto de Jefes y Lienzo Cero
    asaltoJefes: { mejorCs: save.rush.best | 0, victorias: save.rush.wins | 0 },
    lienzoCero: !!save.lienzo,
    // v1.0 FASE 2: Abismo PRO (Ecos, Altar, incursión guardada), Pesadilla y Logros (3 campos más: < 40)
    abismoPro: { ecos: save.abyssEchoes | 0, altar: { ...save.abyssUp }, bendiciones: [...save.abyssBless], pausa: suspendSnapshot() },
    pesadilla: { ...save.nightmare },
    logros: achSnapshot(),
    // v1.0 FASE 3: VIP Sin Anuncios y compras no consumibles (se suman en cualquier equipo de la cuenta)
    compras: { ...purchasesSnapshot(), ...(T && { ordenes: T.ordenes, vipRegalo: T.vipRegalo }) },
    ...(T && { playTimeSec: T.playTimeSec, actividad: T.actividad }),
    plataforma: platformName,
    // Beta · Perfil de Pintor: espejo compacto (el documento completo va a users/{uid}/publicProfile/card)
    perfil: (({ title, banner, level, rank, founder, skin, trail }) => ({ titulo: title, estandarte: banner, nivel: level, rango: rank.n, fundador: founder, aspecto: skin, estela: trail }))(publicProfile()),
    clientVersion: APP_VERSION,
  };
}

// La UI (Santuario) puede refrescarse cuando llegan compras de la nube
let onPurchasesPulled = null;
export const setPurchasesPulledHook = (fn) => { onPurchasesPulled = fn; };

export async function queueProgressSync(force = false) {
  if (LOCAL_DEV || !betaReady() || beta.offline || busy) return;   // Sandbox Local: nunca sube nada
  const now = Date.now();
  if (!force && now - lastAt < MIN_GAP) return;
  lastAt = now;
  busy = true;
  try {
    const api = await authApi();
    // Una vez por sesión: lo comprado en otro equipo (p. ej. VIP en Android) se suma antes de subir
    if (!pulled) {
      pulled = true;
      const cloud = await api.loadPlayerProgress?.().catch(() => null);
      mergeCloudTelemetry(cloud);
      if (mergeCloudPurchases(cloud?.compras)) onPurchasesPulled?.();
    }
    const snap = progressSnapshot();
    if (await api.savePlayerProgress(snap)) telemetrySynced(snap.playTimeSec);
    await api.savePublicProfile(publicProfile());
  } catch { /* sin red: se reintenta en la próxima visita */ }
  busy = false;
}
