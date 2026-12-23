// Fundadores (Beta Final): vinculación de correo real, Bóveda y los 2 Aspectos exclusivos.
//   skin_proto     Kromi Prototipo · al vincular el correo (founder_rewards/{username_lower}.skinsEarned)
//   skin_prisma01  Kromi Prisma 01 · al vencer a Lord Monocromo (3-3) en la Beta
// El guardado LOCAL desbloquea al instante; Firestore (o el simulador del Sandbox) guarda el derecho
// permanente para reclamarlo en la v1.0. Sin red no se pierde nada: syncFounder() reintenta al abrir la Bóveda.
import { save, writeSave } from './storage.js';
import { grantAspect } from './customization.js';
import { authApi, FOUNDER_LINK_SKIN, FOUNDER_BOSS_SKIN } from './firebase/betaShared.js';

const FOUNDER_IDS = [FOUNDER_LINK_SKIN, FOUNDER_BOSS_SKIN];
export const isLinked = () => !!save.founderLink;
export const hasSkin = (id) => save.unlockedSkins.includes(id);
export const prismaEarned = () => !!save.monocromo;

// Desbloqueo local (Vestidor con su punto rojo). → true si es nuevo
export function unlockFounderSkin(id) {
  if (!FOUNDER_IDS.includes(id) || save.unlockedSkins.includes(id)) return false;
  save.unlockedSkins.push(id);
  grantAspect(id);
  writeSave();
  return true;
}
// Quien ya venció a Lord Monocromo antes de esta versión recibe Prisma 01 igual
export function retroFounder() { if (prismaEarned()) unlockFounderSkin(FOUNDER_BOSS_SKIN); }

// Formulario de vinculación → { ok, error?, username, email, pendingVerify, fresh }
export async function linkAccount(form) {
  let r;
  try { r = await (await authApi()).linkFounderAccount(form); } catch { r = { ok: false, error: 'Sin conexión. Vuelve a intentar.' }; }
  if (!r?.ok) return r || { ok: false, error: 'No pudimos vincular tu correo.' };
  save.founderLink = { username: r.username, email: r.email, at: Date.now() };
  save.founderCloudPending = !!r.cloudPending;
  if (!r.cloudPending && !save.founderSynced.includes(FOUNDER_LINK_SKIN)) save.founderSynced.push(FOUNDER_LINK_SKIN);
  const fresh = unlockFounderSkin(FOUNDER_LINK_SKIN);
  for (const s of r.skinsEarned || []) unlockFounderSkin(s);
  writeSave();
  syncFounder();   // Prisma 01 si ya venció a Lord Monocromo (sin esperar)
  return { ...r, fresh };
}

// Sube los hitos pendientes y baja lo que la cuenta ya tenía (otro dispositivo). → documento de la Bóveda | null
let syncing = null;
export function syncFounder() {
  if (!save.founderLink) return Promise.resolve(null);
  return (syncing ||= (async () => {
    try {
      const api = await authApi(), name = save.founderLink.username;
      if (save.founderCloudPending) {   // la Bóveda aún no existe en la nube: se crea ahora (si las reglas ya lo permiten)
        const w = await api.saveFounderVault(save.founderLink);
        if (!w?.ok) return null;
        save.founderCloudPending = false;
        if (!save.founderSynced.includes(FOUNDER_LINK_SKIN)) save.founderSynced.push(FOUNDER_LINK_SKIN);
        writeSave();
      }
      if (prismaEarned() && !save.founderSynced.includes(FOUNDER_BOSS_SKIN) && await api.earnFounderSkin(name, FOUNDER_BOSS_SKIN)) save.founderSynced.push(FOUNDER_BOSS_SKIN);
      const v = await api.loadFounderVault(name);
      for (const s of v?.skinsEarned || []) { unlockFounderSkin(s); if (!save.founderSynced.includes(s)) save.founderSynced.push(s); }
      writeSave();
      return v;
    } catch { return null; } finally { syncing = null; }
  })());
}

// Lord Monocromo cae: Prisma 01 local al instante y, si hay cuenta vinculada, en founder_rewards.
// → { fresh, synced: Promise<boolean> }
export function earnPrisma01() {
  const fresh = unlockFounderSkin(FOUNDER_BOSS_SKIN);
  const synced = isLinked() ? syncFounder().then(() => save.founderSynced.includes(FOUNDER_BOSS_SKIN)) : Promise.resolve(false);
  return { fresh, synced };
}
