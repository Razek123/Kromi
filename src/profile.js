// Beta · Perfil de Pintor: título, estandarte y la ficha pública que se sube a
// users/{uid}/publicProfile/card. La misma ficha (publicProfile()) la dibuja ui/profileUI.js ›
// renderProfileCard(), así el futuro Ranking podrá pintar a cada jugador EXACTAMENTE igual leyendo
// solo ese documento (sin tocar player_progress ni datos privados).
//
// Esquema v1 (≤ 24 campos de primer nivel: tope en firestore.rules):
//   schema: 1                      versión del formato
//   uid, username                  dueño (username = @usuario de la Beta, '' si no hay)
//   title: string                  título elegido (ver profileTitles())
//   banner: 'mint'|'red'|…          color del estandarte (BANNERS)
//   level, xp                      Nivel de Pintor y XP total
//   rank: { n, name, pts }         Medalla de Rango
//   founder: bool                  Beta Tester Fundador
//   skin, trail                    Aspecto y Estela equipados (ids de data/costumes.js)
//   mastery: { pradera, jardin, fortaleza }   estrellas por mundo (0–4)
//   bosses: { tintero, reina, lord }          jefes derrotados
//   abyssBest                      mejor oleada del Abismo
//   drops: { tinta, prisma, obsidiana }       material de jefes juntado
//   stats: { kills, raids, reacts }           totales históricos
//   appVersion, updatedAt          (updatedAt lo pone el servidor)
import { save } from './storage.js';
import { COLORS } from './config.js';
import { levelInfo } from './progress.js';
import { rankInfo, RANKS } from './ranks.js';
import { beta } from './firebase/betaShared.js';

export const PROFILE_SCHEMA = 1;
export const BANNERS = {
  mint: { c: COLORS.mint, name: 'Menta' },
  red: { c: COLORS.red, name: 'Rojo Coral' },
  cyan: { c: COLORS.cyan, name: 'Azul Cielo' },
  gold: { c: COLORS.gold, name: 'Amarillo Sol' },
  violet: { c: '#9B5DE5', name: 'Violeta' },
  emerald: { c: '#2FBF71', name: 'Esmeralda' },
};
export const FOUNDER_TITLE = 'Beta Tester Fundador';

export const isFounder = () => (beta.status === 'ready' && !!beta.username) || !!save.founderLink || (save.unlockedSkins || []).length > 0;

// Títulos disponibles: nombres de Rango alcanzados (hasta el actual) + Fundador
export function profileTitles() {
  const R = rankInfo();
  const out = RANKS.filter((k) => k.n <= R.n).map((k) => k.name);
  if (isFounder()) out.unshift(FOUNDER_TITLE);
  return out;
}
// Título vigente: el elegido si sigue disponible; si no, el de Fundador o el del Rango actual
export function profileTitle() {
  const all = profileTitles(), t = save.profile?.title;
  return all.includes(t) ? t : all[0];
}
export const bannerKey = () => (BANNERS[save.profile?.banner] ? save.profile.banner : 'mint');

const sum = (o) => Object.values(o || {}).reduce((a, v) => a + (v | 0), 0);

export function publicProfile() {
  const I = levelInfo(), R = rankInfo();
  return {
    schema: PROFILE_SCHEMA,
    uid: beta.uid || '',
    username: beta.username || save.founderLink?.username || '',
    title: profileTitle(),
    banner: bannerKey(),
    level: I.lv,
    xp: save.xp | 0,
    rank: { n: R.n, name: R.name, pts: R.pts | 0 },
    founder: isFounder(),
    skin: save.cos?.set || 'none',
    trail: save.cos?.trail || '',
    mastery: { pradera: save.mastery?.pradera | 0, jardin: save.mastery?.jardin | 0, fortaleza: save.mastery?.fortaleza | 0 },
    bosses: { tintero: !!save.boss, reina: !!save.reina, lord: !!save.monocromo },
    abyssBest: save.abyssBest | 0,
    drops: { tinta: save.drops?.tinta | 0, prisma: save.drops?.prisma | 0, obsidiana: save.drops?.obsidiana | 0 },
    stats: { kills: sum(save.enemyKills), raids: save.raids | 0, reacts: save.reacts | 0 },
  };
}
