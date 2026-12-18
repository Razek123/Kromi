// Copia del progreso de la Beta en player_progress/{uid} (colección aparte: en la v1.0 se reinicia a 0
// sin tocar usernames ni founder_rewards). El guardado LOCAL sigue siendo la fuente de verdad: esto
// solo sube un resumen, como mucho cada 90 s, al volver al Santuario y sin bloquear nunca el juego.
import { save } from '../storage.js';
import { rankPoints } from '../ranks.js';
import { beta, betaReady, authApi, APP_VERSION } from './betaShared.js';
import { LOCAL_DEV } from './localDev.js';

const MIN_GAP = 90000;
let lastAt = 0, busy = false;

export function progressSnapshot() {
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
    // Kromi v1.0: Botín de Jefes (save.bossDrops), Asalto de Jefes y Lienzo Cero (3 campos: player_progress admite ≤ 40)
    bossDrops: { ink: save.bossDrops.ink | 0, prism: save.bossDrops.prism | 0, obsidian: save.bossDrops.obsidian | 0, seals: save.bossDrops.seals | 0, claimed: [...save.bossDrops.claimed] },
    asaltoJefes: { mejorCs: save.rush.best | 0, victorias: save.rush.wins | 0 },
    lienzoCero: !!save.lienzo,
    clientVersion: APP_VERSION,
  };
}

export async function queueProgressSync(force = false) {
  if (LOCAL_DEV || !betaReady() || beta.offline || busy) return;   // Sandbox Local: nunca sube nada
  const now = Date.now();
  if (!force && now - lastAt < MIN_GAP) return;
  lastAt = now;
  busy = true;
  try { await (await authApi()).savePlayerProgress(progressSnapshot()); } catch { /* sin red: se reintenta en la próxima visita */ }
  busy = false;
}
