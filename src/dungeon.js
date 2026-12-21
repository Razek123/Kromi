// Calabozo de la Grieta de Tinta: transición iris → arena cerrada → 3 oleadas → victoria o derrota.
// Modos (v2): 'rift' (Grieta del mapa), 'assault' (Asalto Rápido), 'boss' (Jefe) y 'abyss' (Abismo Infinito).
// Mundo 2 (v3.2): 'garden' (Jardín de Cristal): 7 salas con piel de cristal, Prismatos, colores nuevos y la Reina.
// Mundo 3 (v1.0): 'fortress' (Fortaleza de Obsidiana): piel de obsidiana, peligros (hazards.js), Altar del
// Prisma Perdido en la Sala 3, el Centinela de Cuarzo Negro en la Sala 5 y Lord Monocromo en la 7.
// Los modos lanzados desde el Santuario vuelven al Santuario al terminar.
// El estado del mundo (muros, props, enemigos, cristales) se guarda al entrar y se restaura al salir.
import { TUNING, COLORS, RAINBOW, PIGMENT_KEYS, OUTLINE_W, LIMITS } from './config.js';
import { TAU, rand, pick } from './utils/math.js';
import { setArea, resetArena, purifyZone, arenaZones, area, setArenaSkin, floorRect, paintCoverage, resetCoverage } from './world.js';
import { saveWalls, loadWalls, clearWalls, hitsWall } from './walls.js';
import { saveProps, loadProps, hitsProp, props } from './props.js';
import { spawnArenaBarrels, clearHearts } from './barrels.js';
import { ROUTE, ROOM_INFO, INTENSE, roomType, roomCycle, isLastRoom, roomEnemies, abyssEnemies, abyssHp, setRoomPlan, roomPlan, setPlannedRoom, routeLen, waveIndex, setAbyssRoute } from './rooms.js';
import { resetRunXp, takeLevelUp } from './abyssXp.js';
import { earnPrisma01 } from './founder.js';
import { showBetaFinale } from './ui/founderUI.js';
import { openFeedback } from './ui/feedbackUI.js';
import { IS_BETA_FINAL } from './appStage.js';
import { stageById, stageIndex, STAGE_IDS, DOORS, DOOR_ENDING, DOOR_REWARD, MINI_BOSS } from './data/stages.js';
import { buildLayout, clearLayout, drawLayoutGround, LAYOUTS, MINI_LAYOUTS, safeRowY, roundCorners, arenaCenter, spawnPoint as layoutSpawn } from './arenaLayouts.js';
import { placeDoors, clearDoors, updateDoors, rollDoors, placeTreasure, clearTreasure, updateTreasure, showStageMap, tickStageMap, hideStageMap, stageMapHtml } from './roomChoice.js';
import { ELITE, SHIELDS, ABYSS, BARRELS_PER_ROOM, REST } from './data/rooms.js';
import { BIOME, JARDIN } from './data/biomes.js';
import { startBossCine, updateBossCine, cancelBossCine } from './bossIntro.js';
import { FORTALEZA, LORD, HAZARDS, FORT_REWARDS } from './data/fortress.js';
import { startFortress, stopFortress, updateHazards, drawHazardsGround, drawDarkness, spawnSiphons, clearHazards } from './hazards.js';
import { drawW3Ground, drawW3Fx } from './fortressFoes.js';
import { drawLordGround, drawLordFx, devLordPhase } from './monocromo.js';
import { LIENZO_CERO as LIENZO } from './data/lienzoCero.js';
import { TINTERO, REINA } from './data/bosses.js';
import { clearLienzo, drawLienzoGround, drawLienzoFx, devLienzoPhase, lienzoGuardKey, lienzoTime } from './bosses/lienzoCero.js';
import { rush, RUSH, ROUNDS, startRush, rushRound, rushLast, rushNext, rushTick, stopRush, abortRush, fmtRush } from './bossRush.js';
import { awardSeals } from './bossDrops.js';
import { SEALS } from './data/bossDrops.js';
import { submitAbyssScore } from './leaderboard.js';
import { grantAspect } from './customization.js';
import { placeAltars, clearAltars, updateAltars, resolveRest } from './events.js';
import { resetCombo } from './combo.js';
import { enemies, saveEnemies, loadEnemies, clearEnemies, spawnEnemy, aliveCount, removeZoneEnemies, damageEnemy } from './enemies.js';
import { saveNodes, loadNodes, clearNodes, spawnCrystal, safeSpot } from './pigments.js';
import { clearProjectiles } from './projectiles.js';
import { adAvailable, adLabel, adIcon, rewarded } from './ads.js';
import { svgIcon } from './ui/icons.js';
import { coins, clearCoins, dropCoins, coinsValue } from './loot.js';
import { player, revivePlayer, addRainbowCharge } from './player.js';
import { applyUpgrades } from './upgrades.js';
import { introFoe } from './foeIntro.js';
import { beastName, endingCount, ENDING_TOTAL } from './codex.js';
import { camera, snapCamera, addShake, vis, toScreenX, toScreenY, setRoomFrame, setBossPair } from './camera.js';
import { clearFx, burst, splash, sparkles, haptic } from './fx.js';
import { closePortal } from './portals.js';
import { iris, edgeFlash, showToast, showBanner, showDefeat, showVictory, showWorldClear, bossBar, showBlessings, showSlotSwap, hideBlessings, setPerks, paletteSpectrum } from './hud.js';
import { run, resetRun, rollCards, grantCard, CARDS, mods, cardCtx, needsSlot, isRelic, slotsUsed, slotsMax, dropCard, addCardSlot, SLOTS, skipEssence, cardMax } from './blessings.js';
import { applyPalette, PALETTE_SIZE } from './palette.js';
import { resetShield } from './shield.js';
import { clearPosture, postureFrac } from './posture.js';
import { resetBuddy, clearBuddy } from './companions.js';
import { clearBossExtras } from './boss.js';
import { EVOS, withEvolution, isEvo, discoverEvo } from './evolutions.js';
import { markSeasonRun } from './seasonpass.js';
import { pas } from './passives.js';
import { placeGates, clearGates, updateGates, applyRoute } from './routes.js';
import { ROUTES, ROUTE_AFTER, ENDING_ROOM, ENDINGS } from './data/routes.js';
import { setDifficulty, diff, setAbyssScale } from './difficulty.js';
import { masteryFor, masteryWin, MASTERY_LV, MASTERY_WORLDS, claimMilestone } from './mastery.js';
import { awardBossDrop } from './bossDrops.js';
import { checkUnlocks, showCard } from './unlocks.js';
import { unlockGuide } from './unlockGuide.js';
import { CARD_IMG, EPILOGUE_TRUE, LIENZO_PORTRAIT, anomaliaPose, PROP_IMG, loadLienzoFrames } from './assets.js';
import { giveShield, clearReactions, shoutText } from './reactions.js';
import { clearInkPools, setInkRate } from './inkpools.js';
import { checkCostumeGoals } from './customization.js';
import { addPurified, save, writeSave, PALETTE_ALL } from './storage.js';
import { discoverFragment } from './lore.js';
import { sfxFanfare, sfxRoar, sfxBossImpact } from './audio.js';
import { drawBossGround } from './boss.js';
import { drawQueenGround, drawQueenFx, clearQueenExtras } from './queen.js';
import { setDarkness } from './hazards.js';
import { input, releaseAll } from './input.js';
import { OUT } from './render/toon.js';
// v1.0 FASE 2: Abismo PRO, Espectro Espejismo, Ecos, Guardar y Salir, Pesadilla y Logros
import { ESPECTRO } from './data/espectro.js';
import { setEspectroTier, espectroDown, clearEspectro, drawEspectroGround } from './enemies/espectroEspejismo.js';
import { loadEspectroFrames } from './assets.js';
import { abyss, abyss as AB, waveInfo, TIERS, ANOMALIES, subWaves, stationAfter, scoreMul, echoMul, echoesForWave, descend, startAbyssRun, endAbyssRun, hasPact, MERCHANT, merchantPrice, DESCEND_STEP } from './abyssPro.js';
import { addEchoes, echoLevel, takeBlessings } from './abyssEchoes.js';
import { suspendRun, resumeRun, clearSuspend } from './abyssSave.js';
import { showStation, hideStation } from './ui/abyssUI.js';
import { nm, NM, setNightmare, giveAffix, curseAll, updateNightmareFx, drawNightmareGround, drawAffix, nightmareClear, crimsonBurst, randAffixChance, clearBombs } from './nightmare.js';
import { achFlag } from './achievements.js';
import { abyssK } from './difficulty.js';
import { enemyTop } from './enemies.js';

export const dungeon = {
  active: false,     // Kromi está en la arena
  busy: false,       // transición en curso (sin control)
  state: 'idle',     // pre | intro | fight | between | victory | dying | defeat
  fightT: 0, roomEss0: null, emblemT: 0,   // ADN Kromi: tiempo de la pelea, Esencia al empezar la sala, pulso del emblema
  portal: null, wave: 0, timer: 0, crystalT: 0, fxT: 0, allMagnet: false, startEss: 0,
  bossFight: false, boss: null,   // combate contra El Tintero Mayor
  mode: 'rift', lobby: false,     // modo de juego y si se lanzó desde el Santuario
  firstBoss: false, xp0: 0, wins: 0,
};
let openShopHook = null;   // main.js: abre la tienda tras volver al mapa
export function setDungeonShop(fn) { openShopHook = fn; }
// main.js: volver al Santuario (dentro del iris) y eventos de progreso (misiones, XP, corona)
const hooks = { toLobby: null, event: null };
export function setDungeonHooks(h) { Object.assign(hooks, h); }
const emitEv = (name, d) => hooks.event?.(name, d);

const isKingWave = () => !dungeon.bossFight && roomType(dungeon.wave) === 'boss';   // Sala del Jefe: Bruto Rey
// Escudos de Color desde la Oleada 2 (Grietas, Asalto, Abismo)
function shieldChance() {
  if (dungeon.bossFight || dungeon.wave < 1) return 0;
  if (roomType(dungeon.wave) === 'elite') return ELITE.shield;
  const S = SHIELDS;
  return dungeon.mode === 'abyss' ? Math.min(S.abyssMax, S.abyssBase + S.abyssStep * dungeon.wave) : dungeon.wave === 1 ? S.room2 : S.later;
}
// Bandeja de bendiciones del HUD
function syncPerks() { setPerks([...EVOS, ...CARDS].filter((c) => run[c.id]).map((c) => ({ id: c.id, icon: c.icon, c: c.c, name: c.name, lv: run[c.id], evo: isEvo(c.id) }))); }
// Espectro Total solo dura la incursión: al terminar la run vuelven los 3 colores de la paleta elegida
function endRunState() { setAbyssScale(0); endAbyssRun(); clearEspectro(); clearBombs(); hideStation(); if (PIGMENT_KEYS.length > PALETTE_SIZE) applyPalette(); cardCtx.colors = PIGMENT_KEYS.length; resetRun(); syncPerks(); hideBlessings(); clearReactions(); clearInkPools(); resetShield(); clearPosture(); clearBossExtras(); clearQueenExtras(); clearLienzo(); }
const isGarden = () => dungeon.mode === 'garden';
const isFortress = () => dungeon.mode === 'fortress';
// v1.0: Asalto de Jefes (bossRush.js). Usa los peligros de la Fortaleza (grietas de Lord) sin sus grietas al azar.
const isRush = () => dungeon.mode === 'bossrush';
const hazOn = () => isFortress() || isRush() || (dungeon.mode === 'abyss' && dungeon.foe?.type === 'lord_monocromo');
// Lienzo Cero: jefe especial del Abismo cada 20 oleadas
// Abismo PRO: datos de la oleada en curso (mini-jefe, jefe, anomalía o combate)
const abyssWave = () => (dungeon.mode === 'abyss' ? waveInfo(dungeon.wave + 1) : null);
// Espectro Espejismo en Campaña: salas Élite de etapas desde el Mundo 2
const espectroRoom = () => !!dungeon.stage && dungeon.stage.world >= 2 && roomType(dungeon.wave) === 'elite';
const FOE_BAR = { espectro_espejismo: ESPECTRO.hpBarName, lord_monocromo: LORD.hpBarName, lienzo_cero: LIENZO.hpBarName, tintero: TINTERO.hpBarName, reina: JARDIN.roomBoss.hpBarName, centinela: 'CENTINELA DE CUARZO NEGRO' };
// Rompibles exclusivos por mundo: barril de madera (M1) · Geoda de Cristal (M2) · Urna de Obsidiana (M3)
const breakSkin = () => (isFortress() ? 'urn' : isGarden() ? 'geode' : 'wood');
const roomBoss = () => (isFortress() ? LORD : isGarden() ? JARDIN.roomBoss : BIOME.roomBoss);
const FOE_TYPES = ['bruto', 'manchador', 'prismato', 'gotero', 'escudero_bisel', 'tejedor_cromatico', 'cazador_relampago'];
function waveDef(i) {
  if (dungeon.mode === 'abyss') return abyssEnemies(i + 1);
  if (!isFortress()) return roomEnemies(i, isGarden());
  const t = roomType(i);
  if (t === 'boss') return LORD.escort;
  return t === 'rest' || t === 'treasure' ? {} : FORTALEZA.waves[waveIndex(i)] || FORTALEZA.waves[1];
}
// Etapa del Mapa de Cromalia: oleada de la sala (2-2 Galería de Espejos: enemigos combinados de 2 mundos)
function stageWave(i) {
  const def = waveDef(i), S = dungeon.stage;
  if (!S?.mixed || roomType(i) === 'treasure') return def;
  return { ...def, gotero: (def.gotero || 0) + 2, manchador: (def.manchador || 0) + 1, bruto: (def.bruto || 0) + (i > 1 ? 1 : 0) };
}
const barrelCount = () => BARRELS_PER_ROOM[0] + ((Math.random() * (BARRELS_PER_ROOM[1] - BARRELS_PER_ROOM[0] + 1)) | 0);
const queue = [];    // enemigos por aparecer: { type, x, y, delay, puddle }
let worldSnap = null;
const PUDDLE = 0.6;

const screenX = () => toScreenX(player.x);
const screenY = () => toScreenY(player.y);

// at: centro del iris en px CSS (desde el Santuario, sobre Kromi en su pedestal)
async function transition(swap, at = null) {
  dungeon.busy = true;
  input.enabled = false;
  await iris(true, at ? at.x : screenX(), at ? at.y : screenY());
  swap();
  await new Promise((r) => setTimeout(r, 90));
  await iris(false, screenX(), screenY());
  input.enabled = true;
  dungeon.busy = false;
}

// ---------- Arena ----------
function setupArena() {
  markSeasonRun();   // la barra de XP de Temporada del cierre cuenta desde aquí
  const bossFight = !!dungeon.portal?.boss;
  const garden = isGarden(), fortress = isFortress(), practice = dungeon.mode === 'practice';
  setArenaSkin(isRush() ? ROUNDS[dungeon.portal?.dev?.round || 0].skin : fortress ? 'obsidian' : garden ? 'crystal' : 'pradera');   // Jardín: cristal · Fortaleza: obsidiana hexagonal
  clearLienzo();
  setAbyssRoute(dungeon.mode === 'abyss');   // Abismo: altares cada 5.ª oleada
  resetRunXp(dungeon.mode === 'abyss');      // XP de Incursión (solo Abismo)
  setArea('arena');
  // Cámara de Arena Abierta 21:9: el panorama ilustrado cubre la pantalla entera; el claro caminable siempre visible
  const FRr = floorRect();
  setRoomFrame({ cover: true, x0: FRr.x, y0: FRr.y, x1: FRr.x + FRr.w, y1: FRr.y + FRr.h,
    walk: { x0: area.wall, y0: area.wall, x1: area.w - area.wall, y1: area.h - area.wall } });
  setBossPair(null);
  resetArena();
  clearWalls();
  // Coberturas y arbustos según la plantilla de arena del bioma (data/biomes.js)
  const cxA = area.w / 2;
  // v1.0 Campaña Parte 2: etapa del Mapa de Cromalia (plan de salas propio + geometrías de arena)
  const S = stageById(dungeon.portal?.stage);
  dungeon.stage = S; dungeon.stageDone = null;
  setRoomPlan(S ? S.plan : null);
  dungeon.picks = {}; dungeon.lastDoor = null; dungeon.layouts = {};
  clearDoors(); clearTreasure(); hideStageMap();
  if (S) buildLayout(layoutFor(dungeon.portal?.dev?.room || 0), arenaSkin(), { clearCenter: miniRoom(dungeon.portal?.dev?.room || 0) });
  else {
    clearLayout();
    roundCorners();   // esquinas redondeadas del claro caminable
  }
  loadProps([]);      // la arena abierta sólo usa props de arte (pilares/rompibles de la formación)
  clearHearts();
  clearEnemies(); clearNodes(); clearProjectiles(); clearCoins(); clearFx();
  endRunState();          // cada intento es una run nueva: sin bendiciones
  setInkRate(practice ? 0 : 1);   // Sala de Práctica: sin charcos de tinta sorpresa
  dungeon.blessDue = false;
  dungeon.rerolls = 1 + pas.rerolls();   // "Cambiar": 1 gratis por incursión (+1 con Prisma Iridiscente)
  dungeon.adReroll = true; dungeon.adRevive = true; dungeon.doubled = false;   // v1.0 FASE 3: recompensas voluntarias (1 por incursión)
  mods.prismPts = pas.prismPts();
  dungeon.route = null; dungeon.endRoute = null; dungeon.newEnding = null; dungeon.newStar = null;
  clearAltars();
  clearGates();
  resetCombo();
  dungeon.eventFight = false;
  cancelBossCine();
  dungeon.cine = false;
  dungeon.bossFight = bossFight;
  dungeon.mastery = masteryFor(dungeon.mode);
  setDifficulty(isRush() ? RUSH.diff : dungeon.mastery?.lvl || 1);   // Asalto de Jefes: jefes Furiosos (ritmo ★★★)   // Maestría ★–★★★★: daño, ritmo, proyectiles, embestidas y esbirros (difficulty.js)
  dungeon.boss = bossFight ? spawnEnemy('tintero', cxA, 330) : null;
  setBossPair(dungeon.boss);
  if (dungeon.boss && dungeon.mastery?.enemy > 1) { dungeon.boss.max = Math.round(dungeon.boss.max * dungeon.mastery.enemy); dungeon.boss.hp = dungeon.boss.max; }
  dungeon.queen = null; dungeon.queenDown = false;
  dungeon.foe = null; dungeon.foeDown = false;     // Mundo 3: Centinela (Sala 5) o Lord Monocromo (Sala 7)
  if (fortress || isRush()) startFortress(); else stopFortress();
  bossBar(bossFight);
  queue.length = 0;
  applyUpgrades(player);   // el disfraz equipado puede cambiar la vida máxima (Caballero Cristal)
  const sp0 = layoutSpawn();
  revivePlayer(bossFight ? cxA : sp0.x, bossFight ? area.h - 270 : sp0.y);
  if (practice) clearBuddy(); else resetBuddy();   // Compañero Activo equipado (Parte 3)
  if (!bossFight && !practice && !isRush()) spawnArenaBarrels(barrelCount(), breakSkin());   // 3–6 barriles por sala
  player.regen = false;
  player.facing = 1; player.aimX = 0; player.aimY = -1;
  snapCamera(player.x, player.y);
  dungeon.active = true;
  dungeon.wave = isRush() ? 0 : dungeon.portal?.dev?.room || 0;   // panel DEV: saltar directo a una sala (p. ej. el Trono)
  if (isRush()) { startRush(dungeon.portal?.dev?.round || 0, !!dungeon.portal?.dev); loadLienzoFrames(); }
  dungeon.cleared = 0;
  // v1.0 FASE 2: Pesadilla real (★★★★ en Campaña) y Abismo PRO (pactos, Ecos, bendiciones o incursión guardada)
  setNightmare(dungeon.mastery?.lvl === 4 && !isRush() && dungeon.mode !== 'abyss' && !practice);
  dungeon.hurtRun = false; dungeon.espectroCard = false; dungeon.stationDue = false; dungeon.flawCard = false; dungeon.startCard = false; dungeon.bonusEss = 0;
  if (dungeon.mode === 'abyss') abyssRunSetup();
  dungeon.state = 'pre';      // breve respiro mientras se abre el iris
  dungeon.timer = 0.55;
  dungeon.crystalT = 0.8;
  dungeon.allMagnet = false;
}

// ---------- v1.0 · Abismo PRO: arranque, Ecos, Estación, Guardar y Salir, Extraer ----------
function abyssRunSetup() {
  const P = dungeon.portal || {};
  startFortress();   // Lord Monocromo (oleada 15 de cada ciclo) usa las Grietas de Ámbar; las grietas al azar siguen apagadas
  if (P.resume) {
    P.resume = false;
    const S = resumeRun();
    if (S) {
      dungeon.wave = S.wave; dungeon.cleared = S.cleared; dungeon.rerolls = S.rerolls;
      dungeon.startEss = player.essence - S.runEss;   // la Esencia de la incursión sigue contando para el puntaje
      if (S.spectrum) spectrumOn();
      player.maxHp = Math.max(player.maxHp, S.maxHp || 0); player.hp = Math.max(1, Math.min(player.maxHp, S.hp));
      syncPerks();
      showToast('@door INCURSIÓN RESTAURADA', `Oleada ${S.wave + 1} · ${slotsUsed()} cartas`, 2.6);
      return;
    }
  }
  clearSuspend();   // una incursión nueva descarta la guardada
  startAbyssRun(P.pacts || []);
  mods.luck = echoLevel('luck') * 4;                     // Altar: Suerte Prismática
  dungeon.bonusEss = echoLevel('coins') * 30;            // Altar: Bolsa del Abismo (Esencia solo para el Mercader)
  const m = echoLevel('mastery');                        // Altar: Reacción Despierta
  if (m >= 1) run.react_exp = Math.max(run.react_exp, 1);
  if (m >= 2) run.react_imp = Math.max(run.react_imp, 1);
  if (m >= 3) run.react_exp = Math.max(run.react_exp, 2);
  const B = takeBlessings();                             // Bendiciones Pre-Run (una incursión)
  if (B.includes('vigor')) { player.maxHp = Math.round(player.maxHp * 1.25); player.hp = player.maxHp; }
  if (B.includes('prism')) addRainbowCharge(1);
  if (B.includes('reroll')) dungeon.rerolls += 2;
  dungeon.startCard = B.includes('card');
  syncPerks();
}
// Esencia disponible para el Mercader: la ganada en la incursión + la Bolsa del Abismo
const runGain = () => Math.max(0, Math.round(player.essence + coinsValue() - dungeon.startEss));
const stationBudget = () => Math.max(0, Math.min(player.essence, runGain()) + dungeon.bonusEss);
function spendRun(n) {
  const b = Math.min(dungeon.bonusEss, n);
  dungeon.bonusEss -= b; player.essence -= n - b;
}
// Ecos pendientes de la incursión → al guardado (100 % al extraer, 50 % al caer)
function bankEchoes(frac) {
  const n = addEchoes(abyss.echoes * frac);
  abyss.echoes = 0;
  writeSave();
  return n;
}
function gainEchoes(n) {
  const g = Math.round(n * echoMul());
  abyss.echoes += g;
  return g;
}
// Abismo · Oleada Dorada: cada slime de tesoro suelta Esencia y Ecos (main.js → setKillHandler)
export function treasureKill(e) {
  if (!e.treasure || dungeon.mode !== 'abyss') return;
  dropCoins(e.x, e.y - 10, 6, true, 2);
  const g = gainEchoes(2);
  shoutText(e.x, e.y - e.r * 2, `+${g} ECOS`, '#FFFFFF', '#3EE0A8');
}
const BOSS_SKIN = { tintero: 'pradera', reina: 'crystal', lord_monocromo: 'obsidian', lienzo_cero: 'obsidian' };
const BOSS_INTRO = () => ({ tintero: TINTERO.intro, reina: REINA.intro, lord_monocromo: LORD.intro, lienzo_cero: LIENZO.intro });
// Estación de descanso (tras cada jefe): Mercader · Guardar y Salir · Extraer Botín / Descender
let stationO = null;
function openStation() {
  dungeon.stationDue = false;
  dungeon.state = 'station';
  input.enabled = false;
  releaseAll();
  abyss.stations++;
  const n = dungeon.wave + 1, lvl = echoLevel('merchant'), bought = {};
  const prices = Object.fromEntries(Object.keys(MERCHANT).map((k) => [k, merchantPrice(k, n, lvl)]));
  const upCards = () => CARDS.filter((c) => run[c.id] > 0 && run[c.id] < cardMax(c.id) && !isRelic(c.id)).map((c) => ({ id: c.id, name: c.name, lv: run[c.id] }));
  const can = (id) => !bought[id] && (id === 'heal' ? player.hp < player.maxHp : id === 'slot' ? slotsMax() < SLOTS.max : id === 'level' ? upCards().length > 0 : true);
  const reopen = () => { dungeon.state = 'station'; input.enabled = false; releaseAll(); showStation(stationO); };
  stationO = {
    wave: n, prices, runEss: stationBudget, can, cards: upCards, pending: Math.round(abyss.echoes), nextMult: abyss.mult + DESCEND_STEP,
    onBuy: (id, arg) => {
      if (!can(id) || stationBudget() < prices[id]) return false;
      if (id === 'level' && !(arg && run[arg] > 0 && run[arg] < cardMax(arg))) return false;
      let cards = null;
      if (id === 'epic') { cards = withEvolution(rollCards(3, { minRarity: 'epic', strict: true })); if (!cards.length) return false; }
      spendRun(prices[id]); bought[id] = true;
      if (id === 'heal') player.hp = Math.min(player.maxHp, player.hp + player.maxHp * 0.5);
      else if (id === 'slot') addCardSlot();
      else if (id === 'level') run[arg]++;
      syncPerks();
      sparkles(player.x, player.y - 20, 6, 220);
      if (id === 'epic') { hideStation(); offerBlessing(cards, { minRarity: 'epic', strict: true }, reopen); }
      return true;
    },
    onSave: saveAndExit,
    onExtract: extractRun,
    onDescend: () => {
      const m = descend();
      input.enabled = true;
      showBanner('@spiral DESCENSO', `Puntaje y Ecos ×${m.toFixed(2)} · ¡más profundo!`, 1.8);
      afterRoom();
    },
  };
  showStation(stationO);
  emitEv('abyssStation', n);
}
function saveAndExit() {
  player.essence += coinsValue(); clearCoins();
  dungeon.wave++;   // se continúa en la oleada siguiente
  suspendRun({ wave: dungeon.wave, cleared: dungeon.cleared, hp: player.hp, maxHp: player.maxHp, spectrum: PIGMENT_KEYS.length > PALETTE_SIZE,
    runEss: player.essence - dungeon.startEss, score: abyssScore(), rerolls: dungeon.rerolls });
  emitEv('abyssSuspend', dungeon.wave + 1);
  input.enabled = true;
  dungeon.state = 'cleared';
  exitToWorld(false);
}
function extractRun() {
  const got = bankEchoes(1);
  if (dungeon.cleared > 0) submitAbyssScore(dungeon.cleared, abyssScore());   // Ranking semanal
  clearSuspend();
  dungeon.extracted = got;
  emitEv('abyssExtract', got);
  input.enabled = true;
  dungeon.state = 'victory';
  dungeon.timer = 3.4;
  dungeon.fxT = 0;
  for (const c of RAINBOW) burst(player.x, player.y, c, 8, 380, { size: 6, life: 0.9 });
  sparkles(player.x, player.y, 12, 340);
  showBanner('¡BOTÍN EXTRAÍDO!', `+${got} Ecos del Abismo · Oleada ${dungeon.cleared} · ×${scoreMul().toFixed(2)}`, 3);
  sfxFanfare(true);
}
// Cartas tras la oleada (Abismo): subida de nivel · premio del Espectro · Duelo Sin Curación ×2 → y luego Estación
function abyssBetween() {
  const offers = [];
  if (dungeon.blessDue) offers.push(abyssRoll());
  if (dungeon.espectroCard) offers.push({ minRarity: 'rare', strict: true, ultra: true });
  if (dungeon.flawCard) offers.push(abyssRoll(), abyssRoll());
  dungeon.blessDue = dungeon.espectroCard = dungeon.flawCard = false;
  const step = () => {
    while (offers.length && !player.dead) {
      const roll = offers.shift(), cards = withEvolution(rollCards(3, roll));
      if (cards.length) { offerBlessing(cards, roll, step); return; }
    }
    if (dungeon.stationDue) openStation(); else afterRoom();
  };
  step();
}
// Mini-jefe Espectro Espejismo vencido (Abismo o sala Élite de Campaña)
function espectroWin(q) {
  espectroDown();
  bossBar(false);
  RAINBOW.forEach((c, i) => burst(q.x, q.y - 50, c, 10, 260 + i * 60, { size: 6, life: 0.9 }));
  burst(q.x, q.y - 50, '#3EE0A8', 16, 360, { size: 5, life: 0.7 });
  sparkles(q.x, q.y - 40, 12, 360);
  dropCoins(q.x, q.y - 30, ESPECTRO.reward.ess / 5, true, 5);
  addShake(0.8); haptic([40, 30, 80]);
  if (dungeon.mode === 'abyss') { dungeon.espectroCard = true; gainEchoes(ESPECTRO.reward.echoes); }   // en Campaña la sala Élite ya da carta Rara+
  showBanner('¡EL ESPECTRO SE QUIEBRA!', dungeon.mode === 'abyss' ? 'Carta Rara o Épica garantizada · +Ecos' : 'El espejo se hace añicos', 2.2);
  sfxFanfare(true);
  emitEv('espectro');
}
// Jefe oficial del Abismo vencido (Tintero, Reina o Lord en su nivel del ciclo)
function abyssBossWin(q) {
  const W = abyssWave(), name = beastName(q.type);
  foeBlast(q, '#FFB82E');
  dropCoins(q.x, q.y - 30, 14 + 4 * W.tier, true, 4);
  if (player.sinceHurt > dungeon.fightT) achFlag('noHit');
  showBanner(`¡${name.toUpperCase()} CAE!`, `${TIERS[W.tier].name} · Estación de descanso al terminar`, 2.6);
  sfxFanfare(true);
  emitEv('abyssBoss', q.type);
}

// ---------- Etapas (Mapa de Cromalia) ----------
const arenaSkin = () => (isFortress() ? 'obsidian' : isGarden() ? 'crystal' : 'pradera');
// ¿La sala i trae Mini-Jefe? (nodos x-1 de cada Mundo · Sala Élite de la Fortaleza sin etapas)
const miniRoom = (i) => { const t = roomType(i); return t === 'miniboss' || (isFortress() && !dungeon.stage && t === 'elite'); };
// Geometría de la sala i: la 1.ª y la del Jefe abiertas; el resto, una de las otras 3 sin repetir seguida
function layoutFor(i) {
  const dev = dungeon.portal?.dev?.layout;
  if (dev) return dev;
  if (dungeon.layouts[i]) return dungeon.layouts[i];
  const t = roomType(i);
  let id = 'open_clearing';
  if (miniRoom(i)) {   // Mini-Jefe: solo formaciones abiertas al centro (aparece en el centro despejado)
    const prev = dungeon.layouts[i - 1];
    const opts = MINI_LAYOUTS.filter((l) => l !== prev);
    id = opts[(Math.random() * opts.length) | 0];
  } else if (i > 0 && t !== 'boss') {
    const prev = dungeon.layouts[i - 1];
    const opts = LAYOUTS.filter((l) => l !== 'open_clearing' && l !== prev);
    id = opts[(Math.random() * opts.length) | 0];
  }
  dungeon.layouts[i] = id;
  return id;
}
// Cambio de sala tras cruzar una puerta: la arena se rehace con la geometría nueva (pantalla cubierta)
function rebuildRoom(i) {
  player.essence += coinsValue();
  clearCoins();
  resetArena();
  clearWalls();
  buildLayout(layoutFor(i), arenaSkin(), { clearCenter: miniRoom(i) });
  loadProps([]);
  clearHearts(); clearNodes(); clearProjectiles(); clearInkPools();
  clearAltars(); clearDoors(); clearTreasure();
  const sp = layoutSpawn();
  player.x = sp.x; player.y = sp.y; player.vx = player.vy = 0;
  player.aimX = 0; player.aimY = -1;
  snapCamera(player.x, player.y);
}
function stageMap(dur) {
  const S = dungeon.stage;
  if (S) showStageMap(roomPlan(), dungeon.wave, dungeon.picks, `${S.id} · ${S.name.toUpperCase()}`, dur);
}
// Pausa: título + cadena de la etapa
export function stagePauseHtml() {
  const S = dungeon.stage;
  if (!dungeon.active || !S) return '';
  return `${S.id} · ${S.name} · Sala <b>${Math.min(routeLen(), dungeon.wave + 1)}/${routeLen()}</b><div class="pstage">${stageMapHtml(roomPlan(), dungeon.wave, dungeon.picks)}</div>`;
}
// Bifurcación: 2 Puertas de Ruta, o la Puerta Monumental antes de la sala final
function stageDoors() {
  const nx = dungeon.wave + 1, plan = roomPlan();
  dungeon.state = 'doors';
  if (nx >= plan.length - 1) {
    placeDoors([], plan[plan.length - 1]);
    showBanner('@door PUERTA MONUMENTAL', plan[plan.length - 1] === 'boss' ? 'Más allá espera el Jefe' : plan[plan.length - 1] === 'miniboss' ? 'Un guardián cierra el paso' : 'La última prueba de la etapa', 1.3);
    return;
  }
  const ids = rollDoors(dungeon.stage.doors, dungeon.lastDoor);
  placeDoors(ids);
  showBanner('ELIGE TU CAMINO', 'Camina hacia una de las dos puertas', 1.2);
  unlockGuide.trigger('route_doors_intro');
}
function chooseDoor(id) {
  const nx = dungeon.wave + 1;
  if (id !== 'final') {
    const D = DOORS[id];
    setPlannedRoom(nx, D.room);
    dungeon.picks[nx] = id;
    dungeon.lastDoor = id;
    if (dungeon.wave === 1 && endingsOn()) dungeon.endRoute = DOOR_ENDING[id];   // Pradera: el Epílogo
    emitEv('route', id);
    showBanner(`@${D.icon} ${D.name.toUpperCase()}`, D.desc, 1.4);
  }
  dungeon.state = 'doorWarp';
  dungeon.timer = 0.95;
}
async function warpRoom() {
  dungeon.state = 'warping';
  await transition(() => rebuildRoom(dungeon.wave + 1));
  if (dungeon.active && dungeon.state === 'warping') nextRoom();
}
// Etapa completada: se guarda y se abre la siguiente (el mapa lleva a Kromi caminando hasta ella)
function stageWin() {
  const S = dungeon.stage;
  if (!S) return;
  const first = !save.stages.includes(S.id);
  if (first) save.stages.push(S.id);
  const nxt = STAGE_IDS[stageIndex(S.id) + 1] || null;
  dungeon.stageDone = { id: S.id, next: first ? nxt : null };
  // Parte 3 · desbloqueos orgánicos por nodo: Escudo Prismático (1-2), Violeta (2-1) y Esmeralda (2-2)
  if (S.id === '1-2' && !save.pshield) { save.pshield = true; emitEv('pshield'); }
  const col = S.id === '2-1' ? 'violet' : S.id === '2-2' ? 'emerald' : '';
  if (col && !save[col]) { save[col] = true; writeSave(); checkUnlocks(); emitEv('color', col); }
  writeSave();
}
const CARD_ROOMS = ['alchemy', 'elite', 'miniboss'];
const ABYSS_SKINS = ['pradera', 'crystal', 'obsidian'];
// Recompensa de la sala de puerta recién despejada (Alquimia · Forja · Élite)
function doorReward() {
  const t = roomType(dungeon.wave);
  // Recompensa de mini-jefe: +1 ranura de carta (6 → 8 como máximo)
  if (miniRoom(dungeon.wave) && addCardSlot()) shoutText(player.x, player.y - player.r * 3, `+1 RANURA DE CARTA · ${slotsMax()}`, '#FFFFFF', '#FFB82E');
  if (t === 'forge') {
    const pairs = [['forge_hp', 'forge_heal'], ['forge_hp', 'forge_cd'], ['forge_heal', 'forge_cd']];
    // Con el Escudo Prismático, la Forja puede ofrecer una mejora temporal del Escudo (60 %)
    if (save.pshield && Math.random() < 0.6) {
      const sh = ['forge_sh_dur', 'forge_sh_cd', ...(mods.shieldBreak ? [] : ['forge_sh_break'])];
      const other = ['forge_hp', 'forge_heal', 'forge_cd'][(Math.random() * 3) | 0];
      pairs.length = 0; pairs.push([sh[(Math.random() * sh.length) | 0], other]);
    }
    placeAltars(area.w / 2, safeRowY(), pairs[(Math.random() * pairs.length) | 0]);
    showBanner('@hammer FORJA', 'Camina hacia un altar', 1.6);
    dungeon.state = 'rest';
    return true;
  }
  if (t === 'alchemy') {
    addRainbowCharge(DOOR_REWARD.alchemyCharge);
    shoutText(player.x, player.y - player.r * 2.3, '+ PODER DE COLOR', '#FFFFFF', '#9B5DE5');
    const cards = withEvolution(rollCards(3, { prefer: DOOR_REWARD.alchemyCards }));
    if (cards.length) { offerBlessing(cards, {}, afterRoom); return true; }
  }
  if (t === 'elite') {
    dropCoins(player.x, player.y - 20, DOOR_REWARD.eliteCoins, true, 2);
    emitEv('room', dungeon.mode);   // más XP de Temporada
    const cards = withEvolution(rollCards(3, { minRarity: 'rare', strict: true }));
    if (cards.length) { offerBlessing(cards, { minRarity: 'rare', strict: true }, afterRoom); return true; }
  }
  return false;
}

function startIntro() {
  dungeon.state = 'intro';
  dungeon.timer = 1.5;
  const n = dungeon.wave + 1, type = roomType(dungeon.wave), cyc = roomCycle(dungeon.wave);
  const abyss = dungeon.mode === 'abyss';
  cardCtx.abyss = abyss; cardCtx.wave = n; cardCtx.colors = PIGMENT_KEYS.length;   // Ultra Rara: solo Abismo, oleada 4+
  setAbyssScale(abyss ? n : 0);   // Abismo: daño, ritmo y desgaste de curación por oleada (difficulty.js)
  const room = abyss ? `SALA ${(dungeon.wave % ROUTE.length) + 1}` : `SALA ${n}`;
  const S = dungeon.stage;
  if (isRush()) {   // Asalto de Jefes: cada ronda es un duelo directo con su propia arena
    const R = rushRound();
    setArenaSkin(R.skin); clearHazards(); setDarkness(false);
    showBanner(`@trophy RONDA ${rush.round + 1}/${ROUNDS.length}`, R.intro.title, 1.4);
    startBossIntro({ id: R.type, intro: R.intro });
    return;
  }
  if (abyss) {   // Abismo PRO: ciclo de 20 (mini-jefe 3/8/13/18 · jefes 5/10/15/20 · anomalías)
    const W = abyssWave();
    AB.anomaly = W.anomaly; AB.sub = W.kind === 'combat' ? subWaves(n) : 0;
    setArenaSkin(W.kind === 'boss' ? BOSS_SKIN[W.boss] : ABYSS_SKINS[cyc % ABYSS_SKINS.length]);
    setDifficulty(W.kind === 'boss' || W.kind === 'mini' ? Math.max(TIERS[W.tier].diff, dungeon.mastery?.lvl || 1) : dungeon.mastery?.lvl || 1);   // Nv2 Furioso (★★★) · Nv3 Abisal (★★★★)
    if (W.anomaly === 'nodmg') abyssK.heal = 0;   // Duelo Sin Curación
    if (W.kind === 'boss') {
      if (W.boss === 'lienzo_cero') loadLienzoFrames();
      const I = BOSS_INTRO()[W.boss];
      startBossIntro({ id: W.boss, intro: { ...I, title: W.tier > 1 ? `${I.title} · ${TIERS[W.tier].name}` : I.title } });
      return;
    }
    if (W.kind === 'mini') {
      loadEspectroFrames();
      startBossIntro({ id: 'espectro_espejismo', intro: { ...ESPECTRO.intro, sub: W.tier > 1 ? `${ESPECTRO.intro.sub} · ${TIERS[W.tier].name}` : ESPECTRO.intro.sub } });
      return;
    }
    if (W.kind === 'anomaly') { const A = ANOMALIES[W.anomaly]; showBanner(`@${A.icon} ANOMALÍA · ${A.name}`, A.sub, 2.4); return; }
  }   // cada ciclo del Abismo cambia de mundo
  if (S) stageMap(2.5);
  // Cada sala nueva repone barriles hasta 3–6
  if (dungeon.wave > 0 && type !== 'boss') spawnArenaBarrels(Math.max(0, barrelCount() - arenaBarrels()), breakSkin());
  if (isFortress()) clearHazards();
  const inList = HAZARDS.siphons.rooms.includes(dungeon.wave);
  if (isFortress() && (S ? type !== 'treasure' && (S.siphons ? dungeon.wave > 0 : inList) : inList)) spawnSiphons(HAZARDS.siphons.perRoom);
  if (S) {   // salas propias de las etapas
    if (type === 'treasure') { showBanner(isFortress() ? '@bag TESORO · ALTAR DEL PRISMA PERDIDO' : '@bag SALA DEL TESORO', 'Abre los cofres y elige un altar', 2); return; }
    if (type === 'miniboss') {
      const MB = MINI_BOSS[S.world];
      startBossIntro(S.world === 3 ? { id: 'centinela', intro: FORTALEZA.miniBossIntro } : S.world === 2 ? { id: 'prismato_rey', intro: MB.intro } : BIOME.roomBoss);
      return;
    }
    if (type === 'boss' && S.world === 1) {   // 1-3 Trono del Tintero: El Tintero Mayor en la sala final
      dungeon.bossFight = true;
      dungeon.boss = spawnEnemy('tintero', area.w / 2, 330);
      setBossPair(dungeon.boss);
      if (dungeon.boss && dungeon.mastery?.enemy > 1) { dungeon.boss.max = Math.round(dungeon.boss.max * dungeon.mastery.enemy); dungeon.boss.hp = dungeon.boss.max; }
      if (dungeon.boss) dungeon.boss.grow = 1;
      bossBar(true);
      startBossIntro(BIOME.boss);
      return;
    }
    if (type === 'alchemy') { showBanner(`@flask ${room} · ALQUIMIA`, 'Despéjala: carta de Alquimia garantizada', 1.8); return; }
    if (type === 'forge') { showBanner(`@hammer ${room} · FORJA`, 'Despéjala: vida, curación o recarga', 1.8); return; }
    if (type === 'elite' && espectroRoom()) { loadEspectroFrames(); startBossIntro({ id: 'espectro_espejismo', intro: ESPECTRO.intro }); return; }   // desde el Mundo 2
    if (type === 'elite') { showBanner(`@skull ${room} · SALA ÉLITE`, 'Enemigos más fuertes · premio raro', 1.8); return; }
  }
  if (type === 'rest') { showBanner(isFortress() ? '@gem ALTAR DEL PRISMA PERDIDO' : '@sparkle SALA DE DESCANSO', isFortress() ? '¿Curación segura o la Carta Maldita de Obsidiana?' : 'Camina hacia uno de los dos altares', 2); return; }
  if (type === 'boss') { startBossIntro(roomBoss()); return; }
  if (type === 'elite' && isFortress() && !S) { startBossIntro({ id: 'centinela', intro: FORTALEZA.miniBossIntro }); return; }
  if (type === 'elite') showBanner(`@skull ${room} · MINI-JEFE ÉLITE`, 'Enemigos más fuertes y con escudo', 2);
  else if (type === 'intense') showBanner(`@flame ${room} · COMBATE INTENSO`, 'Más enemigos y más duros: ¡el Jefe espera!', 2);
  else if (isFortress()) showBanner(`${room} · FORTALEZA DE OBSIDIANA`, dungeon.wave === 1 ? '¡Sifones del Vacío! Rómpelos con Alquimia: +12 % Rayo' : '¡Cuidado con las Grietas de Ámbar!', 1.8);
  else if (isGarden()) {
    const col = !S && JARDIN.colorRewards[dungeon.wave], C = col && !save[col] ? (col === 'violet' ? 'el Violeta' : 'la Esmeralda') : '';
    showBanner(`${room} · JARDÍN DE CRISTAL`, C ? `Supérala para ganar ${C}` : '¡Cuidado con las esquirlas!', 1.8);
  }
  else if (abyss) showBanner(`${room} · ${ROOM_INFO[type].name.toUpperCase()}`, n === save.abyssBest + 1 && n > 1 ? '¡Por el récord!' : `Abismo · Ciclo ${cyc + 1}`, 1.8);
  else showBanner(`${room} · COMBATE`, '¡Prepárate!', 1.8);
}
const arenaBarrels = () => props.filter((p) => p.type === 'barrel' && !(p.breakT > 0)).length;

function spawnPoint() {
  const M = area.wall + 70;
  for (let i = 0; i < 30; i++) {
    const x = rand(M, area.w - M), y = rand(M + 30, area.h * 0.72);
    if (Math.hypot(x - player.x, y - player.y) < 320) continue;
    if (hitsWall(x, y, 44) || hitsProp(x, y, 40)) continue;
    let near = false;
    for (const q of queue) if (Math.abs(q.x - x) < 60 && Math.abs(q.y - y) < 60) { near = true; break; }
    if (!near) return { x, y };
  }
  return { x: rand(M, area.w - M), y: M + 40 };
}

function queueWave() {
  const W = abyssWave();
  if (isRush() || W?.kind === 'boss') {   // duelo: solo el jefe (Furioso de la ronda o jefe del ciclo del Abismo)
    queue.push({ type: isRush() ? rushRound().type : W.boss, x: area.w / 2, y: area.wall + 210, delay: 0.3, puddle: PUDDLE * 1.8, king: true, foe: true, tier: W?.tier || 1 });
    return;
  }
  queueTroops(1, W);
  const S = dungeon.stage, mini = S && roomType(dungeon.wave) === 'miniboss';
  // Mini-Jefes: siempre en el centro abierto de la arena (un poco arriba), con radio libre de pilares
  const mc = arenaCenter();
  if (W?.kind === 'mini' || espectroRoom()) queue.push({ type: 'espectro_espejismo', x: mc.x, y: mc.y, delay: 0.5, puddle: PUDDLE * 1.8, king: true, foe: true, tier: W?.tier || (dungeon.mastery?.lvl >= 3 ? 2 : 1) });
  if (mini && S.world === 1) queue.push({ type: 'bruto', x: mc.x, y: mc.y, delay: 0.6, puddle: PUDDLE * 1.8, king: true });
  if (mini && S.world === 2) queue.push({ type: MINI_BOSS[2].type, x: mc.x, y: mc.y, delay: 0.5, puddle: PUDDLE * 1.8, king: true });
  if (isFortress() && (S ? mini : roomType(dungeon.wave) === 'elite')) {   // Sala 5: el Centinela de Cuarzo Negro
    queue.push({ type: FORTALEZA.miniBoss, x: mc.x, y: mc.y, delay: 0.5, puddle: PUDDLE * 1.8, king: true, foe: true });
  }
  if (isKingWave() && isFortress()) {   // Lord Monocromo baja del trono
    queue.push({ type: 'lord_monocromo', x: area.w / 2, y: area.wall + 220, delay: 0.4, puddle: PUDDLE * 1.8, king: true, foe: true });
  } else if (isKingWave() && isGarden()) {   // la Reina de Cristal aparece arriba al centro
    queue.push({ type: 'reina', x: area.w / 2, y: area.wall + 200, delay: 0.4, puddle: PUDDLE * 1.8, king: true, queen: true });
  } else if (isKingWave()) {   // el Bruto Rey aparece arriba al centro, con un charco más grande
    queue.push({ type: 'bruto', x: area.w / 2, y: area.wall + 170, delay: 0.6, puddle: PUDDLE * 1.8, king: true });
  }
}

// Tropa de la oleada (k = fracción: refuerzos del Abismo 0,6). Mini-jefe: escolta reducida.
// Anomalías: Oleada Dorada = slimes de tesoro · Lluvia de Pigmento = horda ×1,6.
function queueTroops(k = 1, W = abyssWave()) {
  const def = stageWave(dungeon.wave);
  let list = [];
  for (const type of FOE_TYPES) for (let i = 0; i < (def[type] || 0); i++) list.push(type);
  if (W?.anomaly === 'gold') list = Array.from({ length: Math.min(10, 5 + W.cycle * 2) }, () => 'gotero');
  const mul = k * (W?.kind === 'mini' || espectroRoom() ? 0.55 : 1) * (W?.anomaly === 'pigment' ? 1.6 : 1);
  list.length = Math.min(Math.ceil(list.length * mul), LIMITS.enemies - 3);
  const intense = roomType(dungeon.wave) === 'intense';
  list.forEach((type, i) => {
    const p = spawnPoint();
    queue.push({ type, x: p.x, y: p.y, delay: 0.15 + i * 0.22, puddle: PUDDLE, king: false, treasure: W?.anomaly === 'gold',
      elite: W?.anomaly !== 'gold' && (roomType(dungeon.wave) === 'elite' || Math.random() < mods.elite + (intense ? INTENSE.elite : 0)) });
  });
}

// Hace aparecer un enemigo de la cola (con su charco ya cumplido)
function spawnQueued(q) {
  const e = spawnEnemy(q.type, q.x, q.y, { king: q.king && !q.queen && !q.foe, elite: q.elite });
  if (e?.pstMax || e?.lz) { if (q.queen || q.foe) setBossPair(e); }   // zoom Jefe+Kromi sólo en duelos: en salas normales se ve toda la arena
  else if (e && dungeon.mode !== 'practice') introFoe(e, beastName(e.type));   // criatura nueva: placa misteriosa   // Duelo: zoom adaptativo Jefe + Kromi
  if (e && q.queen) { dungeon.queen = e; bossBar(true, JARDIN.roomBoss.hpBarName); }
  if (e && q.foe) { dungeon.foe = e; dungeon.foeDown = false; bossBar(true, isRush() ? rushRound().bar : FOE_BAR[q.type] || FOE_BAR.centinela); }
  if (e && q.foe && isRush() && q.type !== 'lienzo_cero') { e.max = Math.round(e.max * RUSH.hpMul); e.hp = e.max; }   // Furiosos: +25 % de vida
  if (e && q.type === 'lienzo_cero' && dungeon.portal?.dev?.lienzoHp) devLienzoPhase(e, dungeon.portal.dev.lienzoHp);
  if (e && dungeon.mode === 'abyss' && !q.foe) { e.max = Math.round(e.max * abyssHp(dungeon.wave + 1)); e.hp = e.max; }
  // v1.0 FASE 2: nivel por ciclo (Nv2 +35 % · Nv3 Abisal + BLINDADO), pacto Jefes Colosales, Espectro, tesoros y afijos
  if (e && q.type === 'espectro_espejismo') setEspectroTier(e, q.tier || 1);
  if (e && dungeon.mode === 'abyss' && q.foe) {
    const T = TIERS[q.tier || 1], k = (q.type === 'espectro_espejismo' ? 1 : T.hp) * (hasPact('bosshp') ? 1.25 : 1);
    if (k !== 1) { e.max = Math.round(e.max * k); e.hp = e.max; }
    if (T.affix) giveAffix(e, 'armored');
    if (q.tier > 1) bossBar(true, `${FOE_BAR[q.type] || ''} · NV${q.tier}`);
  }
  if (e && q.treasure) { e.treasure = true; e.spdK = 1.6; e.max = e.hp = Math.max(1, Math.round(e.max * 0.6)); }
  if (e && !q.king && !q.treasure && (nm.on ? randAffixChance() : dungeon.mode === 'abyss' && dungeon.wave + 1 > 40 && Math.random() < 0.2)) giveAffix(e);
  if (e && nm.curse) curseAll([e]);
  // Combate Intenso y Maestría (★★/★★★): más vida
  const hk = (roomType(dungeon.wave) === 'intense' && !q.king ? INTENSE.hp : 1) * (dungeon.mastery?.enemy || 1);
  if (e && hk !== 1) { e.max = Math.round(e.max * hk); e.hp = e.max; }
  if (e && q.type === 'lord_monocromo' && dungeon.portal?.dev?.lordHp) devLordPhase(e, dungeon.portal.dev.lordHp);
  if (e && !q.king && Math.random() < shieldChance()) giveShield(e);
  burst(q.x, q.y, COLORS.ink, q.king ? 24 : 10, q.king ? 300 : 180, { size: 4.5, up: 80 });
  if (q.king) { addShake(0.6); haptic([30, 30, 60]); }
  return e;
}

function seedCrystals() {
  for (const k of PIGMENT_KEYS) {
    const s = safeSpot(player.x, player.y, 200, 520);
    if (s) { spawnCrystal(k, s.x, s.y); sparkles(s.x, s.y, 2, 120); }
  }
}

// ---------- Entrada de jefe (bossIntro.js): IA en pausa, cámara al jefe con zoom, banda arcade ----------
// B: datos del jefe con .intro { title, sub, color, elite }. Jefes de sala y Mini-Jefe aparecen ya
// (sin charco) para que la cámara los presente; su escolta llega al empezar el combate.
function startBossIntro(B) {
  dungeon.state = 'bossIntro';
  dungeon.cine = true;            // main.js congela la simulación: nadie recibe daño
  input.enabled = false;
  releaseAll();
  let ent = dungeon.bossFight ? dungeon.boss : null;
  if (!dungeon.bossFight) {
    queueWave();
    const i = queue.findIndex((q) => q.king);
    if (i >= 0) { ent = spawnQueued(queue[i]); queue.splice(i, 1); if (ent) ent.grow = 1; }   // ya crecido: la IA está en pausa
  }
  const I = B.intro, c = I.color || '#FFB82E';
  const x = ent ? ent.x : area.w / 2, y = ent ? ent.y - Math.min(90, (ent.r || 30) * 1.3) : area.wall + 220;
  startBossCine({
    x, y, title: I.title, sub: I.sub, color: c, elite: !!I.elite,
    onImpact: () => {
      burst(x, y, c, 22, 420, { size: 6, up: 120 });
      burst(x, y, '#FFB82E', 10, 300, { size: 4.5 });
      burst(x, y, '#ffffff', 1, 0, { kind: 2, size: 160, life: 0.45 });
      sparkles(x, y - 20, 8, 260);
      addShake(0.75);
      haptic([40, 30, 80]);
      sfxBossImpact();
    },
  });
  sfxRoar();
  emitEv('bossIntro', B.id);
}

function victory() {
  dungeon.state = 'victory';
  dungeon.timer = 4.8;
  dungeon.fxT = 0;
  for (const z of arenaZones) purifyZone(z); // ¡vuelve el color a la arena!
  for (const c of RAINBOW) burst(player.x, player.y, c, 10, 420, { size: 6, life: 0.9 });
  burst(player.x, player.y, '#ffffff', 1, 0, { kind: 2, size: 220, life: 0.6 });
  sparkles(player.x, player.y, 12, 360);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU, d = rand(80, 260);
    splash(player.x + Math.cos(a) * d, player.y + Math.sin(a) * d * 0.8, rand(16, 30), RAINBOW[i % RAINBOW.length]);
  }
  dropCoins(player.x, player.y - 20, 30, true);
  addShake(0.8);
  haptic([40, 30, 40, 30, 90]);
  if (dungeon.stage) {
    stageWin();
    if (roomType(dungeon.wave) !== 'boss') showBanner(`¡ETAPA ${dungeon.stage.id} COMPLETADA!`, dungeon.stage.name, 3.2);
  } else if (!isGarden() && !isFortress() && !isRush()) showBanner(dungeon.mode === 'assault' ? '¡ASALTO SUPERADO!' : '¡GRIETA PURIFICADA!', '+ Esencia Cromática', 3.2);
  sfxFanfare(true);
  // Epílogo de la ruta elegida tras la Sala 2 (se muestra con el panel de victoria)
  const end = dungeon.endRoute;
  if (end && !save.endings.includes(end)) { save.endings.push(end); writeSave(); dungeon.newEnding = end; }
  if (!dungeon.hurtRun && dungeon.mode !== 'practice') achFlag('noHit');   // Logro «Intocable»
  if (nm.on) {   // Pesadilla superada: título, insignia carmesí y ×2 Ecos
    const first = nightmareClear();
    addEchoes(NM.echoes * 2); writeSave();
    crimsonBurst(player.x, player.y - 30);
    showToast('@crown SOBREVIVIENTE DE PESADILLA', first ? 'Título e insignia carmesí desbloqueados · Perfil y Ranking' : `+${NM.echoes * 2} Ecos del Abismo`, 3.2);
  }
  emitEv('win', dungeon.mode);
}

// Maestría: estrella nueva al vencer al jefe del mundo con el nivel elegido (tarjeta en el cierre)
function masteryStar(mode) {
  const lvl = dungeon.mastery?.lvl || 1, got = masteryWin(mode, lvl);
  dungeon.newDrop = awardBossDrop(mode, lvl);   // Beta · Drops de Jefes: material según ★ (panel de victoria)
  if (lvl === 4 && dungeon.newDrop) { const x = awardBossDrop(mode, lvl); if (x) { dungeon.newDrop.n += x.n; dungeon.newDrop.total = x.total; } }   // Pesadilla: +1 drop garantizado
  if (got) dungeon.newStar = { world: MASTERY_WORLDS[dungeon.mastery.world].name, stars: MASTERY_LV[got].stars, next: got < 3 ? MASTERY_LV[got + 1] : got === 3 && save.monocromo ? MASTERY_LV[4] : null };
}

// Ranking semanal: puntaje = oleadas × 1000 + Esencia ganada en la run
const abyssScore = () => Math.round((dungeon.cleared * 1000 + Math.max(0, Math.round(player.essence + coinsValue() - dungeon.startEss))) * scoreMul());   // × Pactos y Descensos
// Abismo: oleada superada → récord, XP, un poco de vida y Esencia, y a por la siguiente
function abyssCleared() {
  const n = dungeon.wave + 1;
  const record = n > save.abyssBest;
  dungeon.cleared = n;
  if (record) { save.abyssBest = n; writeSave(); }
  if ((n === 10 || n === 20) && addCardSlot()) shoutText(player.x, player.y - player.r * 3, `+1 RANURA DE CARTA · ${slotsMax()}`, '#FFFFFF', '#FFB82E');   // Abismo: jefes de hito
  const W = waveInfo(n);
  if (W.anomaly !== 'nodmg') player.hp = Math.min(player.maxHp, player.hp + player.maxHp * 0.2 * diff.heal * (hasPact('heal') ? 0.7 : 1));
  dropCoins(player.x, player.y - 20, 3 + Math.floor(n / 2), true);
  const eg = gainEchoes(echoesForWave(n, W.kind));   // Ecos del Abismo (pendientes hasta extraer o caer)
  dungeon.stationDue = stationAfter(n);
  dungeon.flawCard = W.anomaly === 'nodmg' && player.sinceHurt > dungeon.fightT;   // Duelo Sin Curación superado sin daño
  if (W.kind === 'boss' && W.boss === 'lienzo_cero' && !dungeon.foe?.alive) { /* Sello del Lienzo: lienzoWin */ }
  sparkles(player.x, player.y, 8, 260);
  emitEv('abyssWave', n);
  if (n === 3) emitEv('win', 'abyss');   // 3 oleadas cuentan como una Arena completada
  // Hito del Abismo (5, 10, 15, 20, 25): recompensa de primera vez
  const ms = claimMilestone(n);
  if (ms) {
    dropCoins(player.x, player.y - 20, Math.ceil(ms.ess / 5), true, 5);
    emitEv('abyssMilestone', ms);
  }
  if (record) checkCostumeGoals();   // Oleada 10: Serafín Prisma
  dungeon.state = 'between';
  dungeon.timer = 2;
  dungeon.blessDue = takeLevelUp();   // carta solo si la XP de Incursión subió de nivel
  if (ms) showBanner(`@trophy HITO DEL ABISMO · OLEADA ${n}`, `+${ms.ess} Esencia · +${ms.gems} Gemas Beta · +${ms.rankWaves * 6} Rango`, 2.6);
  else if (dungeon.flawCard) showBanner('¡DUELO PERFECTO!', `Sin daño: doble carta · +${eg} Ecos`, 2.2);
  else showBanner(record && n > 1 ? '¡NUEVO RÉCORD!' : '¡OLEADA SUPERADA!', `Oleada ${n} · ${W.anomaly === 'nodmg' ? 'sin curación' : '+Vida'} · +${eg} Ecos`, 1.8);
  sfxFanfare(record);
}

// Abismo: la oleada de altares (5, 10, 15…) también cuenta como superada
function abyssRestPassed() {
  const n = dungeon.wave + 1;
  dungeon.cleared = n;
  if (n > save.abyssBest) { save.abyssBest = n; writeSave(); checkCostumeGoals(); }
  emitEv('abyssWave', n);
  if (n === 3) emitEv('win', 'abyss');
  const ms = claimMilestone(n);
  if (ms) {
    dropCoins(player.x, player.y - 20, Math.ceil(ms.ess / 5), true, 5);
    emitEv('abyssMilestone', ms);
    showBanner(`@trophy HITO DEL ABISMO · OLEADA ${n}`, `+${ms.ess} Esencia · +${ms.gems} Gemas Beta · +${ms.rankWaves * 6} Rango`, 2.6);
  }
}

// ---------- Jardín de Cristal ----------
// Sala superada: el Violeta (Sala 2) y la Esmeralda (Sala 4) se ganan la primera vez (tarjeta al instante)
function gardenColor() {
  const col = JARDIN.colorRewards[dungeon.wave];
  if (!col || save[col]) return;
  save[col] = true; writeSave();
  checkUnlocks();
  emitEv('color', col);
}
// La Reina cae: su escolta se disuelve, lluvia de Esencia (220 la 1.ª vez, 80 en revancha) y Eclipse
function queenWin() {
  const q = dungeon.queen, R = JARDIN.roomBoss.reward;
  dungeon.queenDown = true;
  queue.length = 0;
  for (const e of enemies) if (e.alive && e !== q) damageEnemy(e, 9999, 0, 1, {});
  RAINBOW.forEach((c, i) => burst(q.x, q.y, c, 14, 300 + i * 70, { size: 7, life: 1.1 }));
  for (let i = 0; i < 3; i++) burst(q.x, q.y, i % 2 ? '#ffffff' : '#B79CFF', 1, 0, { kind: 2, size: 240 + i * 200, life: 0.5 + i * 0.18 });
  sparkles(q.x, q.y, 18, 460);
  dungeon.firstQueen = !save.reina;
  dropCoins(q.x, q.y - 30, (dungeon.firstQueen ? R.first : R.again) / 4, true, 4);
  save.reina = true;
  masteryStar('garden');
  writeSave();
  checkCostumeGoals();   // Caballero Cristal
  bossBar(false);
  addShake(1); haptic([60, 40, 60, 40, 160]);
  showBanner('¡LA REINA CAE!', `+${dungeon.firstQueen ? R.first : R.again} Esencia Cromática`, 3.2);
  sfxFanfare(true);
  emitEv('queen', dungeon.firstQueen);
}

// ---------- Fortaleza de Obsidiana ----------
// El Centinela cae: lluvia de Esencia y el resto de la sala sigue
function centinelaWin(c) {
  bossBar(false);
  RAINBOW.forEach((col, i) => burst(c.x, c.y, col, 10, 260 + i * 60, { size: 6, life: 0.9 }));
  sparkles(c.x, c.y, 12, 380);
  dropCoins(c.x, c.y - 30, 12, true, 4);
  addShake(0.8); haptic([40, 30, 80]);
  showBanner('¡EL CENTINELA SE QUIEBRA!', 'Cuarzo negro hecho polvo', 2.2);
  sfxFanfare(true);
}
// Lord Monocromo cae: Final Verdadero, Forja Solar, título y Modo Pesadilla
function lordWin(q) {
  const R = LORD.reward;
  queue.length = 0;
  for (const e of enemies) if (e.alive && e !== q) damageEnemy(e, 9999, 0, 1, {});
  clearHazards();
  RAINBOW.forEach((c, i) => burst(q.x, q.y, c, 16, 320 + i * 70, { size: 7, life: 1.2 }));
  for (let i = 0; i < 4; i++) burst(q.x, q.y, i % 2 ? '#ffffff' : '#FFB82E', 1, 0, { kind: 2, size: 260 + i * 220, life: 0.5 + i * 0.18 });
  sparkles(q.x, q.y, 22, 500);
  const first = !save.monocromo;
  dungeon.firstLord = first;
  dropCoins(q.x, q.y - 30, (first ? R.first : R.again) / 4, true, 4);
  save.monocromo = true;
  dungeon.lordNews = [];
  if (!save.trueEnding) { save.trueEnding = true; dungeon.lordNews.push('ending'); }
  if (!save.endings.includes('verdadero')) save.endings.push('verdadero');   // se sincroniza en «finales» (progressSync)
  if (grantAspect(FORT_REWARDS.aspect)) dungeon.lordNews.push('aspect');
  if ((dungeon.mastery?.lvl || 1) >= 3 && !save.titles.includes('arquitecto')) { save.titles.push('arquitecto'); dungeon.lordNews.push('title'); }
  masteryStar('fortress');
  // Beta Final: Kromi Prisma 01 de Fundador (local + Bóveda) y, la primera vez, la pantalla de cierre de la Beta
  dungeon.founder = earnPrisma01();
  dungeon.betaFinale = IS_BETA_FINAL && !save.betaFinaleSeen;
  writeSave();
  bossBar(false);
  addShake(1.2); haptic([60, 40, 60, 40, 200]);
  showBanner('¡LORD MONOCROMO CAE!', `+${first ? R.first : R.again} Esencia Cromática`, 3.2);
  sfxFanfare(true);
  setTimeout(() => sfxFanfare(true), 650);
  emitEv('lord', first);
}
function foeDown() {
  const f = dungeon.foe;
  dungeon.foeDown = true;
  if (f.type === 'espectro_espejismo') espectroWin(f);
  else if (f.type === 'lienzo_cero') lienzoWin(f);
  else if (isRush()) rushFoeWin(f);
  else if (dungeon.mode === 'abyss') abyssBossWin(f);
  else if (f.type === 'lord_monocromo') lordWin(f); else centinelaWin(f);
}

// ---------- Kromi v1.0: Lienzo Cero y Asalto de Jefes ----------
function foeBlast(q, col) {
  queue.length = 0;
  for (const e of enemies) if (e.alive && e !== q) damageEnemy(e, 9999, 0, 1, {});
  clearHazards(); setDarkness(false); clearBossExtras(); clearQueenExtras(); clearLienzo();
  for (const e of enemies) if (e.alive && e.type === 'sifon') { e.alive = false; e.remove = true; }
  RAINBOW.forEach((c, i) => burst(q.x, q.y, c, 14, 300 + i * 70, { size: 7, life: 1.1 }));
  for (let i = 0; i < 3; i++) burst(q.x, q.y, i % 2 ? '#ffffff' : col, 1, 0, { kind: 2, size: 240 + i * 220, life: 0.5 + i * 0.18 });
  sparkles(q.x, q.y, 18, 460);
  bossBar(false);
  addShake(1); haptic([60, 40, 60, 40, 160]);
}
// Ronda del Asalto superada (Tintero, Reina o Lord Furiosos): sin recompensas de campaña
function rushFoeWin(q) {
  foeBlast(q, '#FFB82E');
  dropCoins(q.x, q.y - 30, 10, true, 4);
  showBanner(`¡RONDA ${rush.round + 1} SUPERADA!`, `${rushRound().intro.title} · ${fmtRush(rush.t * 100)}`, 2.2);
  sfxFanfare(true);
}
// Lienzo Cero cae: insignia [RETADOR], Bestiario, Final Secreto y Sellos del Lienzo
function lienzoWin(q) {
  foeBlast(q, '#E9E4FF');
  const R = LIENZO.reward, first = !save.lienzo;
  dropCoins(q.x, q.y - 30, (first ? R.first : R.again) / 4, true, 4);
  dungeon.lienzoNews = [];
  if (first) {
    save.lienzo = true;
    if (!save.titles.includes('retador')) save.titles.push('retador');
    if (!save.endings.includes('lienzo')) save.endings.push('lienzo');
    dungeon.lienzoNews.push('first');
  }
  writeSave();
  dungeon.lienzoTime = lienzoTime(q);
  if (dungeon.mode === 'abyss') awardSeals(1);   // Abismo (oleada 20, 40…): 1 Sello del Lienzo
  showBanner('¡LIENZO CERO SE QUIEBRA!', `+${first ? R.first : R.again} Esencia Cromática`, 3.2);
  sfxFanfare(true);
  setTimeout(() => sfxFanfare(true), 650);
  emitEv('lienzo', first);
}
// Fin de ronda: siguiente jefe tras los 2 pedestales, o victoria al caer Lienzo Cero
function rushRoundCleared() {
  if (rushLast()) { rushWin(); return; }
  rushNext();
  dungeon.state = 'rushRest';
  dungeon.timer = RUSH.between;
  showBanner('ELIGE UN PEDESTAL', `Vida o riesgo · Ronda ${rush.round + 1}: ${rushRound().intro.title}`, 1.8);
}
function rushWin() {
  const res = stopRush(true);
  dungeon.rushRes = res;
  awardSeals(2);   // Asalto ganado: 2 Sellos del Lienzo
  victory();
  showBanner('¡ASALTO DE JEFES SUPERADO!', `Tiempo ${fmtRush(res.cs)}${res.record ? ' · ¡NUEVO RÉCORD!' : ''}`, 3.4);
}
// Tarjetas de la primera victoria contra Lienzo Cero (en el cierre)
function lienzoCards() {
  const news = dungeon.lienzoNews || [];
  dungeon.lienzoNews = null;
  if (!news.includes('first')) return;
  showCard({ tag: 'INSIGNIA', title: '[RETADOR]', img: PROP_IMG.challenger, imgFb: 'trophy', txt: 'Venciste a Lienzo Cero. Tu insignia de Retador brilla en el Ranking del Abismo.', btn: '¡A POR MÁS!' });
  showCard({ tag: 'BESTIARIO', title: 'Lienzo Cero', img: LIENZO_PORTRAIT, imgFb: 'skull', txt: 'El Soberano del Vacío ya está en el Bestiario del Códice.', btn: '¡GENIAL!' });
  showCard({ tag: `FINAL SECRETO (${endingCount()}/${ENDING_TOTAL})`, title: 'El Lienzo en Blanco', img: LIENZO_PORTRAIT, imgFb: 'rainbow',
    txt: 'Cuando el último color volvió a Cromalia, quedó un lienzo en blanco esperando. Kromi lo miró… y pintó la primera línea.',
    extra: `Reúne ${SEALS.goal} Sellos del Lienzo para reclamar el Aspecto secreto Kromi Anomalía en el Vestidor.`, btn: '¡CROMALIA VIVE!' });
}
// Tarjetas del Final Verdadero / gelatina / título (en el cierre de la victoria)
function lordCards() {
  const news = dungeon.lordNews || [];
  dungeon.lordNews = null;
  if (news.includes('title')) showCard({ tag: 'TÍTULO', title: FORT_REWARDS.title, imgFb: 'column', txt: 'Venciste a Lord Monocromo en Maestría ★★★. Cromalia ya tiene arquitecto.', btn: '¡A LA ALTURA!' });
  if (news.includes('aspect')) showCard({ tag: 'ASPECTO MÍTICO', title: 'Obsidiana Forja', imgFb: 'flame', txt: 'Kromi de obsidiana con vetas de oro fundido y brasas de forja. Ya está en tu Vestidor.', btn: '¡ME LO PONGO!' });
  if (news.includes('ending')) showCard({ tag: 'FINAL VERDADERO', title: FORT_REWARDS.ending.title, img: EPILOGUE_TRUE, imgFb: 'rainbow', txt: FORT_REWARDS.ending.txt,
    extra: 'Vuelve a leerlo en el Códice › Epílogos. Nuevo: Maestría ★★★★ Pesadilla al conseguir ★★★ en cada mundo.', btn: '¡CROMALIA VIVE!' });
}

// ---------- Rutas de portal ----------
const routesOn = () => !dungeon.stage && (dungeon.mode === 'rift' || dungeon.mode === 'assault' || isGarden() || isFortress()) && !dungeon.bossFight;
const endingsOn = () => dungeon.mode === 'rift' || dungeon.mode === 'assault';   // los Epílogos son de la Pradera
function afterRoom() {
  if (dungeon.stage) stageDoors();
  else if (routesOn() && ROUTE_AFTER.includes(dungeon.wave)) routeChoice();
  else nextRoom();
}
function routeChoice() {
  dungeon.state = 'route';
  // A la altura de Kromi (a sus lados, se arman al alejarse) y con el cartel en el piso, visibles en pantalla
  const ay = Math.max(area.wall + 330, Math.min(area.h - area.wall - 80, player.y - 30));
  placeGates(area.w / 2, ay);
  showBanner('ELIGE TU RUTA', dungeon.wave === ENDING_ROOM && endingsOn() ? 'Este portal decide tu Epílogo' : 'Camina hacia un portal', 1.8);
}
function chooseRoute(id) {
  applyRoute(id);
  dungeon.route = id;
  if (dungeon.wave === ENDING_ROOM && endingsOn()) dungeon.endRoute = id;   // los Epílogos son de la Pradera
  emitEv('route', id);
  const R = ROUTES[id];
  showBanner(`@${R.icon} ${R.name.toUpperCase()}`, R.desc, 1.8);
  dungeon.state = 'routeDone';
  dungeon.timer = 1.4;
}

// ---------- ADN Kromi: bonos al despejar una sala de combate (siempre al terminar: regla de silencio) ----------
// Lienzo Iluminado: ≥ 55 % del suelo pintado → el emblema central late en dorado: +10 % de Rayo y +8 Esencia.
// Sala Impecable: sin recibir daño → +15 % de la Esencia ganada en la sala y destello en el borde.
const CANVAS_GOAL = 0.55, CANVAS_ESS = 8, CANVAS_RAY = 0.1, FLAWLESS = 0.15;
function roomStart() { nm.curse = false; nm.warned = false; dungeon.fightT = 0; dungeon.roomEss0 = player.essence + coinsValue(); resetCoverage(); }
function roomBonuses() {
  if (dungeon.mode === 'practice' || dungeon.roomEss0 == null) return;
  const lit = paintCoverage() >= CANVAS_GOAL, flawless = player.sinceHurt > dungeon.fightT;
  const roomEss = Math.max(0, player.essence + coinsValue() - dungeon.roomEss0);
  dungeon.roomEss0 = null;
  const parts = [];
  if (lit) {
    player.essence += CANVAS_ESS;
    addRainbowCharge(CANVAS_RAY);
    dungeon.emblemT = 1.6;
    const R = floorRect();
    sparkles(R.x + R.w / 2, R.y + R.h / 2, 8, 260);
    parts.push(`Lienzo Iluminado +${CANVAS_ESS} · +10 % Rayo`);
  }
  if (flawless && roomEss > 0) {
    const n = Math.max(1, Math.round(roomEss * FLAWLESS));
    player.essence += n;
    parts.push(`Sala Impecable +${n} Esencia`);
  }
  if (!parts.length) return;
  edgeFlash(flawless && !lit ? '#BDEFFF' : '#FFD23F');
  showToast('@sparkle BONO DE SALA', parts.join(' · '), 2.8);
}
// Pulso dorado del emblema central del suelo ilustrado (anillos que se expanden, mezcla aditiva)
function drawEmblemPulse(ctx) {
  dungeon.emblemT = Math.max(0, dungeon.emblemT - 1 / 60);
  const R = floorRect(), x = R.x + R.w / 2, y = R.y + R.h / 2, k = 1 - dungeon.emblemT / 1.6;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 3; i++) {
    const f = (k * 1.4 - i * 0.22);
    if (f <= 0 || f >= 1) continue;
    ctx.globalAlpha = (1 - f) * 0.75;
    ctx.strokeStyle = i === 1 ? '#FFFFFF' : '#FFD23F'; ctx.lineWidth = 14 * (1 - f) + 3;
    ctx.beginPath(); ctx.ellipse(x, y, 60 + f * 260, (60 + f * 260) * 0.62, 0, 0, TAU); ctx.stroke();
  }
  ctx.globalAlpha = Math.max(0, 0.5 - k * 0.5);
  ctx.fillStyle = '#FFD23F';
  ctx.beginPath(); ctx.ellipse(x, y, 150, 95, 0, 0, TAU); ctx.fill();
  ctx.restore();
}

// ---------- Bendición Prisma ----------
function nextRoom() {
  // Fortaleza: los Sifones que quedaron en pie se disuelven al cambiar de sala
  if (hazOn()) for (const e of enemies) if (e.alive && e.type === 'sifon') { e.alive = false; e.remove = true; burst(e.x, e.y - e.r, '#3A2F5C', 10, 200, { size: 4 }); }
  clearAltars();
  clearGates();
  dungeon.eventFight = false;
  if (dungeon.mode === 'abyss') { dungeon.foe = null; dungeon.foeDown = false; clearHazards(); setDarkness(false); }
  dungeon.wave++;
  startIntro();
}

function offerBlessing(cards, roll = {}, after = nextRoom) {
  dungeon.state = 'bless';
  input.enabled = false;
  releaseAll();
  const reroll = () => {
    if (dungeon.rerolls <= 0) return null;
    const fresh = withEvolution(rollCards(3, { ...roll, exclude: cur.map((c) => c.id) }));
    if (!fresh.length) return null;
    dungeon.rerolls--;
    emitEv('reroll');
    cur = fresh;
    return { cards: fresh, left: dungeon.rerolls };
  };
  let cur = cards;
  const go = () => {
    if (dungeon.state !== 'bless') return;   // la run terminó mientras elegía
    input.enabled = true;
    after();
  };
  const take = (id) => {
    grantCard(id);
    if (isEvo(id)) evolved(id);
    if (id === 'espectro_total') spectrumOn();
    syncPerks();
    for (const col of RAINBOW) burst(player.x, player.y, col, 3, 280, { size: 5 });
    burst(player.x, player.y, '#ffffff', 1, 0, { kind: 2, size: 90, life: 0.4 });
    sparkles(player.x, player.y, 8, 260);
    player.squashV += 9;
    emitEv('bless', id);
    // Guía de Desbloqueos: primera carta / primera Evolución Dorada (continúa al cerrar la tarjeta)
    const C = isEvo(id) ? EVOS.find((e) => e.id === id) : CARDS.find((c) => c.id === id);
    const g = { name: C?.name, icon: C?.icon, img: CARD_IMG[id], onClose: go };
    if (dungeon.mode !== 'practice' && unlockGuide.trigger(isEvo(id) ? 'first_evolution' : 'first_card', g)) return;
    go();
  };
  showBlessings(cards, (id) => run[id], (id) => {
    // Ranuras llenas y la carta es NUEVA: paso rápido para reemplazar una (devuelve Esencia) o descartarla
    if (!needsSlot(id)) { take(id); return; }
    const owned = CARDS.filter((c) => run[c.id] > 0 && !isRelic(c.id));
    showSlotSwap(CARDS.find((c) => c.id === id), owned, (cid) => run[cid], { used: slotsUsed(), max: slotsMax(), refund: SLOTS.refund, discard: SLOTS.discard }, (old) => {
      if (old) {
        const ess = dropCard(old);
        player.essence += ess;
        shoutText(player.x, player.y - player.r * 2.6, `+${ess} ESENCIA`, '#FFFFFF', '#9B5DE5');
        take(id);
      } else {
        player.essence += SLOTS.discard;
        shoutText(player.x, player.y - player.r * 2.6, `DESCARTADA · +${SLOTS.discard} ESENCIA`, '#FFFFFF', '#9B5DE5');
        syncPerks();
        go();
      }
    });
  }, {
    rerolls: dungeon.rerolls, onReroll: reroll, slots: { used: slotsUsed(), max: slotsMax() },
    // v1.0 FASE 3 · Dado Extra: 1 cambio gratis más por incursión (anuncio con recompensa / VIP)
    adReroll: {
      ready: () => dungeon.adReroll && dungeon.mode !== 'practice' && adAvailable('reroll'),
      label: adLabel('reroll', 'DADO EXTRA'), icon: svgIcon('dice'),
      onClaim: async () => {
        if (!dungeon.adReroll || !(await rewarded('reroll')) || dungeon.state !== 'bless') return null;
        dungeon.adReroll = false;
        dungeon.rerolls++;
        return reroll();
      },
    },
    // SALTAR (+Esencia): salir sin carta ni reemplazo (escala con la oleada)
    skip: skipEssence(), onSkip: () => {
      const ess = skipEssence();
      player.essence += ess;
      shoutText(player.x, player.y - player.r * 2.6, `SALTAR · +${ess} ESENCIA`, '#FFFFFF', '#9B5DE5');
      go();
    },
  });
}

// Selectores de oleada del Abismo: pueden sacar la Ultra Rara (blessings.js · ultraEligible decide el resto)
const abyssRoll = () => (dungeon.mode === 'abyss' ? { ultra: true } : {});

// Espectro Total: los 2 pigmentos que faltan entran a la paleta SOLO en esta incursión (save.palette no cambia;
// endRunState la restaura). Llegan con medio depósito para poder usarlos ya. Pulso cromático sobre Kromi.
export function spectrumOn() {
  const add = PALETTE_ALL.filter((k) => !PIGMENT_KEYS.includes(k));
  if (!add.length) return false;
  PIGMENT_KEYS.push(...add);
  cardCtx.colors = PIGMENT_KEYS.length;
  for (const k of add) player.stomach[k] = Math.max(player.stomach[k] || 0, player.stomachMax * 0.5);
  paletteSpectrum();
  for (const k of PIGMENT_KEYS) burst(player.x, player.y - 20, COLORS[k], 6, 320, { size: 6, life: 0.7, up: 60 });
  burst(player.x, player.y, '#ffffff', 1, 0, { kind: 2, size: 130, life: 0.5 });
  sparkles(player.x, player.y - 30, 14, 340);
  player.squashV += 12;
  showBanner('@spectrum ¡ESPECTRO TOTAL!', 'Los 5 pigmentos hasta el final de la incursión', 2);
  achFlag('spectrum');   // Logro «Pentacromático»
  addShake(0.3);
  sfxFanfare(true);
  return true;
}

// Foto de la run para la Run Card compartible (antes de que resetRun la borre)
function runSnap(title, stat, statLbl) {
  return {
    mode: dungeon.mode, title, stat, statLbl,
    cards: CARDS.filter((c) => run[c.id]).map((c) => ({ id: c.id, lv: run[c.id] })),
    evos: EVOS.filter((e) => run[e.id]).map((e) => e.id),
    ending: dungeon.endRoute || null, endingNew: !!dungeon.newEnding,
  };
}

// Evolución elegida: Códice + celebración dorada
function evolved(id) {
  const fresh = discoverEvo(id);
  const E = EVOS.find((e) => e.id === id);
  showBanner('★ ¡EVOLUCIÓN! ★', E.name + (fresh ? ' · nueva en el Códice' : ''), 2);
  for (let i = 0; i < 3; i++) burst(player.x, player.y - 30, '#FFD23F', 8, 340, { size: 6, life: 0.8, up: 100 });
  sparkles(player.x, player.y - 30, 12, 320);
  addShake(0.35);
}

// Sala de Descanso: aplica el altar elegido. El Cofre Maldito ofrece la carta y luego despierta a los Brutos.
function chooseRest(id) {
  const res = resolveRest(id);
  if (res.perks) syncPerks();
  emitEv('rest', id);
  dungeon.state = 'restDone';
  dungeon.timer = res.offer ? 0.8 : REST.after;
  dungeon.restRes = res;
}
function wakeBrutes(n) {
  for (let i = 0; i < n; i++) {
    const p = spawnPoint();
    queue.push({ type: 'bruto', x: p.x, y: p.y, delay: 0.2 + i * 0.35, puddle: PUDDLE * 1.3, king: false, elite: false });
  }
  dungeon.eventFight = true;
  dungeon.state = 'fight';
  showBanner('@skull ¡COFRE MALDITO!', `¡Despertaron ${n} Brutos!`, 1.8);
  addShake(0.4);
}

// ---------- Jefe ----------
const CORNERS = () => [[area.wall + 90, area.wall + 130], [area.w - area.wall - 90, area.wall + 130], [area.wall + 90, area.h - area.wall - 110], [area.w - area.wall - 90, area.h - area.wall - 110]];
function cornerCrystals() {
  const cs = CORNERS().sort(() => Math.random() - 0.5);
  PIGMENT_KEYS.forEach((k, i) => { const [x, y] = cs[i]; spawnCrystal(k, x + rand(-20, 20), y + rand(-20, 20)); sparkles(x, y, 2, 120); });
}

function bossWin() {
  const b = dungeon.boss;
  dungeon.state = 'victory';
  dungeon.timer = 5.6;
  dungeon.fxT = 0;
  for (const e of enemies) if (e.alive && e !== b) damageEnemy(e, 9999, 0, 1, {});
  for (const z of arenaZones) purifyZone(z);
  // Onda arcoíris masiva
  RAINBOW.forEach((c, i) => burst(b.x, b.y, c, 16, 300 + i * 70, { size: 7, life: 1.1 }));
  for (let i = 0; i < 4; i++) burst(b.x, b.y, i % 2 ? '#ffffff' : RAINBOW[i], 1, 0, { kind: 2, size: 260 + i * 200, life: 0.5 + i * 0.18 });
  sparkles(b.x, b.y, 20, 480);
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * TAU, d = rand(60, 520);
    splash(b.x + Math.cos(a) * d, b.y + Math.sin(a) * d * 0.9, rand(18, 40), RAINBOW[i % RAINBOW.length]);
  }
  // 1.ª victoria: 150 de Esencia; revancha desde el Santuario: 60
  dungeon.firstBoss = !save.boss;
  dropCoins(b.x, b.y - 30, dungeon.firstBoss ? 50 : 20, true, 3);
  addShake(1);
  haptic([60, 40, 60, 40, 160]);
  save.boss = true; save.dash = true;
  masteryStar('boss');
  stageWin();
  writeSave();
  checkCostumeGoals();   // Rey de Cromalia
  bossBar(false);
  emitEv('win', 'boss');
  showBanner('¡EL TINTERO CAE!', dungeon.firstBoss ? '+150 Esencia Cromática' : '+60 Esencia Cromática', 3.2);
  sfxFanfare(true);
  setTimeout(() => sfxFanfare(true), 650);
}

// Tarjeta de Maestría: estrella nueva (★ la primera victoria del mundo; ★★/★★★ con el nivel elegido)
function starCard() {
  const S = dungeon.newStar;
  if (!S) return;
  dungeon.newStar = null;
  showCard({ tag: 'MAESTRÍA', title: `${S.stars} ${S.world}`, imgFb: 'star',
    txt: S.next ? `Nuevo nivel disponible: ${S.next.stars} (${S.next.txt}). Elígelo en el Santuario, junto a JUGAR.` : '¡Maestría completa! Repite cuando quieras con ★★★ para máximas recompensas.',
    btn: '¡GENIAL!' });
}

// ---------- v1.0 FASE 3 · Recompensas voluntarias (ads.js) ----------
// Revivir: solo Campaña / Pradera / Jardín / Fortaleza / Jefe / Asalto (no Abismo, Asalto de Jefes, Práctica ni Pesadilla)
function reviveOffer(m) {
  if (!dungeon.adRevive || nm.on || m === 'abyss' || m === 'bossrush' || m === 'practice' || !adAvailable('revive')) return null;
  return { label: adLabel('revive', 'REVIVIR'), icon: adIcon(), onClaim: () => rewarded('revive'), onRevive: reviveRun };
}
function reviveRun() {
  dungeon.adRevive = false;
  revivePlayer(player.x, player.y);
  player.invuln = 3;   // 3 s para reubicarse
  clearProjectiles();
  dungeon.state = dungeon.preDie && dungeon.preDie !== 'dying' ? dungeon.preDie : 'fight';
  input.enabled = true;
  for (const col of RAINBOW) burst(player.x, player.y, col, 4, 320, { size: 5 });
  burst(player.x, player.y, '#ffffff', 1, 0, { kind: 2, size: 140, life: 0.5 });
  sparkles(player.x, player.y, 12, 300);
  player.squashV += 12;
  showBanner('¡KROMI REVIVE!', 'Una segunda oportunidad', 1.6);
}
// Esencia x2 al ganar (una vez por incursión y solo si hubo Esencia)
function doubleOffer(got) {
  if (got <= 0 || dungeon.doubled || dungeon.mode === 'practice' || !adAvailable('double')) return null;
  return {
    label: adLabel('double', `ESENCIA x2 (+${got})`), icon: adIcon(),
    onClaim: async () => {
      if (dungeon.doubled || !(await rewarded('double')) || dungeon.doubled) return null;
      dungeon.doubled = true;
      player.essence += got;
      save.essence = player.essence;
      writeSave();
      return { got: got * 2, total: player.essence };
    },
  };
}

// Con las monedas recogidas: panel con acceso directo a la tienda.
function cleared() {
  dungeon.state = 'cleared';
  dungeon.allMagnet = false;
  player.essence += coinsValue();  // las que quedaran en el piso cuentan igual
  clearCoins();
  input.enabled = false;
  const got = player.essence - dungeon.startEss, xp = save.xp - dungeon.xp0;
  const L = dungeon.lobby;
  const labels = L ? { map: 'VOLVER AL SANTUARIO', shop: 'MEJORAS' } : {};
  const winTitle = isRush() ? '¡ASALTO DE JEFES SUPERADO!' : dungeon.stage && !dungeon.bossFight ? `¡ETAPA ${dungeon.stage.id} SUPERADA!` : dungeon.bossFight ? '¡TINTERO VENCIDO!' : isFortress() ? '¡FORTALEZA LIBERADA!' : isGarden() ? '¡JARDÍN LIBERADO!' : dungeon.mode === 'assault' ? '¡ASALTO SUPERADO!' : dungeon.mode === 'abyss' ? '¡BOTÍN EXTRAÍDO!' : '¡GRIETA PURIFICADA!';
  labels.share = runSnap(winTitle, `+${got}`, 'ESENCIA GANADA');
  labels.drop = dungeon.newDrop; dungeon.newDrop = null;
  labels.double = doubleOffer(got);   // v1.0 FASE 3: Esencia x2 (anuncio con recompensa / VIP)
  if (dungeon.bossFight) {
    player.canDash = true;
    if (dungeon.firstBoss) {
      showWorldClear(got, player.essence,
        () => { input.enabled = true; exitToWorld(true, false); },
        () => { input.enabled = true; exitToWorld(true, true); },
        { ...labels, crown: true, crownSrc: crownUrl });
      return;
    }
    showVictory(got, player.essence,
      () => { input.enabled = true; exitToWorld(true, true); },
      () => { input.enabled = true; exitToWorld(true, false); },
      { title: '¡TINTERO VENCIDO!', xp, kromiImg: kromiPose(), ...labels });
    starCard();
    return;
  }
  showVictory(got, player.essence,
    () => finaleThen(() => { input.enabled = true; exitToWorld(true, true); }),
    () => finaleThen(() => { input.enabled = true; exitToWorld(true, false); }),
    { kromiImg: kromiPose(), note: rushNote(), title: dungeon.stage || isRush() ? winTitle : isFortress() ? '¡FORTALEZA LIBERADA!' : isGarden() ? '¡JARDÍN LIBERADO!' : dungeon.mode === 'assault' ? '¡ASALTO SUPERADO!' : dungeon.mode === 'abyss' ? '¡BOTÍN EXTRAÍDO!' : '¡GRIETA PURIFICADA!', xp, ...labels });
  if (isGarden()) checkUnlocks();   // ¡ECLIPSE! (primera victoria sobre la Reina)
  starCard();
  if (isFortress()) lordCards();
  lienzoCards();
  const end = dungeon.newEnding;
  if (end) {
    dungeon.newEnding = null;
    const R = ROUTES[end], E = ENDINGS[end];
    showCard({ tag: `EPÍLOGO DESBLOQUEADO (${endingCount()}/${ENDING_TOTAL})`, title: E.title, img: R.img, imgFb: R.icon,
      txt: E.txt, extra: 'Vuelve a leerlo en el Códice › Epílogos.', btn: '¡LO TENGO!' });
  }
}
// Pose de victoria dibujada del aspecto equipado (Kromi Anomalía: skins/anomalia/victory.webp)
const kromiPose = () => (save.cos.set === 'skin_anomalia' ? anomaliaPose() : '');   // Kromi Anomalía: victory.webp en la victoria
const rushNote = () => {
  const r = dungeon.rushRes;
  if (!isRush() || !r) return '';
  const tail = r.record ? ' · ¡NUEVO RÉCORD!' : rush.dev ? ' · prueba DEV (sin récord)' : save.rush.best ? ` · Récord <b>${fmtRush(save.rush.best)}</b>` : '';
  return `Tiempo <b>${fmtRush(r.cs)}</b>${tail}`;
};
// Beta Final: tras los epílogos de Lord Monocromo, antes de volver al Santuario, la pantalla de agradecimiento
function finaleThen(go) {
  if (!dungeon.betaFinale) { go(); return; }
  dungeon.betaFinale = false;
  save.betaFinaleSeen = true; writeSave();
  const F = dungeon.founder || {};
  showBetaFinale({ newSkin: !!F.fresh, synced: F.synced, onFeedback: () => openFeedback({ contexto: 'Otro' }), onContinue: go });
}
let crownUrl = '';
export function setCrownUrl(u) { crownUrl = u; }

// ---------- API ----------
// portal: Grieta del mapa, o un pseudo-portal del Santuario { lobby, mode, boss, x, y }.
// o: { at: centro del iris, onSwap: se ejecuta con la pantalla cubierta (cerrar el Santuario) }
// Sala de Práctica (tutorial.js): la sala la dirige el tutorial; al salir vuelve al Santuario
let practiceHook = null;
export function setPracticeHook(fn) { practiceHook = fn; }
export function leavePractice() { if (dungeon.active && dungeon.mode === 'practice' && !dungeon.busy) exitToWorld(false); }
export { spawnEnemy as spawnArenaEnemy, spawnCrystal as spawnArenaCrystal };

// Panel DEV › "Saltar a Puertas de Ruta": despeja la sala actual (aparecen las puertas o los portales)
export function devClearRoom() {
  if (!dungeon.active || dungeon.state !== 'fight') return false;
  queue.length = 0;
  for (const e of enemies) if (e.alive && e !== dungeon.boss) damageEnemy(e, 99999, 0, 1, {});
  return true;
}

export function enterDungeon(portal, o = {}) {
  if (dungeon.busy || dungeon.active) return;
  dungeon.portal = portal;
  dungeon.lobby = !!portal.lobby;
  dungeon.mode = portal.mode || (portal.boss ? 'boss' : 'rift');
  dungeon.startEss = player.essence;
  dungeon.xp0 = save.xp;
  transition(() => {
    o.onSwap?.();
    worldSnap = { walls: saveWalls(), props: saveProps(), enemies: saveEnemies(), nodes: saveNodes() };
    setupArena();
  }, o.at);
}

function retry() { transition(setupArena); }

// Devuelve el mapa del mundo tal como estaba (las monedas del piso se cuentan igual: no se pierde Esencia)
function restoreWorld() {
  setDifficulty(1);
  player.essence += coinsValue();
  setArea('world');
  setRoomFrame(null);
  setArenaSkin('pradera');
  stopFortress();
  clearLienzo();
  dungeon.queen = null; dungeon.foe = null;
  abortRush();
  setRoomPlan(null); clearLayout(); clearDoors(); clearTreasure(); hideStageMap(); clearBuddy();
  cancelBossCine();
  bossBar(false);
  clearHearts();
  loadWalls(worldSnap.walls); loadProps(worldSnap.props); loadEnemies(worldSnap.enemies); loadNodes(worldSnap.nodes);
  clearProjectiles(); clearCoins(); clearFx();
  queue.length = 0;
  endRunState();
  clearAltars();
  clearGates();
  resetCombo();
  dungeon.cine = false;
  setInkRate(0.4);        // en Aventura los charcos de tinta salen con menos frecuencia
  dungeon.active = false;
  dungeon.state = 'idle';
  dungeon.bossFight = false;
  dungeon.boss = null;
  dungeon.allMagnet = false;
}

// "Volver al Santuario" desde la pausa: sale de la arena sin premio de victoria (la Esencia se conserva).
// La llama main.js con la pantalla ya cubierta por el iris.
export function abortDungeon() {
  if (!dungeon.active) return;
  restoreWorld();
  const p = dungeon.portal;
  revivePlayer(p.x, p.y + 140);
  player.regen = true;
  snapCamera(player.x, player.y);
}

async function exitToWorld(purified, openShop = false) {
  if (dungeon.lobby) {   // modos del Santuario: de vuelta al Santuario
    await transition(() => {
      restoreWorld();
      const p = dungeon.portal;
      revivePlayer(p.x, p.y + 140);
      player.regen = true;
      snapCamera(player.x, player.y);
      hooks.toLobby?.(openShop, dungeon.stage ? { id: dungeon.stage.id, ...(dungeon.stageDone || {}) } : null);
    });
    return;
  }
  await transition(() => {
    restoreWorld();
    const p = dungeon.portal;
    const firstRift = purified && !p.boss && save.purified.length === 0;   // Alquimia: desbloquea Tormenta
    if (purified) { closePortal(p); if (p.zone) { purifyZone(p.zone); removeZoneEnemies(p.zone); addPurified(p.id); } }
    revivePlayer(p.x, p.y + 140);
    player.regen = true;
    player.aimX = 0; player.aimY = -1;
    snapCamera(player.x, player.y);
    if (purified && !p.boss && p.zone) emitEv('purify', p.id);
    if (purified && p.boss) {
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * TAU, d = rand(60, 260);
        splash(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, rand(12, 26), RAINBOW[i % RAINBOW.length]);
      }
      setTimeout(() => {
        for (const c of RAINBOW) burst(p.x, p.y, c, 6, 340, { size: 5.5, up: 140 });
      }, 450);
    } else if (purified) {
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * TAU, d = rand(60, p.zone.r * 0.9);
        splash(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, rand(12, 24), RAINBOW[i % RAINBOW.length]);
      }
      setTimeout(() => {
        for (const c of RAINBOW) burst(p.x, p.y, c, 6, 320, { size: 5.5, up: 120 });
        sparkles(p.x, p.y, 10, 300);
        showBanner('¡LA PRADERA REVIVE!', firstRift ? 'Tu primera Grieta sellada' : 'Una Grieta menos', 2.4);
      }, 450);
      discoverFragment('rift' + p.id, 900);
    }
  });
  if (openShop) openShopHook?.();
}

export function dungeonInfo(out) {
  out.inDungeon = dungeon.active;
  const abyss = dungeon.mode === 'abyss';
  out.wave = dungeon.wave + 1;
  out.waves = abyss ? '∞' : routeLen();
  out.room = dungeon.wave % routeLen();        // sala actual dentro de la ruta (0–6)
  out.cycle = roomCycle(dungeon.wave);
  out.roomType = roomType(dungeon.wave);
  out.remaining = aliveCount() + queue.length;
  out.bossFight = dungeon.active && (dungeon.bossFight || !!(dungeon.queen && dungeon.queen.alive) || !!(dungeon.foe && dungeon.foe.alive));
  const b = dungeon.boss || dungeon.queen || dungeon.foe;
  out.bossFrac = b ? Math.max(0, b.hp / b.max) : 0;
  out.bossP2 = !!(b && b.p2);
  out.bossPst = out.bossFight ? postureFrac(b) : null;   // Barra de Postura (Parte 3)
  out.bossStun = !!(b && b.pstun > 0);
  // Lienzo Cero: Coraza de Pigmento (barra segmentada + 3 nodos de color) en lugar de la Postura
  out.bossGuard = out.bossFight && b?.lz ? lienzoGuardKey(b) : null;
  if (b?.lz) out.bossStun = b.stunT > 0;
  out.bossMode = dungeon.active && (dungeon.bossFight || isRush());   // Asalto de Jefes: «DUELO», no «SALA 1/7»
  out.practice = dungeon.active && dungeon.mode === 'practice';
  return out;
}

export function updateDungeon(dt) {
  if (!dungeon.active || dungeon.busy) return;
  const st = dungeon.state;
  if (player.dead && st !== 'dying' && st !== 'defeat' && st !== 'victory' && st !== 'cleared') {
    dungeon.preDie = st;   // para Revivir (anuncio con recompensa / VIP)
    dungeon.state = 'dying';
    dungeon.timer = 1.1;
    return;
  }
  dungeon.timer -= dt;
  updateNightmareFx(dt, player);   // cargas VOLÁTILES (Pesadilla y Abismo 41+)
  if (hazOn()) updateHazards(dt, isFortress() && st === 'fight' && aliveCount() > 0);   // Grietas, Tinta Drenante, Sifones
  if (isRush() && st !== 'victory' && st !== 'cleared' && st !== 'dying' && st !== 'defeat') rushTick(dt);   // reloj continuo
  const picked = updateAltars(dt);    // Sala de Descanso: altares (y su desvanecido)
  const gate = updateGates(dt);       // Rutas: portal elegido
  if (dungeon.stage) { updateTreasure(dt); tickStageMap(dt); }
  switch (st) {
    case 'pre':
      if (dungeon.timer <= 0) {
        dungeon.crystalT = TUNING.crystalEvery;
        if (dungeon.mode === 'practice') dungeon.state = 'practice';   // tutorial.js dirige la sala
        else if (dungeon.bossFight) startBossIntro(BIOME.boss);
        else if (dungeon.startCard) {   // Bendición Pre-Run «Carta Inicial»: Rara o mejor antes de la primera oleada
          dungeon.startCard = false;
          const R = { minRarity: 'rare', strict: true };
          offerBlessing(withEvolution(rollCards(3, R)), R, () => { startIntro(); seedCrystals(); });
        }
        else { startIntro(); seedCrystals(); }
      }
      break;
    case 'bossIntro':
      if (updateBossCine(dt)) {
        dungeon.cine = false;
        input.enabled = true;
        releaseAll();
        if (dungeon.bossFight) { dungeon.state = 'boss'; cornerCrystals(); }
        else dungeon.state = 'fight';    // la oleada ya está en cola (startBossIntro)
      }
      break;
    case 'boss':
      dungeon.crystalT -= dt;
      if (dungeon.crystalT <= 0) { dungeon.crystalT = TUNING.crystalEvery; cornerCrystals(); }
      if (!dungeon.boss.alive) bossWin();
      break;
    case 'intro':
      if (dungeon.timer <= 0) {
        if (roomType(dungeon.wave) === 'treasure') {   // Tesoro: cofres de Esencia + Fuente (o Altar del Prisma Perdido)
          placeTreasure();
          placeAltars(area.w / 2, safeRowY(), isFortress() ? ['prism_heal', 'obsidian_card'] : ['fountain', 'recharge']);
          dungeon.state = 'rest';
        } else if (roomType(dungeon.wave) === 'rest') {
          // Un poco por debajo de Kromi: con la cámara centrada en él, pedestal y cartel quedan a media
          // pantalla, lejos de la ruta y los botones superiores
          const ay = Math.max(area.wall + 240, Math.min(area.h - area.wall - 40, player.y + 70));
          // Abismo: 3.er altar SALTAR (+Esencia), centrado bajo el par (dentro de la arena)
          const skip = dungeon.mode === 'abyss' ? skipEssence(dungeon.wave + 1) : 0;
          placeAltars(area.w / 2, ay, isFortress() ? ['prism_heal', 'obsidian_card'] : null, skip, Math.min(area.h - area.wall - 30, ay + 150));
          dungeon.state = 'rest';
        } else { queueWave(); dungeon.state = 'fight'; roomStart(); }
      }
      break;
    case 'practice':
      practiceHook?.(dt);
      break;
    case 'rest':
      if (picked) chooseRest(picked);
      break;
    case 'route':
      if (gate) chooseRoute(gate);
      break;
    case 'routeDone':
      if (dungeon.timer <= 0) nextRoom();
      break;
    case 'rushRest':   // Asalto de Jefes: 2 pedestales reales entre rondas
      if (dungeon.timer <= 0) {
        const ay = Math.max(area.wall + 240, Math.min(area.h - area.wall - 40, player.y + 70));
        placeAltars(area.w / 2, ay, ['rush_heal', 'rush_risk']);
        dungeon.state = 'rest';
      }
      break;
    case 'doors': {   // Bifurcación de la etapa: Kromi entra caminando a una puerta
      const dp = updateDoors(dt);
      if (dp) chooseDoor(dp);
      break;
    }
    case 'doorWarp':
      updateDoors(dt);
      if (dungeon.timer <= 0) warpRoom();
      break;
    case 'restDone':
      if (dungeon.timer <= 0) {
        const res = dungeon.restRes || {};
        dungeon.restRes = null;
        const go = dungeon.stage ? afterRoom : nextRoom;
        if (dungeon.mode === 'abyss') abyssRestPassed();   // el altar cuenta como oleada (récord, hito de 15, Arena en la 3)
        if (res.offer?.length) offerBlessing(res.offer, res.roll, res.brutes ? () => wakeBrutes(res.brutes) : go);
        else if (res.brutes) wakeBrutes(res.brutes);
        else if (dungeon.mode === 'abyss' && !player.dead && takeLevelUp()) offerBlessing(withEvolution(rollCards(3, abyssRoll())), abyssRoll(), go);   // pausa segura tras el altar
        else go();
      }
      break;
    case 'fight': {
      dungeon.fightT += dt;
      // Aparición con charco de tinta como aviso. Abismo (anti-lag): como mucho LIMITS.abyssActive enemigos
      // a la vez; el resto espera en la cola y entra conforme caen los actuales. Swap-and-pop (sin splice).
      let room = dungeon.mode === 'abyss' ? LIMITS.abyssActive - aliveCount() : Infinity;
      for (let i = queue.length - 1; i >= 0; i--) {
        const q = queue[i];
        if (q.delay > 0) { q.delay -= dt; continue; }
        if (room <= 0 && !q.king) { q.wait = true; continue; }   // espera turno (sin charco a la vista)
        if (q.wait) { q.wait = false; const p = spawnPoint(); q.x = p.x; q.y = p.y; }   // entra lejos de Kromi
        room--;   // reserva su lugar mientras crece el charco
        q.puddle -= dt;
        if (q.puddle <= 0) {
          spawnQueued(q);
          queue[i] = queue[queue.length - 1]; queue.pop();
        }
      }
      // Cristales de los 3 colores cada 5 s en puntos seguros (obliga a moverse)
      dungeon.crystalT -= dt;
      if (dungeon.crystalT <= 0) { dungeon.crystalT = TUNING.crystalEvery; seedCrystals(); }
      if (dungeon.queen && !dungeon.queen.alive && !dungeon.queenDown) queenWin();
      if (dungeon.foe && !dungeon.foe.alive && !dungeon.foeDown) foeDown();
      if (dungeon.mode === 'abyss') {
        if (abyss.anomaly === 'pigment') addRainbowCharge(dt * 0.12);   // Lluvia de Pigmento
        if (abyss.sub > 0 && !queue.length && aliveCount() <= 2) {   // refuerzos (21+, 41+, 61+)
          abyss.sub--; queueTroops(0.6);
          showToast('@skull REFUERZOS', abyss.sub ? `Quedan ${abyss.sub} oleadas más` : 'Última oleada de refuerzos', 1.6);
        }
      }
      if (nm.on && !nm.curse && dungeon.fightT > NM.curseT && aliveCount() > 0) {   // Pesadilla · Maldición del Tiempo
        nm.curse = true; curseAll(enemies);
        showBanner('@timer MALDICIÓN DEL TIEMPO', '¡Los enemigos entran en frenesí!', 1.8);
        edgeFlash('#C0233F');
      } else if (nm.on && !nm.warned && dungeon.fightT > NM.curseWarn && aliveCount() > 0) { nm.warned = true; showToast('@timer EL TIEMPO SE AGOTA', 'Termina la sala antes de la Maldición', 1.8); }
      if (!queue.length && aliveCount() === 0) {
        if (isGarden() && !dungeon.eventFight && !dungeon.stage) gardenColor();   // en el Mapa los colores llegan al completar 2-1 y 2-2
        // Primera Sala 4 (Élite) superada en cualquier modo: desbloquea ¡TORMENTA!
        if (!dungeon.eventFight && roomType(dungeon.wave) === 'elite' && !save.eliteClear) {
          save.eliteClear = true; writeSave();
          checkUnlocks();
        }
        if (!dungeon.eventFight && dungeon.mode !== 'abyss') emitEv('room', dungeon.mode);   // XP de Temporada y Rango
        if (dungeon.eventFight) {   // Brutos del Cofre Maldito vencidos: a la siguiente sala
          dungeon.eventFight = false;
          dungeon.state = 'between';
          dungeon.timer = 1.6;
          dungeon.blessDue = false;
          showBanner('¡MALDICIÓN ROTA!', 'Sigue adelante', 1.5);
          sparkles(player.x, player.y, 6, 220);
        } else if (isRush()) rushRoundCleared();
        else if (dungeon.mode === 'abyss') abyssCleared();
        else if (isLastRoom(dungeon.wave)) victory();
        else {
          dungeon.state = 'between';
          dungeon.timer = 1.8;
          dungeon.blessDue = true;
          roomBonuses();
          showBanner('¡SALA DESPEJADA!', !dungeon.stage || CARD_ROOMS.includes(roomType(dungeon.wave)) ? 'Elige una mejora' : 'Sigue adelante', 1.6);
          sparkles(player.x, player.y, 6, 220);
        }
      }
      break;
    }
    case 'between':
      if (dungeon.timer <= 0 && dungeon.mode === 'abyss') { if (!player.dead) abyssBetween(); break; }
      if (dungeon.timer <= 0) {
        // Campaña: cartas solo en Alquimia, Élite y Mini-Jefe (las salas de combate normales no dan carta)
        if (dungeon.stage && dungeon.blessDue && !player.dead) { dungeon.blessDue = false; if (doorReward()) break; dungeon.blessDue = CARD_ROOMS.includes(roomType(dungeon.wave)); }
        const cards = dungeon.blessDue && !player.dead ? withEvolution(rollCards(3, abyssRoll())) : [];
        dungeon.blessDue = false;
        if (cards.length) offerBlessing(cards, abyssRoll(), afterRoom);
        else afterRoom();
      }
      break;
    case 'bless':   // esperando a que el jugador elija carta (main.js congela la simulación)
      break;
    case 'victory':
      dungeon.fxT -= dt;
      if (dungeon.fxT <= 0 && dungeon.timer > 2) { // fuegos arcoíris
        dungeon.fxT = 0.22;
        const x = player.x + rand(-170, 170), y = player.y + rand(-260, 40);
        burst(x, y, pick(RAINBOW), 12, 260, { size: 5, life: 0.7 });
        sparkles(x, y, 3, 200);
      }
      dungeon.allMagnet = dungeon.timer < 3.6;
      if (dungeon.timer <= 0 || (dungeon.allMagnet && coins.count === 0 && dungeon.timer < 2.2)) cleared();
      break;
    case 'dying':
      if (dungeon.timer <= 0) {
        dungeon.state = 'defeat';
        input.enabled = false;
        const L = dungeon.lobby, m = dungeon.mode;
        const rr = m === 'bossrush' ? stopRush(false) : null;   // Asalto: sin revivir, el reloj se detiene
        if (m === 'abyss' && dungeon.cleared > 0) submitAbyssScore(dungeon.cleared, abyssScore());   // Ranking semanal
        const lostEchoes = m === 'abyss' ? bankEchoes(0.5) : 0;   // Abismo: al caer se conserva el 50 % de los Ecos
        if (m === 'abyss') { clearSuspend(); if (lostEchoes) showToast('@spiral ECOS DEL ABISMO', `+${lostEchoes} Ecos (50 % al caer · extrae para el 100 %)`, 3); }
        showDefeat(player.essence, () => { input.enabled = true; retry(); }, () => { input.enabled = true; exitToWorld(false); },
          dungeon.stage ? `REINTENTAR ETAPA ${dungeon.stage.id}` : m === 'bossrush' ? 'REINTENTAR ASALTO DE JEFES' : m === 'boss' ? 'REINTENTAR JEFE' : m === 'abyss' ? 'REINTENTAR ABISMO' : m === 'assault' ? 'REINTENTAR ASALTO' : m === 'garden' ? 'REINTENTAR JARDÍN' : m === 'fortress' ? 'REINTENTAR FORTALEZA' : 'REINTENTAR CALABOZO',
          {
            map: L ? 'VOLVER AL SANTUARIO' : 'VOLVER AL MAPA',
            noRetry: nm.on,   // Pesadilla: sin reintento gratis
            revive: reviveOffer(m),   // v1.0 FASE 3: Revivir 1 vez por incursión (no en Abismo, Asalto de Jefes ni Pesadilla)
            sub: m === 'abyss' ? 'El Abismo se tragó a Kromi…' : m === 'rift' ? '' : m === 'garden' ? 'Kromi se quebró entre los cristales…' : m === 'fortress' ? 'La obsidiana se tragó el color de Kromi…' : m === 'bossrush' ? 'Los jefes borraron a Kromi del cuadro…' : 'Kromi se derramó en la Arena…',
            extra: m === 'abyss' ? `Oleadas superadas <b>${dungeon.cleared}</b> · Récord <b>${save.abyssBest}</b>${lostEchoes ? ` · <b>+${lostEchoes}</b> Ecos` : ''}` : rr ? `Ronda <b>${rush.round + 1}/${ROUNDS.length}</b> · Tiempo <b>${fmtRush(rr.cs)}</b> · Récord <b>${save.rush.best ? fmtRush(save.rush.best) : '--:--'}</b>` : '',
            // Abismo: la Run Card muestra la oleada alcanzada (y si fue récord)
            share: m === 'abyss' && dungeon.cleared > 0 ? runSnap(dungeon.cleared >= save.abyssBest ? '¡NUEVO RÉCORD!' : `Récord: oleada ${save.abyssBest}`, dungeon.cleared, 'OLEADAS SUPERADAS') : null,
          });
      }
      break;
  }
}

// Capa de suelo: charcos de tinta que anuncian la aparición de un enemigo.
export function drawDungeonGround(ctx, time) {
  if (!dungeon.active) return;
  drawLayoutGround(ctx, time);
  if (dungeon.emblemT > 0) drawEmblemPulse(ctx);
  if (dungeon.bossFight) drawBossGround(ctx, dungeon.boss, time);
  if (dungeon.queen) drawQueenGround(ctx, dungeon.queen, time);
  if (hazOn()) { drawHazardsGround(ctx, time); drawW3Ground(ctx, time); }
  const f = dungeon.foe;   // duelos con jefe «foe» (Fortaleza, Asalto de Jefes y Lienzo Cero del Abismo)
  if (f?.type === 'lord_monocromo') drawLordGround(ctx, f, time);
  else if (f?.type === 'tintero') drawBossGround(ctx, f, time);
  else if (f?.type === 'reina') drawQueenGround(ctx, f, time);
  else if (f?.type === 'lienzo_cero') drawLienzoGround(ctx, f, time);
  if (f?.type === 'espectro_espejismo') drawEspectroGround(ctx, time);
  drawNightmareGround(ctx, time);
  for (const q of queue) {
    if (q.delay > 0 || q.wait) continue;
    const k = 1 - q.puddle / (q.king ? PUDDLE * 1.8 : PUDDLE), r = (12 + 30 * k) * (q.king ? 1.8 : 1), wob = 1 + 0.08 * Math.sin(time * 18 + q.x);
    ctx.beginPath();
    ctx.ellipse(q.x, q.y + 14, r * wob, r * 0.42 / wob, 0, 0, TAU);
    ctx.fillStyle = COLORS.inkDark; ctx.fill();
    ctx.lineWidth = OUTLINE_W * 0.8; ctx.strokeStyle = OUT; ctx.stroke();
    ctx.fillStyle = '#9B5DE5';
    ctx.beginPath(); ctx.ellipse(q.x - r * 0.3, q.y + 10, r * 0.25, r * 0.08, 0, 0, TAU); ctx.fill();
  }
}

// Sobre las entidades: el Rayo Prisma de la Reina
export function drawDungeonFx(ctx, time) {
  if (dungeon.active && dungeon.queen) drawQueenFx(ctx, dungeon.queen, time);
  const f = dungeon.active ? dungeon.foe : null;
  if (f?.type === 'reina') drawQueenFx(ctx, f, time);
  if (f?.type === 'lienzo_cero') drawLienzoFx(ctx, f, time);
  if (dungeon.active) for (const e of enemies) if (e.affix && e.alive) drawAffix(ctx, e, enemyTop(e), time);   // afijos cromáticos
  if (dungeon.active && hazOn()) {
    drawW3Fx(ctx, time);
    if (f?.type === 'lord_monocromo') drawLordFx(ctx, f, time);
    drawDarkness(ctx, camera, vis.w, vis.h);   // Fase 3 de Lord Monocromo
  }
}
