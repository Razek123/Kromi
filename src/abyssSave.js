// v1.0 · Guardar y Salir (Abismo PRO): congela la incursión en una Estación de descanso y la restaura desde el
// Santuario con «CONTINUAR INCURSIÓN (OLEADA X)». Vive en save.abyssSuspend (localStorage) y se copia a Firestore
// (progressSync › abismoPausa). Se borra al continuar o al morir; solo se puede guardar en una Estación.
// Guarda: oleada, vida, paleta / Espectro Total, cartas y evoluciones (run), Maestría de reacciones de la run,
// Esencia de la incursión, pactos, multiplicador de Descenso, Ecos pendientes, puntaje y XP de Incursión.
import { save, writeSave } from './storage.js';
import { run, reactUses, mods } from './blessings.js';
import { runXp } from './abyssXp.js';
import { abyss, applyPacts } from './abyssPro.js';

export const hasSuspend = () => !!save.abyssSuspend;
export function clearSuspend() { if (!save.abyssSuspend) return; save.abyssSuspend = null; writeSave(); }

// ctx = { wave (índice de la PRÓXIMA oleada, desde 0), cleared, hp, maxHp, spectrum, runEss, score, rerolls }
export function suspendRun(ctx) {
  const cards = {};
  for (const k in run) if (run[k]) cards[k] = run[k];
  save.abyssSuspend = {
    v: 1, at: Date.now(), wave: ctx.wave, cleared: ctx.cleared, hp: Math.round(ctx.hp), maxHp: Math.round(ctx.maxHp),
    spectrum: !!ctx.spectrum, cards, reacts: { ...reactUses }, luck: mods.luck,
    runEss: Math.max(0, Math.round(ctx.runEss)), score: Math.round(ctx.score), rerolls: ctx.rerolls | 0,
    pacts: abyss.pacts.slice(), seed: abyss.seed, mult: abyss.mult, descents: abyss.descents, echoes: abyss.echoes, stations: abyss.stations,
    xp: { lv: runXp.lv, xp: runXp.xp },
  };
  writeSave();
  return save.abyssSuspend;
}

// Restaura la run (cartas, reacciones, pactos, XP). Devuelve el snapshot (o null) y lo borra del guardado.
export function resumeRun() {
  const S = save.abyssSuspend;
  if (!S) return null;
  for (const k in run) run[k] = 0;
  for (const k in S.cards || {}) if (k in run && Number.isFinite(S.cards[k])) run[k] = S.cards[k];
  for (const k in reactUses) delete reactUses[k];
  Object.assign(reactUses, S.reacts || {});
  mods.luck = S.luck || 0;
  Object.assign(abyss, { pacts: S.pacts || [], seed: S.seed | 0, mult: S.mult || 1, descents: S.descents | 0, echoes: S.echoes | 0, stations: S.stations | 0, anomaly: null, sub: 0 });
  applyPacts();
  runXp.on = true; runXp.lv = S.xp?.lv || 1; runXp.xp = S.xp?.xp || 0; runXp.pending = 0;
  save.abyssSuspend = null;
  writeSave();
  return S;
}
// Copia compacta para Firestore (un solo campo)
export const suspendSnapshot = () => {
  const S = save.abyssSuspend;
  return S ? { oleada: S.wave + 1, vida: S.hp, puntaje: S.score, pactos: S.pacts, cartas: S.cards, espectro: S.spectrum, esencia: S.runEss, mult: S.mult, ecos: S.echoes, en: S.at } : null;
};
