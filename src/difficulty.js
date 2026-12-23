// Dificultad activa de la incursión (Maestría ★–★★★★, mastery.js › MASTERY_SCALE). dungeon.js la fija al
// empezar cada incursión con setDifficulty(nivel) y la vuelve a ★ al salir. Puntos de aplicación:
//   · daño a Kromi           player.js › hurtPlayer (todo golpe enemigo, de jefe o de proyectil)
//   · velocidad de proyectil  projectiles.js › fireInk
//   · vida                   dungeon.js (enemigos y jefes)
//   · enfriamientos / avisos  enemies.js (cdK / tellK) y los datos escalados de cada jefe (scaledAi)
//   · embestidas, gotas extra y esbirros extra: scaledAi en boss.js, queen.js y monocromo.js
//   · Postura de jefes       posture.js
import { MASTERY_SCALE } from './mastery.js';

export const TELL_FLOOR = 0.35;
export const diff = { lv: 1, hp: 1, dmg: 1, cd: 1, tell: 1, proj: 1, dashSpeed: 1, dashDist: 1, extraShots: 0, extraAdds: 0, pst: 1, heal: 1, puddle: 1, bounce: 0 };
// Hotfix Beta · Abismo Infinito: peligro real en oleadas altas (lo fija dungeon.js al empezar cada oleada)
//   dmg:  +14 % de daño enemigo (golpes, proyectiles y jefes) cada 5 oleadas → ol. 20 ×1,42 · 40 ×1,98 · 60 ×2,54
//   spd:  +4 % de velocidad de enemigos y proyectiles cada 10 oleadas (tope +28 %: sigue siendo esquivable)
//   heal: curación en combate (cartas / robo de vida) al 75 % desde la oleada 31 y al 60 % desde la 51
export const abyssK = { dmg: 1, spd: 1, heal: 1 };
// v1.0 · Pactos de Riesgo del Abismo (abyssPro.js): ×velocidad enemiga y ×curación que se suman al escalado
export const abyssPactK = { spd: 1, heal: 1 };
export function setAbyssScale(wave = 0) {
  if (!(wave > 0)) { abyssK.dmg = 1; abyssK.spd = 1; abyssK.heal = 1; return abyssK; }
  abyssK.dmg = +(1 + 0.14 * Math.floor((wave - 1) / 5)).toFixed(2);
  abyssK.spd = +((1 + Math.min(0.28, 0.04 * Math.floor((wave - 1) / 10))) * abyssPactK.spd).toFixed(2);
  abyssK.heal = +((wave >= 51 ? 0.6 : wave >= 31 ? 0.75 : 1) * abyssPactK.heal).toFixed(2);
  return abyssK;
}
export function setDifficulty(lv = 1) {
  const l = Math.max(1, Math.min(4, lv | 0)), S = MASTERY_SCALE;
  Object.assign(diff, {
    lv: l, hp: S.hpMul[l], dmg: S.dmgMul[l], cd: S.cdMul[l], tell: S.tellMul[l], proj: S.projMul[l],
    dashSpeed: S.dashSpeedMul[l], dashDist: S.dashDistMul[l], extraShots: S.extraShots[l], extraAdds: S.extraAdds[l], pst: S.pstMul[l],
    heal: S.healMul[l], puddle: S.puddleMul[l], bounce: S.bounceExtra[l],
  });
}
// Enfriamiento escalado
export const cdK = (s) => s * diff.cd;
// Aviso escalado con piso de 0,35 s (un aviso que ya era más corto no se acorta más)
export const tellK = (s) => (diff.tell >= 1 ? s : Math.max(Math.min(s, TELL_FLOOR), s * diff.tell));

// Copia escalada de los datos de IA de un jefe, en caché por nivel. spec: listas de rutas ('dash.cd', 'slamCd'):
//   cd · tell · dashSpeed · dashTime (la distancia sube dashDistMul: tiempo × dist/vel) · shots (+extraShots) · adds (+extraAdds)
const cache = new WeakMap();
const getP = (o, path) => path.split('.').reduce((x, k) => x?.[k], o);
function setP(o, path, v) { const ks = path.split('.'), last = ks.pop(); const t = ks.reduce((x, k) => x[k], o); if (t && typeof t[last] === 'number') t[last] = v; }
export function scaledAi(base, spec) {
  let byLv = cache.get(base);
  if (!byLv) cache.set(base, (byLv = {}));
  if (byLv[diff.lv]) return byLv[diff.lv];
  const o = structuredClone(base);
  if (diff.lv > 1) {
    for (const p of spec.cd || []) setP(o, p, cdK(getP(base, p)));
    for (const p of spec.tell || []) setP(o, p, tellK(getP(base, p)));
    for (const p of spec.dashSpeed || []) setP(o, p, getP(base, p) * diff.dashSpeed);
    for (const p of spec.dashTime || []) setP(o, p, getP(base, p) * diff.dashDist / diff.dashSpeed);
    for (const p of spec.shots || []) setP(o, p, getP(base, p) + diff.extraShots);
    for (const p of spec.adds || []) setP(o, p, getP(base, p) + diff.extraAdds);
  }
  return (byLv[diff.lv] = o);
}
