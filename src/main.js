import './style.css';
import './lobby.css';
import { COLORS, DEBUG, RAINBOW } from './config.js';
import { initCanvas, onResize, resetTransform, view } from './canvas.js';
import { input, initInput, updateInput, consumePress, releaseAll } from './input.js';
import { applyMoveMode } from './settings.js';
import { camera, vis, snapCamera, updateCamera, applyCamera, addShake, setCameraThreat, cameraPunch } from './camera.js';
import { drawWorld, setWorldResolution, plaza, purifyZone, setPaintHook } from './world.js';
import { updateParticles, drawParticles, drawNumbers, burst, sparkles, clock, haptic } from './fx.js';
import { playerTrail } from './player.js';
import { drawTrail, trailReact } from './trails.js';
import { player, resetPlayer, updatePlayer, absorb, revivePlayer, hurtPlayer, setHurtHook, setSwallowHook } from './player.js';
import { drawKromi, drawKromiShadow, kromiBaseY } from './render/kromi.js';
import { setMusic, setBossPhase2, musicState } from './music.js';
import { nodes, initPigments, updatePigments, drawCrystal, drawCrystalShadow } from './pigments.js';
import { setPillarFocus } from './arenaLayouts.js';
import { enemies, removeZoneEnemies, initWorldEnemies, updateEnemies, drawEnemy, drawEnemyShadow, drawEnemyBars, setKillHandler, spawnEnemy, clearEnemies, damageEnemy, aliveCount } from './enemies.js';
import { updateProjectiles, drawProjectiles, drawBeam, beam, updateInk, drawInk } from './projectiles.js';
import { props, initProps, propVisible, drawProp, drawPropShadow } from './props.js';
import { walls, wallVisible, drawWall, drawWallShadow, initWorldWalls } from './walls.js';
import { portals, initPortals, updatePortals, drawPortal, nearPortal, closePortal, bossPortal, riftPortals, activateBossPortal } from './portals.js';
import { coins, dropCoins, updateCoins, drawCoin, drawCoinShadow } from './loot.js';
import { treasureKill } from './dungeon.js';
import { checkAchievements, setAchievementNotify } from './achievements.js';
import { achToast } from './ui/achievementsUI.js';
import { showAbyssPrep, stationShown } from './ui/abyssUI.js';
import { dungeon, enterDungeon, updateDungeon, dungeonInfo, drawDungeonGround, drawDungeonFx, setDungeonShop, setDungeonHooks, abortDungeon, setCrownUrl, stagePauseHtml } from './dungeon.js';
import { loadAssets, spriteUrl } from './assets.js';
import { loadDev } from './devHooks.js';
import { fort } from './hazards.js';
import { initHud, updateHud, showHud, hideHud, showBanner, showPause, pauseShown, setHudHooks, setAutoBtn, denyShop, showToast, comboBroken, iris, showVictory, showDefeat, showWorldClear, showAchievement, setQuietProbe, flushQuiet } from './hud.js';
import { showTitle, titleLoading } from './title.js';
import { runSplash } from './splash.js';
import { save, loadSave, writeSave, tickSave, markDirty } from './storage.js';
import { applyUpgrades } from './upgrades.js';
import { initShop, openShop, shopOpen } from './shop.js';
import { totems, initTotems, updateTotems, totemVisible, drawTotem, drawTotemShadow, FRAGMENT_TOTAL } from './lore.js';
import { initAudio, setSfxOn, setMusicOn, setAudioPaused, beamSound, sfxCoin, sfxTap, sfxFanfare, sfxFragment, sfxDeny } from './audio.js';
import { puzzles, chests, initPuzzles, updatePuzzles, puzzleVisible, chestVisible, drawPuzzle, drawPuzzleShadow, drawChest, drawChestShadow } from './puzzles.js';
import { updateOffscreen, drawOffscreen } from './offscreen.js';
import { updateCompass, drawCompass } from './compass.js';
import { initGuide, updateGuide } from './guide.js';
import { playStory } from './story.js';
import { initLobby, openLobby, closeLobby, updateLobby, drawLobby, refreshLobby, lobbyOpen, openMap } from './lobby.js';
import { addXp, XP, touchStreak, setLevelUpHook } from './progress.js';
import { ensureToday, track, setMissionHook } from './missions.js';
import { checkCostumeGoals, countReaction, setCostumeUnlockHook, cosPerk } from './customization.js';
import { addSeasonXp, setSeasonLevelHook, ensureSeason } from './seasonpass.js';
import { addRank, setRankUpHook } from './ranks.js';
import { portraitFile } from './data/costumes.js';
import { initOrientation } from './orient.js';
import { initFastTap } from './tap.js';
import { drawAimGuide } from './render/aim.js';
import { drawStatusBar } from './render/statusbar.js';
import { hearts, updateBarrels, drawBarrel, drawHeart, drawHeartShadow } from './barrels.js';
import { roomType, ROUTE } from './rooms.js';
import { MASTERY_LV } from './mastery.js';
import { altars, drawAltar, drawAltarShadow } from './events.js';
import { addCombo, breakCombo, updateCombo, comboMul, setComboHook, drawComboAura } from './combo.js';
import { initShield, updateShield, drawShield, shield, shieldUnlocked } from './shield.js';
import { updateBuddy, drawBuddy, drawBuddyGround } from './companions.js';
import { updatePosture, drawPosture, parryReturn } from './posture.js';
import { recordReaction, masteryLevelTxt } from './alchemyMastery.js';
import { ALCH_INFO } from './alchemy.js';
import { recordKill } from './bestiary.js';
import { tickFoeIntro } from './foeIntro.js';
import { beastName } from './codex.js';
import { mirrorDeflect } from './queen.js';
import { setShotDeflect } from './projectiles.js';
import { initReactions, setReactionHooks, updateReactions, drawReactionGround, drawReactionOverlay, drawReactionTexts, shoutText } from './reactions.js';
import { updateInkPools, drawInkPools, setInkCleanHook, setInkRate, dropInk } from './inkpools.js';
import { tickPaint, freshPaintAt } from './world.js';
import { rainbowOnClean, rainbowOnKill, addRainbowCharge, addCrystalShield } from './player.js';
import { run, grantCard, perk, mods } from './blessings.js';
import { abyssK } from './difficulty.js';
import { pas } from './passives.js';
import { applyPalette, setPaletteHook } from './palette.js';
import { checkUnlocks, maybeTutorial, unlockShown, showCard } from './unlocks.js';
import { grantFounderV1 } from './founders.js';
import { unlockGuide } from './unlockGuide.js';
import { tutorialCleanup, maybeLobbyTour, cancelLobbyTour } from './tutorial.js';
import { gates, drawGate, drawGateShadow } from './routes.js';
import { doors, drawDoor, drawDoorShadow, treasureChests, drawTChest, drawTChestShadow } from './roomChoice.js';
import { rebuildOrbs } from './hud.js';
import { blessShown, runXpBar, runXpPop } from './hud.js';
import { runXp, addRunXp, killXp, runXpFrac } from './abyssXp.js';
import { betaGate } from './ui/betaGateUI.js';
import { openFeedback, feedbackOpen } from './ui/feedbackUI.js';
import { isTyping } from './input.js';
import { queueProgressSync, setPurchasesPulledHook } from './firebase/progressSync.js';
import { startTelemetry } from './telemetry.js';
import { checkGiftInbox } from './giftInbox.js';
import { IS_NATIVE_APP } from './siteConfig.js';

const canvasEl = document.getElementById('game');
const ctx = initCanvas(canvasEl);
initInput(canvasEl);
initHud();
loadSave();
setPaletteHook(rebuildOrbs);
applyPalette();   // PALETA (3/3): cristales, orbes y escudos usan los 3 colores equipados
applyMoveMode();
initAudio({ sfx: save.sfx, music: save.music });
initFastTap();
initShop(player);
startTelemetry(queueProgressSync);   // tiempo de juego activo → player_progress/{uid}.playTimeSec
const syncRes = () => setWorldResolution(view.scale * view.dpr);
syncRes();
onResize(syncRes);

let state = 'title';     // title | story | lobby | play
let time = 0, playTime = 0, fps = 60, lastDt = 0;
let near = null;
const hudInfo = { inDungeon: false, wave: 1, waves: 3, remaining: 0, nearPortal: false, shopOk: false };
let paused = false;      // menú de pausa o tienda abiertos: la simulación se congela
let rotated = false;     // celular en vertical: overlay "gira tu celular" y todo congelado
let beamWas = false;
let bossCallT = -1;      // cuenta atrás para que aparezca el Portal Dorado
const SPAWN_DY = 110;    // Kromi aparece al sur de la plaza (lejos del Portal Dorado)

// Esencia por enemigo: en la Grieta, según su tamaño; en el mundo, la mitad.
// Cada derrota también da XP de Pintor, cuenta para el Bestiario y para las misiones diarias.
// Combo x5 o más: +50 % de Esencia y XP (el sobrante fraccionario se acumula para la siguiente baja).
let essCarry = 0, xpCarry = 0;
// Combate activo: sala con enemigos vivos (silencia logros, misiones y Maestrías hasta despejarla)
const inCombat = () => state === 'play' && dungeon.active && aliveCount() > 0 && !player.dead;
let wasFighting = false;
setQuietProbe(inCombat);
// Pilares translúcidos cuando Kromi o un Jefe/Mini-Jefe pasa por detrás (nunca quedan ocultos)
// Cámara: amenaza más cercana para el look-ahead / micro-zoom (Mini-Jefes y Jefes cuentan como «boss»)
setCameraThreat((x, y, near) => {
  let best = null, bd = near * near;
  for (const e of enemies) {
    if (!e.alive) continue;
    const big = !!(e.king || e.pstMax || e.T?.boss), d = (e.x - x) ** 2 + (e.y - y) ** 2;
    if (big && d < (near * 1.6) ** 2) return { x: e.x, y: e.y, boss: true };
    if (d < bd) { bd = d; best = e; }
  }
  return best && { x: best.x, y: best.y, boss: false };
});
setPillarFocus((visit) => {
  if (!player.dead) visit(player.x, player.y, player.r || 30, player.sortY ?? player.y);
  for (const e of enemies) if (e.alive && (e.king || e.pstMax || e.T.boss)) visit(e.x, e.y, e.r, e.sortY);
});
setKillHandler((e) => {
  if (state === 'play') addCombo(1);
  rainbowOnKill(e);
  trailReact(playerTrail, save.cos.trail, 'kill', e.x, e.y);   // Galaxia Cósmica: constelación
  const mk = dungeon.active ? dungeon.mastery?.reward || 1 : 1;   // Maestría ★★/★★★: +25 % / +50 % Esencia y XP
  const mul = comboMul() * mk;
  const n = dungeon.active ? e.T.coins : Math.ceil(e.T.coins / 2);
  essCarry += n * (mul - 1);
  const extra = Math.floor(essCarry); essCarry -= extra;
  dropCoins(e.x, e.y, n + extra);
  if (e.treasure) treasureKill(e);   // Abismo · Oleada Dorada: Esencia + Ecos
  save.kills[e.type] = (save.kills[e.type] || 0) + 1;
  if (dungeon.mode !== 'practice') recordKill(e.type, beastName(e.type));   // Bestiario: bajas + Hitos de Logro
  markDirty();
  xpCarry += (XP[e.type] || 0) * mul;
  const xp = Math.floor(xpCarry); xpCarry -= xp;
  addXp(xp);
  if (dungeon.active && dungeon.mode === 'abyss' && addRunXp(killXp(e))) { runXpPop(); showToast('@up ¡NIVEL ' + runXp.lv + '!', 'Elige una carta al terminar la oleada', 1.8); }
  track('kill');
  if (e.type === 'bruto') track('brute');
});
// Oro Solar (+25 %) y Ruta Tinta (×1,5) multiplican la Esencia; el sobrante fraccionario se acumula
let collectCarry = 0;
const collect = (n) => {
  collectCarry += n * (pas.essMul() * cosPerk.essAll() * (dungeon.active ? mods.ess : 1) - 1);   // + Campeón Arkaden
  const extra = Math.floor(collectCarry); collectCarry -= extra;
  player.essence += n + extra; sfxCoin(); track('essence', n + extra);
};
const absorbTracked = (type, x, y) => { absorb(type, x, y); track('crystal'); };
setPaintHook(() => { if (state === 'play') track('paint'); });
setMissionHook((text) => { sfxFragment(); showToast('✓ MISIÓN COMPLETADA', text + ' · ¡Reclámala en el Santuario!', 2.8); });
setPurchasesPulledHook(() => { showToast('COMPRAS SINCRONIZADAS', 'Tu VIP y tus compras de otro equipo ya están aquí', 3); if (lobbyOpen()) refreshLobby(); });
setLevelUpHook((lv) => { sfxFanfare(true); showToast(`★ ¡NIVEL DE PINTOR ${lv}!`, 'Tu pincel brilla más que nunca', 2.6); if (lobbyOpen()) refreshLobby(); });
setCrownUrl(spriteUrl(portraitFile('king')));
// Logros de disfraz: aviso festivo arriba + fanfarria (el punto rojo del Vestidor lo pinta el lobby)
setCostumeUnlockHook((C) => {
  sfxFanfare(true); setTimeout(() => sfxFanfare(true), 450); haptic([20, 40, 20, 40, 80]);
  showAchievement(C.name, spriteUrl(portraitFile(C.id)));
  if (state === 'play' && !player.dead) {
    for (let i = 0; i < 3; i++) setTimeout(() => { burst(player.x, player.y - 60, RAINBOW[i * 2 % RAINBOW.length], 12, 300, { size: 6, life: 0.9, up: 120 }); sparkles(player.x, player.y - 60, 8, 300); }, i * 240);
  }
  if (lobbyOpen()) refreshLobby();
});
checkCostumeGoals();   // por si el guardado ya cumplía un Logro sin anunciar
// Temporada 0: nivel de pase nuevo y subida de Rango (punto rojo de TEMPORADA lo pinta el lobby)
ensureSeason();
setSeasonLevelHook((lv) => { sfxFanfare(true); showToast(`★ TEMPORADA · NIVEL ${lv}`, '¡Recompensa lista para reclamar en TEMPORADA!', 2.6); if (lobbyOpen()) refreshLobby(); });
setRankUpHook((R) => { sfxFanfare(true); haptic([20, 40, 20, 40, 80]); showToast(`@medal ¡RANGO ${R.roman}: ${R.name.toUpperCase()}!`, `${R.pts} Puntos de Rango · tu nueva medalla brilla en el Santuario`, 3); if (lobbyOpen()) refreshLobby(); });
// v2.2: Reacciones Cromáticas, escudos y Guerra de Pintura
initReactions();
initShield();                  // Parte 3: la cúpula del Escudo Prismático bloquea golpes
setShotDeflect(mirrorDeflect); // Parte 3: los Espejos de la Reina rebotan los disparos básicos
setInkCleanHook(rainbowOnClean);
setInkRate(0.4);
setReactionHooks({
  reaction: (kind) => {
    cameraPunch();   // micro-zoom sutil en el instante de la Reacción
    if (dungeon.mode !== 'practice') {
      unlockGuide.later('reaction_' + kind);   // Guía: al terminar la pelea
      // Maestría de Alquimia por metas: aviso celebratorio al subir a Nv. 2 / Nv. 3 (y su guía al calmarse)
      const up = recordReaction(kind);
      if (up) {
        // Silencio en combate: solo un destello; el aviso sale en el resumen al despejar la sala
        showToast(up === 3 ? `★ MAESTRÍA · ${ALCH_INFO[kind].name.toUpperCase()}` : `ALQUIMIA NV. 2 · ${ALCH_INFO[kind].name.toUpperCase()}`, `${ALCH_INFO[kind].name}: ${masteryLevelTxt(up)}`, 3);
        for (const c of RAINBOW) burst(player.x, player.y - player.r, c, 3, 300, { size: 5 });
        unlockGuide.later(`mastery_${kind}_${up}`);
      }
    }
    track('react');
    countReaction();
    addCombo(1);
    addCrystalShield();                  // Corazón Inmortal (solo si la Evolución está activa)
    if (run.vampire && !player.dead) {   // Vampiro de Reacciones
      const h = perk.vampHeal() * abyssK.heal;   // Abismo profundo: el robo de vida rinde 75 % (ol. 31+) / 60 % (ol. 51+)
      player.hp = Math.min(player.maxHp, player.hp + h);
      burst(player.x, player.y - player.r, '#FF4D6D', 5, 140, { size: 4, up: 60 });
    }
  },
  shield: () => track('shield'),
  locked: (kind, info) => showToast('@lock ' + info.name.toUpperCase(), info.hint + ' · mira MEJORAS › ALQUIMIA', 3.2, true),
});
// Combo / Flujo: se corta al recibir daño; Parry con Dash también suma
setHurtHook(() => { breakCombo('hurt'); if (dungeon.active) dungeon.hurtRun = true; });   // Logro «Intocable»
setAchievementNotify(achToast);
setSwallowHook((x, y, kind) => {
  addCombo(1);
  cameraPunch();   // micro-zoom sutil en el Parry
  if (dungeon.mode !== 'practice') save.parries++;   // Maestría de Parry (se guarda con el resto al terminar la etapa)
  if (dungeon.active && hudInfo.bossFight) parryReturn(x, y, kind);   // Parry devuelto: el orbe vuelve al jefe (Postura)
});
setComboHook((ev, a, b) => {
  if (ev === 'break') { comboBroken(a, b); if (b === 'hurt' && a >= 5) sfxDeny(); return; }
  // ev === 'tier': a = nivel (1 x2 · 2 x5 · 3 x10)
  if (a === 1) return;
  const big = a === 3;
  shoutText(player.x, player.y - player.r * 2.6, big ? '¡PRISMÁTICO x10!' : '¡FLUJO x5!', '#FFFFFF', big ? '#9B5DE5' : '#29C5F6');
  sfxFanfare(big);
  haptic(big ? [20, 30, 20, 30, 60] : [15, 25, 30]);
  for (const c of RAINBOW) burst(player.x, player.y - player.r, c, big ? 5 : 2, big ? 340 : 240, { size: 5 });
  if (big) sparkles(player.x, player.y - player.r, 10, 300);
});
setDungeonHooks({
  toLobby: (openShop, stage) => {
    goLobby(openShop ? 'upgrades' : 'home');
    // Etapa del Mapa de Cromalia: de vuelta al mapa; si se abrió un nodo nuevo, Kromi camina hasta él
    if (stage && !openShop) openMap({ select: stage.id, walkTo: stage.next || null });
  },
  event: (name, d) => {
    checkAchievements();   // Logros (etapas, jefes, Abismo…): se revisan en cada evento de progreso
    if (name === 'abyssSuspend' || name === 'abyssExtract') queueProgressSync(true);   // Guardar y Salir / Extraer: copia a Firestore
    if (name === 'win') {
      track('arena');
      if (d !== 'abyss') { save.raids++; addSeasonXp('raidWin'); writeSave(); }   // Santuario Vivo: Maestro Pincel
      const mk = dungeon.mastery?.reward || 1;
      if (d === 'assault') addXp(Math.round(XP.assault * mk));
      if (d === 'garden') addXp(Math.round(XP.garden * mk));
      if (d === 'fortress') addXp(Math.round(XP.garden * 1.3 * mk));
      if (d === 'boss') { syncBossPortal(); addSeasonXp('boss'); addRank('boss'); }
    } else if (name === 'purify') addXp(XP.rift);
    else if (name === 'abyssWave') { addXp(XP.abyssWave); addSeasonXp('abyssWave'); addRank('wave'); }
    else if (name === 'room') { addSeasonXp('room'); addRank('room'); }
    else if (name === 'abyssMilestone') {   // Hito del Abismo: Gemas Beta + Puntos de Rango (la Esencia cae en monedas)
      save.gems += d.gems; addRank('wave', d.rankWaves); writeSave();
      showToast(`@trophy HITO · OLEADA ${d.wave}`, `+${d.ess} Esencia · +${d.gems} Gemas Beta · +${d.rankWaves * 6} Puntos de Rango`, 3.2);
    }
    else if (name === 'queen' || name === 'lord') { addSeasonXp('boss'); addRank('boss'); }
    else if (name === 'pshield') unlockGuide.later('prismatic_shield_unlock');   // nodo 1-2 completado
  },
});

// ---------- Música de fondo: pista según la pantalla (crossfade en music.js) ----------
function syncMusic() {
  const fight = state === 'play' && dungeon.active && dungeon.mode !== 'practice';
  const bossRoom = fight && !dungeon.bossFight && (roomType(dungeon.wave) === 'boss' || dungeon.mode === 'bossrush' || !!dungeon.foe?.lz) && dungeon.state !== 'victory';
  if (fight && dungeon.bossFight && dungeon.state === 'pre') return;   // el tema de Jefe arranca con su entrada
  const forge = dungeon.mode === 'fortress' || dungeon.mode === 'bossrush';   // Mundo 3 y Asalto de Jefes: forja synth-arcade
  setMusic(fight ? (dungeon.bossFight || bossRoom ? (forge ? 'forgeBoss' : 'boss') : forge ? 'forge' : 'combat') : 'calm');
  if (fight && (dungeon.bossFight || dungeon.queen || dungeon.foe)) setBossPhase2(!!(dungeon.boss || dungeon.queen || dungeon.foe)?.p2);
}

// ---------- Pausa y tienda ----------
function freeze(on) {
  paused = on;
  input.enabled = !on;
  releaseAll();
}
// La tienda abre en exploración sin combate cerca (o directo desde la victoria del calabozo).
function canShop() {
  if (state !== 'play' || paused || dungeon.active || dungeon.busy || player.dead || beam.active) return false;
  if (player.sinceHurt < 2.5) return false;
  for (const e of enemies) if (e.alive && e.aggro) return false;
  return true;
}
function openShopNow() {
  if (paused) return;
  freeze(true);
  openShop(() => freeze(false));
}
function openPause() {
  if (state !== 'play' || paused || homeBusy || dungeon.busy || dungeon.state === 'defeat' || dungeon.state === 'cleared' || blessShown()) return;
  freeze(true);
  setAudioPaused(true);
  const m = dungeon.active ? dungeon.mode : 'adventure';
  const stats = stagePauseHtml() || (m === 'abyss' ? `Abismo Infinito · Oleada <b>${dungeon.wave + 1}</b> · Récord <b>${save.abyssBest}</b>`
    : m === 'assault' || m === 'garden' || m === 'fortress' ? `${m === 'fortress' ? 'Fortaleza de Obsidiana' : m === 'garden' ? 'Jardín de Cristal' : 'Asalto Rápido'} · Sala <b>${Math.min(ROUTE.length, dungeon.wave + 1)}/${ROUTE.length}</b>${dungeon.mastery?.lvl > 1 ? ` · Maestría <b>${MASTERY_LV[dungeon.mastery.lvl].stars}</b>` : ''}`
    : m === 'boss' ? 'Jefe: <b>El Tintero Mayor</b>' : '');
  showPause({
    music: save.music, sfx: save.sfx, fragments: save.fragments.length, total: FRAGMENT_TOTAL,
    purified: save.purified.length, rifts: riftPortals().length, stats,
    onResume: () => { setAudioPaused(false); freeze(false); },
    onMusic: () => { save.music = !save.music; setMusicOn(save.music); writeSave(); return save.music; },
    onSfx: () => { save.sfx = !save.sfx; setSfxOn(save.sfx); writeSave(); return save.sfx; },
    onHome: goHome,
    onFeedback: () => openFeedback({ contexto: playContext() }),
  });
}

// Contexto de la partida para el feedback desde la Pausa
function playContext() {
  if (!dungeon.active) return 'Pradera Prisma';
  if (dungeon.mode === 'garden') return 'Jardín de Cristal';
  if (dungeon.mode === 'boss' || dungeon.bossFight) return 'Jefe: El Tintero Mayor';
  return 'Pradera Prisma';
}

// ---------- Santuario (Lobby) ----------
const center = () => ({ x: view.cssW / 2, y: view.cssH / 2 });
let homeBusy = false, guideReady = false;

// Abre el Santuario (el mundo queda en pausa: solo se dibuja la escena del lobby)
function goLobby(tab = 'home') {
  state = 'lobby';
  hideHud();
  releaseAll();
  input.enabled = false;
  paused = false;
  if (beam.active) { beam.active = false; }
  if (beamWas) { beamWas = false; beamSound(false); }
  setAudioPaused(false);
  if (!dungeon.active && player.dead) { revivePlayer(plaza.x, plaza.y + SPAWN_DY); snapCamera(player.x, player.y); }
  touchStreak();
  ensureToday();
  writeSave();
  tutorialCleanup();
  openLobby(tab);
  unlockGuide.checkLobby();   // (abajo: recorrido de la primera visita, tras la Sala de Práctica)
  maybeLobbyTour();   // Guía de Desbloqueos: mundos, Abismo, compañeros, Estelas, Formas Míticas
  checkAchievements();   // Logros por progreso (también los de guardados anteriores)
  queueProgressSync();   // Beta: copia del progreso en player_progress/{uid} (con pausa mínima entre envíos)
  checkGiftInbox({ ready: () => state === 'lobby' && !homeBusy && !dungeon.busy && !unlockShown(), onClaimed: refreshLobby });   // regalos de ARKADEN
}

// "Volver al Santuario" desde la pausa (en cualquier modo)
async function goHome() {
  if (homeBusy) return;
  homeBusy = true;
  input.enabled = false;
  setAudioPaused(false);
  const c = center();
  await iris(true, c.x, c.y);
  const st = dungeon.active && dungeon.stage ? dungeon.stage.id : null;
  if (dungeon.active) abortDungeon();
  goLobby('home');
  if (st) openMap({ select: st });   // abandonar una etapa devuelve al Mapa de Cromalia
  await new Promise((r) => setTimeout(r, 90));
  await iris(false, c.x, c.y);
  homeBusy = false;
}

// JUGAR desde el Santuario. at: centro del iris (Kromi en su pedestal, px CSS)
// extra: datos del panel DEV v1.0 (p. ej. { dev: { room: 6, lordHp: 0.6 } }); vacío en el juego normal
async function startMode(mode, at, extra = null) {
  if (homeBusy || dungeon.busy || state !== 'lobby') return;
  const begin = () => {
    cancelLobbyTour();
    closeLobby();
    state = 'play';
    playTime = 0;
    releaseAll();
    showHud();
    if (!guideReady) { guideReady = true; initGuide(document.getElementById('hud'), player); }
  };
  if (mode === 'adventure') {
    homeBusy = true;
    await iris(true, at.x, at.y);
    begin();
    snapCamera(player.x, player.y);
    await new Promise((r) => setTimeout(r, 90));
    const c = center();
    await iris(false, c.x, c.y);
    input.enabled = true;
    homeBusy = false;
    return;
  }
  // Abismo PRO: Preparación (Pactos, Bendiciones, Altar o CONTINUAR INCURSIÓN) antes de entrar
  if (mode === 'abyss' && !extra) {
    showAbyssPrep({ onStart: (pacts) => startMode('abyss', at, { pacts }), onResume: () => startMode('abyss', at, { resume: true }) });
    return;
  }
  enterDungeon({ lobby: true, mode, boss: mode === 'boss', x: player.x, y: player.y - 140, ...(extra || {}) }, { at, onSwap: begin });
}

// Jefe Secreto · Lienzo Cero. Atajo SOLO en desarrollo local (import.meta.env.DEV: Vite lo elimina del build):
// window.__testLienzoCero() en la consola o /jugar?boss=lienzo → última ronda del Asalto de Jefes (sin récord).
// En el juego vive en el Asalto de Jefes (4.ª ronda) y en el Abismo cada 20 oleadas.
if (import.meta.env.DEV) {
  window.__testLienzoCero = () => {
    if (state !== 'lobby' || homeBusy || dungeon.busy) return 'Abre el Santuario primero (pantalla de inicio del juego).';
    startMode('bossrush', center(), { dev: { round: 3 } });
    return 'Lienzo Cero: entrando a la última ronda del Asalto de Jefes…';
  };
  if (new URLSearchParams(location.search).get('boss') === 'lienzo') {
    const wait = setInterval(() => { if (state === 'lobby' && !homeBusy && !dungeon.busy) { clearInterval(wait); window.__testLienzoCero(); } }, 500);
  }
}

// Tras vencer al jefe (en Aventura o desde el Santuario) el Portal Dorado queda como flor dorada
function syncBossPortal() {
  if (!save.boss) return;
  const bp = activateBossPortal(true);
  if (bp && !bp.closed) { closePortal(bp); bp.bloom = 1; }
  bossCallT = -1;
}
setHudHooks({
  shop: () => {
    if (dungeon.active) return;
    if (canShop()) { sfxTap(); openShopNow(); }
    else { denyShop(); showToast('', '¡Aléjate de la Tinta para abrir la tienda!', 1.6, true); }
  },
  pause: openPause,
  auto: () => { save.autoFire = player.autoFire = !player.autoFire; writeSave(); haptic(15); showToast('', player.autoFire ? 'AUTO: Kromi apunta y dispara solo. Arrastra el stick para apuntar tú.' : 'AUTO apagado: tú disparas.', 1.8); return player.autoFire; },
});
setDungeonShop(openShopNow);
document.addEventListener('visibilitychange', () => { if (document.hidden && !paused) openPause(); });
// Celular en vertical: se congela todo; al volver a horizontal, en partida se abre la pausa
initOrientation((blocked) => {
  rotated = blocked;
  releaseAll();
  if (blocked) setAudioPaused(true);
  else {
    last = performance.now();
    if (state === 'play' && !paused) openPause();
    else if (!pauseShown()) setAudioPaused(false);
  }
});
// Sala de Práctica (tutorial interactivo): primera partida o Ajustes → "Repetir Tutorial"
const startTutorial = () => startMode('practice', center());
initLobby({ player, canvas: canvasEl, onPlay: startMode, onPrologue: () => playStory(), onTutorial: startTutorial });
loadDev([() => state === 'play', () => paused || pauseShown()]);   // menú DEV: solo en Pausa o con ` / F2 (Sandbox Local)
addEventListener('keydown', (e) => {
  if (isTyping(e) || feedbackOpen()) return;
  if (e.code === 'Escape' || e.code === 'KeyP') { if (pauseShown()) document.querySelector('#pause .resume').click(); else openPause(); }
});

// Arranque: los sprites quedan listos (o en null → fallback procedural) ANTES del game loop.
const splashDone = runSplash();   // splash de estudio ARKADEN mientras cargan los sprites
async function boot() {
  titleLoading(true);
  await loadAssets(view.scale * view.dpr);
  syncRes();
  initWorldWalls();       // muros que enmarcan la plaza
  initPortals();          // portales + sus recintos de muro
  initTotems();           // 3 tótems de memoria escondidos
  initPuzzles();          // 3 mini-zonas secretas con obstáculos de color
  initProps();            // arbustos y barriles (evitan muros, portales, tótems y puzles)
  applyUpgrades(player);  // mejoras guardadas → estadísticas reales
  resetPlayer(plaza.x, plaza.y + SPAWN_DY);
  player.essence = save.essence;
  player.canDash = true;
  player.autoFire = save.autoFire;
  setAutoBtn(save.autoFire);
  snapCamera(player.x, player.y);
  initWorldEnemies();
  // Grietas ya purificadas en partidas anteriores: cerradas, zona con color y sin enemigos
  for (const id of save.purified) {
    const p = portals[id];
    if (!p) continue;
    closePortal(p); p.bloom = 1;
    purifyZone(p.zone); removeZoneEnemies(p.zone);
  }
  // Portal Dorado: abierto si las 2 Grietas están selladas; flor dorada si el jefe ya cayó
  if (riftPortals().every((p) => p.closed)) {
    const bp = activateBossPortal(true);
    if (save.boss) { closePortal(bp); bp.bloom = 1; }
  }
  initPigments(player);
  titleLoading(false);
  touchStreak();          // racha diaria y misiones del día
  ensureToday();
  last = performance.now();
  requestAnimationFrame(frame);
  await splashDone;
  // Beta Cerrada: nadie pasa al menú sin acceso verificado (solo en desarrollo, ?nogate la salta para pruebas)
  if (!(import.meta.env.DEV && new URLSearchParams(location.search).has('nogate'))) await betaGate.start();
  await showTitle();
  // Primera vez: prólogo narrativo. Después, siempre directo al Santuario.
  if (!save.prologue) { state = 'story'; await playStory(); }
  // Kromi v1.0: beneficios de Fundador (una vez). Los Fundadores pueden saltar el tutorial.
  const fv = grantFounderV1(player);
  if (fv && !save.tutorialDone) { save.tutorialDone = true; writeSave(); }
  goLobby('home');
  if (fv) showCard({ tag: 'FUNDADOR · KROMI v1.0', title: '¡Gracias por la Beta!', img: 'ui/founder_badge.webp', imgFb: 'medal', txt: fv.join(' · '), btn: '¡A JUGAR!' });
  if (!save.tutorialDone) startTutorial();   // primera vez: Sala de Práctica antes del Santuario
}

// Cuando se sella la 2.ª Grieta aparece el Portal Dorado en la plaza
function checkBossPortal(dt) {
  const bp = bossPortal();
  if (!bp || bp.active || dungeon.active || dungeon.busy) return;
  if (bossCallT < 0) { if (riftPortals().every((p) => p.closed)) bossCallT = 3.4; return; }
  bossCallT -= dt;
  if (bossCallT > 0) return;
  activateBossPortal(false);
  showBanner('¡PORTAL DORADO!', 'El Tintero Mayor te espera en la plaza', 3);
  sfxFanfare(true);
  addShake(0.5);
  sparkles(bp.x, bp.y, 14, 320);
}

function update(dt) {
  if (paused || blessShown() || unlockShown() || stationShown()) return;   // + Estación del Abismo   // Bendición Prisma / tarjeta de desbloqueo: pausa
  time += dt;
  const playing = state === 'play';
  if (playing) { playTime += dt; updateInput(); }
  const frozen = dungeon.state === 'defeat' || dungeon.busy || dungeon.cine;   // cine: entrada de jefe
  const control = playing && !frozen;
  // Desbloqueos de Alquimia ganados en el mapa (Grieta sellada, Tintero vencido): su tarjeta
  if (playing && !frozen && !dungeon.active && checkUnlocks()) return;
  // Guía de Desbloqueos pendiente (ganada en combate): sale cuando no quedan enemigos
  if (playing && !frozen && unlockGuide.pending() && !player.dead && (dungeon.active ? aliveCount() === 0 && dungeon.state !== 'fight' : !enemies.some((e) => e.alive && e.aggro)) && unlockGuide.flush()) return;
  // Primer combate: mini-tutorial de Alquimia (2 pasos, "Entendido")
  if (playing && !frozen && !save.alchTut && !player.dead && (dungeon.active ? (dungeon.state === 'fight' || dungeon.state === 'boss') && aliveCount() > 0 : enemies.some((e) => e.alive && e.aggro))) {
    if (maybeTutorial()) return;
  }

  if (!frozen) {
    updatePlayer(dt, control, time);
    updateShield(dt, control);
    updateBuddy(dt, dungeon.active && aliveCount() > 0);
    updatePosture(dt);
    updatePigments(dt, player, absorbTracked, control, !dungeon.active);
    updateEnemies(dt, player, dungeon.active ? 'arena' : 'world');
    updateProjectiles(dt);
    updateInk(dt);
    updateReactions(dt);
    updateInkPools(dt);
    tickPaint(dt);
    updateCoins(dt, player, collect, dungeon.allMagnet && dungeon.active);
    updateBarrels(dt, player);
    if (playing) updateCombo(dt);
  }
  if (!frozen && !dungeon.active) { updateTotems(dt, player); updatePuzzles(dt, player); }
  checkBossPortal(dt);
  updatePortals(dt);
  updateDungeon(dt);
  if (beam.active !== beamWas) { beamWas = beam.active; beamSound(beamWas); if (beamWas) track('beam'); }
  tickSave(dt, player.essence);

  // Mundo: botón contextual al lado de una Grieta activa (evita entrar por accidente)
  near = !dungeon.active && !dungeon.busy && !player.dead && playing ? nearPortal(player) : null;
  if (consumePress('enter') && near) enterDungeon(near);

  // Mundo: si Kromi cae, reaparece en la plaza sin perder Esencia
  if (!dungeon.active && player.dead && player.deadT > 1.3) {
    revivePlayer(plaza.x, plaza.y + SPAWN_DY);
    snapCamera(player.x, player.y);
    burst(player.x, player.y, COLORS.mint, 14, 260, { size: 5 });
    sparkles(player.x, player.y, 6, 220);
    showBanner('¡KROMI SE REARMA!', '', 1.6);
  }

  // Silencio en combate: al terminar la pelea (sala despejada, derrota o regreso) sale el resumen de avisos
  const fightNow = inCombat();
  if (wasFighting && !fightNow) flushQuiet();
  wasFighting = fightNow;
  const world = playing && !dungeon.active && !dungeon.busy;
  updateCompass(dt, player, world && !player.dead);
  updateGuide(dt, player, world, dungeon.active || dungeon.busy);
  updateParticles(dt);
  // Cámara centrada en Kromi con un adelanto suave hacia donde apunta (sin topes en los bordes)
  let cx = player.x, cy = player.y;
  if (player.aimManual && !camera.room) { cx += player.aimX * 60; cy += player.aimY * 36; }
  updateCamera(cx, cy, dt, player.aimX || 0, player.aimY || 0);
  updateOffscreen(playing && dungeon.active && !dungeon.busy && !dungeon.cine && !player.dead);   // flechitas de borde
}

function render() {
  resetTransform();
  ctx.fillStyle = COLORS.hedge;
  ctx.fillRect(0, 0, view.w, view.h);

  ctx.save();
  applyCamera(ctx);
  drawWorld(ctx, camera.x, camera.y, vis.w, vis.h);
  // Capa de suelo plana: portales/flores y charcos de aparición
  if (!dungeon.active) for (const p of portals) if (inView(p.x, p.y, 140)) drawPortal(ctx, p);
  drawDungeonGround(ctx, time);
  drawInkPools(ctx, time);
  drawReactionGround(ctx, time);
  drawBuddyGround(ctx, time);
  if (state === 'play') drawComboAura(ctx, player, time);
  drawAimGuide(ctx, player, time, beam.active);   // línea guía de puntería (stick derecho / mouse)
  buildDrawList();
  // 1) Sombras: todas pegadas al piso, debajo de cualquier sprite
  for (let i = 0; i < drawN; i++) {
    const e = drawList[i];
    switch (e.kind) {
      case 'prop': drawPropShadow(ctx, e); break;
      case 'heart': drawHeartShadow(ctx, e); break;
      case 'altar': drawAltarShadow(ctx, e); break;
      case 'gate': drawGateShadow(ctx, e); break;
      case 'door': drawDoorShadow(ctx, e); break;
      case 'tchest': drawTChestShadow(ctx, e); break;
      case 'wall': drawWallShadow(ctx, e); break;
      case 'totem': drawTotemShadow(ctx, e); break;
      case 'puzzle': drawPuzzleShadow(ctx, e); break;
      case 'chest': drawChestShadow(ctx, e); break;
      case 'enemy': drawEnemyShadow(ctx, e); break;
      case 'crystal': drawCrystalShadow(ctx, e); break;
      case 'coin': drawCoinShadow(ctx, e); break;
      case 'kromi': drawKromiShadow(ctx, e); break;
    }
  }
  // 1.5) Estela de Luz equipada (cinta + partículas) bajo las entidades
  drawTrail(ctx, playerTrail, save.cos.trail);
  // 2) Entidades ordenadas por su Y inferior (2.5D): Kromi pasa por delante/detrás de props y muros
  for (let i = 0; i < drawN; i++) {
    const e = drawList[i];
    switch (e.kind) {
      case 'prop': if (e.type === 'barrel') drawBarrel(ctx, e); else drawProp(ctx, e); break;
      case 'heart': drawHeart(ctx, e); break;
      case 'altar': drawAltar(ctx, e); break;
      case 'gate': drawGate(ctx, e); break;
      case 'door': drawDoor(ctx, e); break;
      case 'tchest': drawTChest(ctx, e); break;
      case 'wall': drawWall(ctx, e); break;
      case 'totem': drawTotem(ctx, e, time); break;
      case 'puzzle': drawPuzzle(ctx, e, time); break;
      case 'chest': drawChest(ctx, e, time); break;
      case 'enemy': drawEnemy(ctx, e, time, player); break;
      case 'crystal': drawCrystal(ctx, e); break;
      case 'coin': drawCoin(ctx, e); break;
      case 'kromi': drawKromi(ctx, e, time); break;
      case 'beam': drawBeam(ctx, time); break;
    }
  }
  if (dungeon.active) { drawShield(ctx, time); drawBuddy(ctx); }
  drawProjectiles(ctx);
  drawInk(ctx);
  drawDungeonFx(ctx, time);
  drawPosture(ctx, time);
  drawEnemyBars(ctx);
  if (state === 'play') drawStatusBar(ctx, player, time, dungeon.active && !dungeon.busy);
  drawReactionOverlay(ctx, time);
  drawParticles(ctx);
  drawNumbers(ctx);
  drawReactionTexts(ctx);
  ctx.restore();
  if (state === 'play') { drawCompass(ctx, time); drawOffscreen(ctx, time); }   // espacio de pantalla

  if (state === 'play') {
    dungeonInfo(hudInfo);
    hudInfo.nearPortal = !!near;
    hudInfo.nearBoss = !!near?.boss;
    hudInfo.shopOk = canShop();
    hudInfo.shield = shieldUnlocked() && dungeon.active && dungeon.mode !== 'practice' ? shield : null;
    updateHud(player, playTime, fps, lastDt, hudInfo);
    runXpBar(runXp.on && dungeon.active, runXpFrac(), runXp.lv);
    // Primera vez que aparece la Barra de Postura de un jefe (tras su entrada cinematográfica)
    if (hudInfo.bossPst != null && !dungeon.cine && !dungeon.busy && !player.dead && !unlockGuide.seen('boss_posture_intro')) unlockGuide.trigger('boss_posture_intro');
  }
}

// Lista de dibujo reutilizada (sin asignaciones por frame) + orden por inserción
// (casi ordenada frame a frame → O(n)).
const drawList = [];
let drawN = 0;
const beamEnt = { kind: 'beam', sortY: 0 };
const push = (e) => { drawList[drawN++] = e; };
function inView(x, y, m) {
  return Math.abs(x - camera.x) < vis.w / 2 + m && Math.abs(y - camera.y) < vis.h / 2 + m;
}
function buildDrawList() {
  drawN = 0;
  for (const p of props) if (propVisible(p, camera.x, camera.y)) push(p);
  for (const w of walls) if (wallVisible(w, camera.x, camera.y)) push(w);
  if (!dungeon.active) {
    for (const t of totems) if (totemVisible(t, camera.x, camera.y, vis.w, vis.h)) push(t);
    for (const p of puzzles) if (puzzleVisible(p, camera.x, camera.y, vis.w, vis.h)) push(p);
    for (const c of chests) if (chestVisible(c, camera.x, camera.y, vis.w, vis.h)) push(c);
  }
  for (const t of enemies) if ((t.alive || t.dieT > 0) && inView(t.x, t.y, 140)) push(t);   // + derrota animada
  for (const n of nodes) if (inView(n.x, n.y, 60)) push(n);
  const ci = coins.items;
  for (let i = 0; i < coins.count; i++) if (inView(ci[i].x, ci[i].y, 60)) push(ci[i]);
  for (const h of hearts) if (inView(h.x, h.y, 60)) push(h);
  if (dungeon.active) {
    for (const a of altars) if (a.on) push(a);
    for (const g of gates) if (g.on) push(g);
    for (const d of doors) if (d.on) push(d);
    for (const c of treasureChests) push(c);
  }
  if (!player.dead) {
    player.sortY = kromiBaseY(player);
    push(player);
    if (beam.active) {
      // El Rayo sale de la boca
      beamEnt.sortY = player.sortY + 0.5;   // v1.0: nace en la boca (cara al frente): siempre delante de Kromi
      push(beamEnt);
    }
  }
  for (let i = 1; i < drawN; i++) {
    const e = drawList[i], y = e.sortY;
    let j = i - 1;
    while (j >= 0 && drawList[j].sortY > y) { drawList[j + 1] = drawList[j]; j--; }
    drawList[j + 1] = e;
  }
}

let last = performance.now(), modalSkip = 0;
function frame(now) {
  const raw = (now - last) / 1000;
  last = now;
  const dt = Math.min(raw, 0.05); // cap anti-saltos físicos
  lastDt = dt;
  if (raw > 0) fps += (1 / raw - fps) * 0.05;
  if (rotated) { requestAnimationFrame(frame); return; }   // en vertical no se simula ni se dibuja
  syncMusic();
  // Hit-stop: congela la simulación unos ms (el render sigue) para dar peso al impacto
  if (state === 'lobby') {
    updateLobby(dt);
    tickSave(dt, player.essence);
    if (!homeBusy && !unlockShown()) checkUnlocks();   // desbloqueos ganados en un modo del Santuario
    // Con un panel a pantalla completa encima (Ajustes, Códice, Tienda) la escena, tapada por el fondo
    // oscuro, se redibuja solo ~4 veces por segundo: el celular atiende los toques sin competir con el dibujo.
    if (!document.body.classList.contains('modal') || ++modalSkip % 15 === 0) { resetTransform(); drawLobby(ctx); }
  } else {
    if (!paused) tickFoeIntro(raw);   // placa de criatura nueva: zoom leve durante la micro-pausa
    if (clock.stop > 0 && !paused) clock.stop -= raw;
    else update(dt);
    if (state === 'play' && !paused) render(); // en el título solo se ve el overlay: no se gasta batería
  }
  requestAnimationFrame(frame);
}

boot();

// En la app de Android (Capacitor) no hay service worker: las versiones llegan por Google Play y un precaché viejo
// serviría el juego anterior. Si quedó uno de antes, se da de baja.
if (import.meta.env.PROD && 'serviceWorker' in navigator && IS_NATIVE_APP) navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => r.unregister())).catch(() => {});
else if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  // Ruta relativa: funciona en la raíz del dominio o dentro de /repo/ (GitHub Pages)
  window.addEventListener('load', () => {
    const sw = navigator.serviceWorker, had = !!sw.controller;
    let pending = false;
    // Una versión nueva tomó el control (skipWaiting + clients.claim): la página aún corre el código viejo.
    sw.addEventListener('controllerchange', () => { if (had) pending = true; });
    sw.register('./sw.js').catch(() => {});
    // Al volver a la app (desde segundo plano) se busca actualización sin esperar al próximo arranque
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sw.getRegistration().then((r) => r?.update()).catch(() => {}); });
    // Se recarga sola sólo en un momento seguro: menú o título, sin escribir y sin el acceso de la Beta abierto
    setInterval(() => {
      if (!pending || !safeToReload()) return;
      pending = false;
      writeSave();
      showToast('@sparkle Nueva versión', 'Actualizando KROMI…', 1.2);
      setTimeout(() => location.reload(), 900);
    }, 1500);
  });
}
function safeToReload() {
  if (state !== 'lobby' && state !== 'title') return false;
  if (document.querySelector('input:focus, textarea:focus, select:focus')) return false;
  const gate = document.getElementById('betagate');
  return !(gate && gate.childElementCount && gate.getClientRects().length && getComputedStyle(gate).display !== 'none');
}
if (DEBUG) window.__kromi = { altars, gates, doors, run, player, camera, view, props, enemies, nodes, walls, portals, dungeon, enterDungeon, spawnEnemy, clearEnemies, damageEnemy, hurtPlayer, totems, save, openShopNow, puzzles, chests, bossPortal, activateBossPortal, clock,
  startMode, goHome, goLobby, track, addXp, state: () => state, refreshLobby, ui: { showVictory, showDefeat, showWorldClear, showToast },
  run, grantCard, dropInk, freshPaintAt, addRainbowCharge, blessShown, musicState, beam, fort };
