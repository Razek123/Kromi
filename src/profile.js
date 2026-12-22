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
//   badges: ['fundador'|'retador'|…]          v1.0 · hasta 3 insignias fijadas (BADGES)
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

// v1.0 · títulos ganados en partida (save.titles) → nombre visible
export const TITLE_NAMES = {
  retador: 'Retador del Lienzo', arquitecto: 'Arquitecto del Color', domador: 'Domador del Tintero',
  cristalero: 'Cristalero Real', rompeobsidiana: 'Rompeobsidiana',
  sobreviviente: 'Sobreviviente de Pesadilla',   // v1.0 FASE 2 · Modo Pesadilla
};
// Títulos disponibles: Fundador + títulos ganados + nombres de Rango alcanzados (hasta el actual)
export function profileTitles() {
  const R = rankInfo();
  const out = RANKS.filter((k) => k.n <= R.n).map((k) => k.name);
  const won = [...new Set([...(save.titles || []), ...(save.lienzo ? ['retador'] : [])])].map((t) => TITLE_NAMES[t]).filter(Boolean).reverse();
  out.unshift(...won);
  if (isFounder()) out.unshift(FOUNDER_TITLE);
  return out;
}
// Título vigente: el elegido si sigue disponible; si no, el de Fundador o el del Rango actual
export function profileTitle() {
  const all = profileTitles(), t = save.profile?.title;
  return all.includes(t) ? t : all[0];
}

// v1.0 · Insignias del Ranking: el jugador fija hasta 3 de las que ya ganó (save.profile.badges)
export const BADGES = {
  fundador: { name: 'FUNDADOR', c: '#FFB82E', icon: 'medal' },
  retador: { name: 'RETADOR', c: '#8E5CFF', icon: 'trophy' },     // morado prisma
  anomalia: { name: 'ANOMALÍA', c: '#B9A6FF', icon: 'star' },
  arquitecto: { name: 'ARQUITECTO', c: '#3FCB8C', icon: 'crown' },
  domador: { name: 'TINTERO', c: '#5B4BA8', icon: 'medal' },
  cristalero: { name: 'CRISTAL', c: '#29C5F6', icon: 'medal' },    // cian
  rompeobsidiana: { name: 'OBSIDIANA', c: '#3B3552', icon: 'medal' },
  pesadilla: { name: 'PESADILLA', c: '#D0263F', icon: 'crown' },   // corona carmesí (Modo Pesadilla)
};
export const MAX_BADGES = 3;
export function earnedBadges() {
  const t = save.titles || [];
  return Object.keys(BADGES).filter((k) => (k === 'fundador' ? isFounder() || t.includes('fundador')
    : k === 'retador' ? !!save.lienzo || t.includes('retador')
      : k === 'anomalia' ? (save.cos?.sets || []).includes('skin_anomalia')
        : k === 'pesadilla' ? !!save.nightmare?.crown : t.includes(k)));
}
export function pinnedBadges() {
  const sel = save.profile?.badges || [];
  if (sel[0] === '-') return [];
  const won = earnedBadges(), pick = sel.filter((k) => won.includes(k));
  return (pick.length ? pick : won).slice(0, MAX_BADGES);
}
export function toggleBadge(k) {
  const cur = pinnedBadges().filter((x) => x !== '-'), on = cur.includes(k);
  if (!on && !earnedBadges().includes(k)) return cur;
  save.profile.badges = on ? cur.filter((x) => x !== k) : [...cur, k].slice(-MAX_BADGES);
  if (!save.profile.badges.length) save.profile.badges = ['-'];   // «ninguna» explícito (no vuelve al automático)
  return pinnedBadges();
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
    badges: pinnedBadges(),
  };
}
