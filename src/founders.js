// Beneficios de Fundador al entrar a Kromi v1.0 (una sola vez por guardado: save.founderV1).
// Fundador = tester de la Beta Cerrada: documento founder_rewards/{uid} elegible (beta.founder), correo
// vinculado en la Bóveda (save.founderLink) o algún Aspecto de Fundador ya ganado (save.unlockedSkins).
// Entrega automática:
//   · Kromi Prototipo + Kromi Prisma 01 (Aspectos de Fundador)   · Insignia/Título «Fundador»
//   · Opción «Saltar Tutorial» (entra directo al Santuario)         · +150 Esencia
//   · Maestría ★★ abierta en los 3 mundos
// El progreso de la Beta (player_progress) se reinicia con scripts/prepare-v1-migration.mjs; founder_rewards,
// users y usernames se conservan, así que esto se puede volver a calcular en cualquier dispositivo.
import { save, writeSave } from './storage.js';
import { beta } from './firebase/betaShared.js';
import { unlockFounderSkin } from './founder.js';
import { FOUNDER_LINK_SKIN, FOUNDER_BOSS_SKIN } from './firebase/betaShared.js';
import { PROP_IMG, FOUNDER_BADGE_URL } from './assets.js';

export const FOUNDER_V1 = { essence: 150, masteryStars: 1 };   // ★ ganada = ★★ seleccionable (mastery.js › maxLevel)
export const isFounder = () => beta.founder?.betaRewardsEligible === true || !!save.founderLink || save.unlockedSkins.length > 0;
export const founderBadgeUrl = () => FOUNDER_BADGE_URL || PROP_IMG.vip;

// → lista de lo entregado (para la tarjeta de bienvenida) o null si no corresponde
export function grantFounderV1(player) {
  if (save.founderV1 || !isFounder()) return null;
  const got = [];
  for (const id of [FOUNDER_LINK_SKIN, FOUNDER_BOSS_SKIN]) if (unlockFounderSkin(id)) got.push(id === FOUNDER_LINK_SKIN ? 'Kromi Prototipo' : 'Kromi Prisma 01');
  if (!save.titles.includes('fundador')) { save.titles.push('fundador'); got.push('Insignia de Fundador'); }
  save.skipTut = true; got.push('Saltar Tutorial');
  player.essence += FOUNDER_V1.essence; save.essence = player.essence; got.push(`+${FOUNDER_V1.essence} Esencia`);
  for (const w of Object.keys(save.mastery)) save.mastery[w] = Math.max(save.mastery[w] || 0, FOUNDER_V1.masteryStars);
  got.push('Maestría ★★ desbloqueada');
  save.founderV1 = true;
  writeSave();
  return got;
}
