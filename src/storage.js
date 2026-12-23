// Guardado en localStorage (kromi_save_v1): Esencia, mejoras, Grietas purificadas, Fragmentos, sonido
// y (v2) progreso de Pintor, racha, misiones diarias, vestidor, ajustes, bestiario y récord del Abismo.
// Migración segura: los campos nuevos se agregan con valores por defecto; nunca se borra progreso previo.
// Si el guardado falta o está dañado se usan valores por defecto (nunca rompe el arranque).
import { COSTUMES, LEGACY_HAT, TRAIL_IDS } from './data/costumes.js';
import { BOSS_DROPS, SEALS, dropByTrail } from './data/bossDrops.js';

const KEY = 'kromi_save_v1';
// Todos los colores de la paleta (Violeta y Esmeralda llegan con el Mundo 2)
export const PALETTE_ALL = ['red', 'cyan', 'gold', 'violet', 'emerald'];
// Todas las Reacciones de Alquimia (las 4 últimas llegan con el Mundo 2)
export const ALCH_ALL = ['steam', 'storm', 'solar', 'crystal', 'nova', 'acid', 'eclipse'];
const SET_IDS = COSTUMES.map((c) => c.id);
// Ids de Evoluciones y compañeros (fijos aquí para no importar lógica de juego en el guardado)
export const EVO_IDS = ['evo_electric_rain', 'evo_solar_comet', 'evo_prism_vortex', 'evo_immortal_heart'];
export const NPC_IDS = ['npc_brush_elder', 'npc_mini_slimes', 'npc_prism_flower', 'npc_crystal_owl', 'npc_prism_spirit'];
export const UPGRADE_IDS = ['stomach', 'magnet', 'rainbow', 'heart', 'speed', 'shield'];
// Nivel máximo de cada mejora (el Escudo Prismático tiene 3; las demás 5)
export const UPGRADE_MAX = { stomach: 5, magnet: 5, rainbow: 5, heart: 5, speed: 5, shield: 3 };

const defaults = () => ({
  v: 2,
  essence: 0,
  upgrades: { stomach: 0, magnet: 0, rainbow: 0, heart: 0, speed: 0, shield: 0 },
  purified: [],    // ids de portal (0, 1)
  fragments: [],   // ids de fragmento ('rift0', 'totem2', …)
  music: true,     // música de fondo (BGM)
  sfx: true,       // efectos de sonido
  puzzles: [],     // puzles de color resueltos ('bramble', 'core', 'totem')
  chests: [],      // cofres abiertos
  boss: false,     // El Tintero Mayor vencido
  dash: true,      // Dash Cromático (libre desde v3)
  autoFire: false, // [AUTO] auto-disparo
  pad: 'joy',      // (legado) 'joy' | 'dpad' — se deriva de settings.moveControl
  settings: { moveControl: 'floating' },   // control de movimiento: 'floating' (semi-flotante) | 'fixed' (joystick fijo) | 'dpad' (cruceta)
  tutorial: false, // mini-guía inicial completada
  // ---- v2 (Pro Mobile Edition) ----
  prologue: false,  // prólogo narrativo visto
  vibration: true,
  xp: 0,            // XP total de Pintor (el nivel se deriva)
  streak: { day: '', count: 0 },
  missions: { day: '', list: [], bonus: false },   // list: { kind, n, prog, claimed }
  // hats/hat: accesorios sueltos de v2 (se conservan tal cual); sets/set: disfraces completos (v3.3).
  // annc: logros de disfraz ya anunciados · fresh: sets nuevos sin ver (punto rojo del Vestidor)
  // v1.0 · Opción A: sets = aspectos (incluye las Formas Míticas) · trails/trail: Estelas de Luz (equipada: '' = ninguna)
  // colors/color: gelatinas teñidas retiradas (se conservan tal cual, ya no se leen)
  cos: { colors: ['mint'], hats: ['none'], color: 'mint', hat: 'none', sets: ['none'], set: 'none', annc: [], fresh: [], trails: [], trail: '', freshTrails: [] },
  // ---- Beta Final · Fundadores ----
  unlockedSkins: [],   // Aspectos de Fundador desbloqueados: 'skin_proto' (vincular correo) · 'skin_prisma01' (Lord Monocromo)
  founderLink: null,   // { username, email, at } cuando la cuenta quedó vinculada a un correo real
  founderSynced: [],
  // Beta · Drops de Jefes (bossDrops.js): material juntado por jefe y Estelas ya reclamadas ('tintero' | 'reina' | 'lord')
  drops: { tinta: 0, prisma: 0, obsidiana: 0, sellos: 0, claimed: [] },   // + Sellos del Lienzo (Lienzo Cero → Kromi Anomalía); claimed: 'tintero' | 'reina' | 'lord' | 'lienzo'
  // Beta · Perfil de Pintor (ui/profileUI.js): título y color de estandarte que se publican en users/{uid}/publicProfile/card
  profile: { v: 1, title: '', banner: 'mint', badges: [] },
  founderCloudPending: false,   // vinculado con Auth, pero la Bóveda de la nube aún no se pudo escribir (se reintenta)   // skinsEarned ya escritos en founder_rewards/{username_lower}
  betaFinaleSeen: false,   // pantalla de agradecimiento del cierre de Beta ya vista
  kills: {},        // bestiario: derrotas por tipo (histórico)
  enemyKills: {},   // Pulido Isaac: bajas por criatura (normal, élite y jefe) para los Hitos del Bestiario
  beastGoals: [],   // Hitos del Bestiario ya cobrados
  seenFoes: [],     // criaturas ya presentadas con la placa misteriosa
  abyssBest: 0,     // mejor oleada del Abismo Infinito
  // ---- v3 ----
  alchemy: Object.fromEntries(ALCH_ALL.map((k) => [k, { dmg: 0, r: 0 }])),   // niveles de Alquimia
  // ---- v3.2 (Entrega B) ----
  palette: ['red', 'cyan', 'gold'],   // los 3 colores equipados (PALETA 3/3)
  eliteClear: false,  // superó alguna Sala 4 (Élite): desbloquea Tormenta
  seenUnlocks: ['steam'],   // desbloqueos ya celebrados con su tarjeta
  alchTut: false,     // mini-tutorial de Alquimia visto
  tutorialDone: false, // v1.0 Campaña: Sala de Práctica (tutorial interactivo) completada u omitida
  lobbyTour: false,    // v1.0 Campaña: recorrido de 4 avisos del Santuario visto
  endings: [],        // epílogos conseguidos: 'luz' | 'alquimia' | 'tinta'
  // ---- v3.2 (Entrega C · Mundo 2: Jardín de Cristal) ----
  tryW2: false,       // (antes Ajustes › "Probar Mundo 2", ya retirado; sólo lo usa el panel DEV) abre el Jardín sin vencer al Tintero
  violet: false,      // Violeta (Sala 2 del Jardín)
  emerald: false,     // Esmeralda (Sala 4 del Jardín)
  reina: false,       // La Reina de Cristal vencida (desbloquea Eclipse)
  // ---- v3.3 (Disfraces) ----
  reacts: 0,          // Reacciones de Alquimia detonadas en total (Logro del Mago Prisma)
  // ---- v3.5 (ARKADEN: Evoluciones y Santuario Vivo) ----
  evos: [],           // Evoluciones de carta descubiertas (Códice 0/4)
  raids: 0,           // incursiones completadas (Grieta, Asalto, Jefe o Jardín ganados)
  rescued: [],        // compañeros del Santuario ya presentados con su aviso
  // ---- v3.6 (Temporada 0 · Tienda Prisma · Rangos) ----
  gems: 0,            // Gemas Prisma (Tienda en Beta simulada, Pase Premium)
  // Pase de la temporada en curso: si cambia el id (temporada nueva) el progreso del pase vuelve a cero;
  // lo ya ganado (gelatinas, disfraces, Gemas, vanity) se conserva.
  season: { id: '', xp: 0, premium: false, free: [], prem: [], boost: false },
  vanity: { vip: false, crown: false, trail: false },   // Insignia VIP + Marco Dorado · Corona · Estela Dorada
  shop: { welcome: false },   // v1.0: Paquete de Bienvenida (oferta única) ya comprado
  // v1.0 FASE 3: compras de Google Play (billing.js) y anuncios con recompensa (ads.js)
  vipNoAds: false,    // VIP Sin Anuncios: reclama al instante las 4 recompensas voluntarias (se sincroniza entre equipos)
  purchases: [],      // SKUs no consumibles ya entregados (kromi_vip_no_ads, kromi_welcome_pack)
  orders: [],         // últimos tokens de compra ya acreditados (evita entregar dos veces la misma compra)
  dailyChest: 0,      // ms del último Cofre Diario reclamado (enfriamiento de 24 h)
  rank: { rooms: 0, bosses: 0, waves: 0 },   // contadores de por vida para los Puntos de Rango
  // ---- v3.8 (Maestría e Hitos del Abismo, mastery.js) ----
  mastery: { pradera: 0, jardin: 0, fortaleza: 0 },      // estrellas ganadas por mundo (0–4; ★★★★ = Pesadilla)
  masterySel: { pradera: 1, jardin: 1, fortaleza: 1 },   // nivel de Maestría elegido para la próxima incursión
  abyssMs: [],                               // hitos del Abismo ya cobrados (5, 10, 15, 20, 25)
  // ---- v1.0 (Mundo 3: Fortaleza de Obsidiana) ----
  tryW3: false,       // panel DEV › abre la Fortaleza sin haber vencido a la Reina
  monocromo: false,   // Lord Monocromo vencido (Final Verdadero, gelatina Forja Solar, Modo Pesadilla)
  trueEnding: false,  // Final Verdadero «El Renacer de Cromalia» desbloqueado en el Códice
  titles: [],         // títulos ganados ('arquitecto' = Arquitecto del Color, Fortaleza en ★★★)
  // ---- v1.0 Campaña Parte 2 (Mapa Vivo de Cromalia, data/stages.js) ----
  stages: [],         // etapas completadas ('1-1' … '3-3'); la siguiente queda abierta
  stageSel: '1-1',    // nodo donde está Kromi en el mapa
  mapAll: false,      // panel DEV › los 9 nodos abiertos
  // ---- v1.0 Campaña Parte 3 ----
  pshield: false,     // Escudo Prismático (se gana al completar el nodo 1-2)
  parries: 0,         // Parries con Dash (Maestría de Parry: 10 para la preparación de 2-3)
  companion: '',      // Compañero Activo equipado ('' = ninguno; id de NPC_IDS ya rescatado)
  alchMastery: Object.fromEntries(ALCH_ALL.map((k) => [k, 0])),   // detonaciones por Reacción (Maestría Nv. 1→2→3)
  // ---- Kromi v1.0 (lanzamiento oficial) ----
  rush: { best: 0, wins: 0, runs: 0 },   // Asalto de Jefes: mejor tiempo en centésimas (0 = sin récord)
  lienzo: false,      // Lienzo Cero vencido al menos una vez (insignia [RETADOR], Bestiario, Final Secreto)
  lb: { week: '', best: 0, wave: 0 },   // Ranking semanal del Abismo: mejor puntaje subido esta semana ISO
  founderV1: false,   // beneficios de Fundador ya entregados al entrar a la v1.0 (founders.js)
  skipTut: false,     // Fundadores: opción «Saltar Tutorial» en el Santuario
  // ---- Kromi v1.0 · FASE 2 ----
  abyssEchoes: 0,     // Ecos del Abismo (moneda exclusiva del Abismo: Altar del Abismo)
  abyssUp: { coins: 0, luck: 0, merchant: 0, mastery: 0 },   // mejoras permanentes del Altar (solo Abismo)
  abyssBless: [],     // Bendiciones Pre-Run compradas para la PRÓXIMA incursión (se consumen al entrar)
  abyssPacts: [],     // Pactos de Riesgo elegidos la última vez (preselección)
  abyssSuspend: null, // incursión congelada en una Estación (Guardar y Salir) · abyssSave.js
  nightmare: { open: false, clears: 0, survivor: false, crown: false },   // Modo Pesadilla real (nightmare.js)
  achievements: { unlocked: {}, claimed: {}, stats: {} },   // 16 logros (achievements.js)
});

export const save = defaults();

const int = (v, lo, hi) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.floor(v))) : lo);

export function loadSave() {
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { raw = null; }
  if (!raw || typeof raw !== 'object') return save;
  save.essence = int(raw.essence, 0, 1e7);
  for (const id of UPGRADE_IDS) save.upgrades[id] = int(raw.upgrades?.[id], 0, UPGRADE_MAX[id]);
  save.purified = Array.isArray(raw.purified) ? [...new Set(raw.purified.filter(Number.isInteger))] : [];
  save.fragments = Array.isArray(raw.fragments) ? [...new Set(raw.fragments.filter((s) => typeof s === 'string'))] : [];
  // v2.5: el antiguo "Sonido" (muted) se separa en Música y Efectos; quien lo tenía apagado arranca con ambos apagados
  save.music = typeof raw.music === 'boolean' ? raw.music : !raw.muted;
  save.sfx = typeof raw.sfx === 'boolean' ? raw.sfx : !raw.muted;
  const strs = (a) => (Array.isArray(a) ? [...new Set(a.filter((x) => typeof x === 'string'))] : []);
  save.puzzles = strs(raw.puzzles);
  save.chests = strs(raw.chests);
  save.boss = !!raw.boss;
  save.dash = true;   // v3: el Dash Cromático está libre desde el minuto 1
  save.autoFire = raw.autoFire === true;   // [AUTO] apagado por defecto
  // Control de movimiento (v1.1): 3 modos. Quien eligió la Cruceta la conserva; el resto arranca en Semi-flotante.
  const mc = raw.settings?.moveControl;
  save.settings = { moveControl: ['floating', 'fixed', 'dpad'].includes(mc) ? mc : raw.pad === 'dpad' ? 'dpad' : 'floating' };
  save.pad = save.settings.moveControl === 'dpad' ? 'dpad' : 'joy';
  save.tutorial = !!raw.tutorial;
  // ---- v2 ----
  const legacy = raw.v !== 2;   // guardado del Sprint 4 o anterior
  // Quien ya jugaba no vuelve a ver el prólogo
  save.prologue = !!raw.prologue || (legacy && (save.tutorial || save.purified.length > 0 || save.essence > 0));
  save.vibration = raw.vibration !== false;
  save.xp = int(raw.xp, 0, 1e8);
  const day = (d) => (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : '');
  save.streak = { day: day(raw.streak?.day), count: int(raw.streak?.count, 0, 1e5) };
  const ml = Array.isArray(raw.missions?.list) ? raw.missions.list : [];
  save.missions = {
    day: day(raw.missions?.day),
    list: ml.filter((m) => m && typeof m.kind === 'string').slice(0, 3)
      .map((m) => ({ kind: m.kind, n: int(m.n, 1, 1e5), prog: int(m.prog, 0, 1e5), claimed: !!m.claimed })),
    bonus: !!raw.missions?.bonus,
  };
  const c = raw.cos || {};
  save.cos = {
    colors: [...new Set(['mint', ...strs(c.colors)])],
    hats: [...new Set(['none', ...strs(c.hats)])],
    color: typeof c.color === 'string' ? c.color : 'mint',
    hat: typeof c.hat === 'string' ? c.hat : 'none',
  };
  if (!save.cos.colors.includes(save.cos.color)) save.cos.color = 'mint';
  if (save.boss && !save.cos.hats.includes('crown')) save.cos.hats.push('crown');   // jefe vencido antes de v2
  if (!save.cos.hats.includes(save.cos.hat)) save.cos.hat = 'none';
  // v3.3: los accesorios sueltos pasan a su Set Completo (compras y equipado se respetan)
  const firstSets = !Array.isArray(c.sets);
  // v1.0: el aspecto secreto «Kromi Lienzo Cero» pasa a ser Kromi Anomalía (mismo desbloqueo: 5 Sellos del Lienzo)
  const reId = (id) => (id === 'skin_lienzo_cero' ? 'skin_anomalia' : id);
  if (Array.isArray(c.sets)) c.sets = c.sets.map(reId);
  if (typeof c.set === 'string') c.set = reId(c.set);
  if (Array.isArray(c.fresh)) c.fresh = c.fresh.map(reId);
  save.cos.sets = [...new Set(['none', ...strs(c.sets), ...save.cos.hats.map((h) => LEGACY_HAT[h]).filter(Boolean)])]
    .filter((id) => SET_IDS.includes(id));
  save.cos.set = typeof c.set === 'string' ? c.set : (LEGACY_HAT[save.cos.hat] || 'none');
  if (!SET_IDS.includes(save.cos.set)) save.cos.set = 'none';
  save.cos.annc = strs(c.annc).filter((id) => SET_IDS.includes(id));
  save.cos.fresh = strs(c.fresh).filter((id) => SET_IDS.includes(id));
  // v1.0 · Opción A: Estelas de Luz. La antigua «Estela Arcoíris Dorada» (vanity.trail, Pase 0) pasa a ser
  // el Prisma Arkaden (equipada, como antes); la gelatina Forja Solar (Lord Monocromo) → aspecto Obsidiana Forja.
  const firstTrails = !Array.isArray(c.trails);
  save.cos.trails = strs(c.trails).filter((id) => TRAIL_IDS.includes(id));
  save.cos.trail = typeof c.trail === 'string' && save.cos.trails.includes(c.trail) ? c.trail : '';
  save.cos.freshTrails = strs(c.freshTrails).filter((id) => TRAIL_IDS.includes(id));
  // Beta · Drops de Jefes: guardados viejos sin el objeto arrancan en 0 (?? 0). Las Estelas de Jefe solo
  // existen si se reclamaron con sus drops.
  const dr = raw.drops && typeof raw.drops === 'object' ? raw.drops : {};
  save.drops = { claimed: strs(dr.claimed).filter((b) => b === SEALS.boss || BOSS_DROPS.some((D) => D.boss === b)) };
  for (const D of BOSS_DROPS) save.drops[D.key] = int(dr[D.key] ?? 0, 0, 9999);
  save.drops[SEALS.key] = int(dr[SEALS.key] ?? 0, 0, 9999);
  // Guardados de prueba de la v1.0 local (save.bossDrops: ink/prism/obsidian/seals) → save.drops
  const bd = raw.bossDrops && typeof raw.bossDrops === 'object' ? raw.bossDrops : null;
  if (bd) {
    const map = { ink: ['tinta', 'tintero'], prism: ['prisma', 'reina'], obsidian: ['obsidiana', 'lord'], seals: [SEALS.key, SEALS.boss] };
    for (const [k, [key, boss]] of Object.entries(map)) {
      save.drops[key] = Math.max(save.drops[key], int(bd[k], 0, 9999));
      if (strs(bd.claimed).includes(k) && !save.drops.claimed.includes(boss)) save.drops.claimed.push(boss);
    }
  }
  const dropOk = (id) => { const D = dropByTrail(id); return !D || save.drops.claimed.includes(D.boss); };
  save.cos.trails = save.cos.trails.filter(dropOk);
  save.cos.freshTrails = save.cos.freshTrails.filter(dropOk);
  if (!save.cos.trails.includes(save.cos.trail)) save.cos.trail = '';
  if (firstTrails && raw.vanity?.trail === true && !save.cos.trails.includes('arkaden_prism')) { save.cos.trails.push('arkaden_prism'); save.cos.trail = 'arkaden_prism'; }
  if (save.cos.colors.includes('forja_solar') && !save.cos.sets.includes('obsidiana_forja')) save.cos.sets.push('obsidiana_forja');
  save.kills = {};
  if (raw.kills && typeof raw.kills === 'object') for (const [k, v] of Object.entries(raw.kills)) save.kills[k] = int(v, 0, 1e8);
  // Bajas del Bestiario: perfiles viejos arrancan con sus derrotas históricas (nada se pierde)
  save.enemyKills = {};
  const ek = raw.enemyKills && typeof raw.enemyKills === 'object' ? raw.enemyKills : save.kills;
  for (const [k, v] of Object.entries(ek)) save.enemyKills[k] = int(v, 0, 1e8);
  save.beastGoals = Array.isArray(raw.beastGoals) ? raw.beastGoals.filter((s) => typeof s === 'string').slice(0, 40) : [];
  // Criaturas ya vistas: no se re-presentan (las que ya derrotó cuentan como vistas)
  save.seenFoes = Array.isArray(raw.seenFoes) ? raw.seenFoes.filter((s) => typeof s === 'string').slice(0, 60) : Object.keys(save.enemyKills).filter((k) => save.enemyKills[k] > 0);
  save.abyssBest = int(raw.abyssBest, 0, 9999);
  // v3: Alquimia (los desbloqueos se derivan de purified/boss: retroactivos para partidas viejas)
  for (const k of ALCH_ALL) save.alchemy[k] = { dmg: int(raw.alchemy?.[k]?.dmg, 0, 5), r: int(raw.alchemy?.[k]?.r, 0, 5) };
  // v3.2: paleta, desbloqueos celebrados, tutorial y epílogos. Quien ya jugaba no recibe tarjetas
  // de desbloqueos que ya tenía, ni el tutorial si ya había combatido.
  save.eliteClear = !!raw.eliteClear;
  const pal = strs(raw.palette).filter((k) => PALETTE_ALL.includes(k));
  save.palette = pal.length === 3 ? pal : ['red', 'cyan', 'gold'];
  if (Array.isArray(raw.seenUnlocks)) save.seenUnlocks = [...new Set(['steam', ...strs(raw.seenUnlocks)])];
  else {
    save.seenUnlocks = ['steam'];
    if (save.purified.length) save.seenUnlocks.push('storm');
    if (save.boss) save.seenUnlocks.push('solar');
  }
  const fought = Object.values(save.kills).some((n) => n > 0);
  save.alchTut = typeof raw.alchTut === 'boolean' ? raw.alchTut : fought;
  // Campaña v1.0: quien ya jugaba antes no repite la Sala de Práctica ni el recorrido del Santuario
  const veteran = fought || save.purified.length > 0 || save.essence > 0;
  save.tutorialDone = typeof raw.tutorialDone === 'boolean' ? raw.tutorialDone : veteran;
  save.lobbyTour = typeof raw.lobbyTour === 'boolean' ? raw.lobbyTour : veteran;
  save.endings = strs(raw.endings).filter((k) => ['luz', 'alquimia', 'tinta', 'verdadero', 'lienzo'].includes(k));
  // Beta Final · Fundadores
  save.unlockedSkins = strs(raw.unlockedSkins).filter((k) => k === 'skin_proto' || k === 'skin_prisma01');
  save.founderCloudPending = raw.founderCloudPending === true;
  save.founderSynced = strs(raw.founderSynced).filter((k) => k === 'skin_proto' || k === 'skin_prisma01');
  const fl = raw.founderLink;
  save.founderLink = fl && typeof fl.username === 'string' && typeof fl.email === 'string' ? { username: fl.username.slice(0, 16), email: fl.email.slice(0, 120), at: +fl.at || 0 } : null;
  save.betaFinaleSeen = raw.betaFinaleSeen === true;
  const pf = raw.profile && typeof raw.profile === 'object' ? raw.profile : {};
  save.profile = {
    v: 1,
    title: typeof pf.title === 'string' ? pf.title.slice(0, 32) : '',
    banner: ['mint', 'red', 'cyan', 'gold', 'violet', 'emerald'].includes(pf.banner) ? pf.banner : 'mint',
    badges: Array.isArray(pf.badges) ? pf.badges.filter((k) => typeof k === 'string' && k.length <= 16).slice(0, 3) : [],
  };
  // Mundo 2
  save.tryW2 = raw.tryW2 === true;
  save.violet = !!raw.violet;
  save.emerald = !!raw.emerald;
  save.reina = !!raw.reina;
  // Disfraces: Logros que ya estaban cumplidos antes de v3.3 no lanzan el aviso, pero sí encienden
  // el punto rojo del Vestidor si el set es nuevo para el jugador.
  save.reacts = int(raw.reacts, 0, 1e9);
  // v3.5: Evoluciones, incursiones completadas y compañeros rescatados (listas filtradas a ids conocidos)
  save.evos = strs(raw.evos).filter((id) => EVO_IDS.includes(id));
  save.raids = int(raw.raids, 0, 1e7);
  save.rescued = strs(raw.rescued).filter((id) => NPC_IDS.includes(id));
  // v3.6: Gemas, pase de temporada, vanity y contadores de Rango (los guardados viejos arrancan con el
  // Rango que ya les corresponde por lo jugado: incursiones, jefes vencidos y récord del Abismo)
  save.gems = int(raw.gems, 0, 1e7);
  const se = raw.season && typeof raw.season === 'object' ? raw.season : {};
  const lvls = (a) => (Array.isArray(a) ? [...new Set(a.filter((n) => Number.isInteger(n) && n >= 1 && n <= 100))] : []);
  save.season = {
    id: typeof se.id === 'string' ? se.id : '', xp: int(se.xp, 0, 1e7), premium: se.premium === true,
    free: lvls(se.free), prem: lvls(se.prem), boost: se.boost === true,
  };
  const va = raw.vanity || {};
  save.vanity = { vip: va.vip === true, crown: va.crown === true, trail: va.trail === true };
  save.shop = { welcome: raw.shop?.welcome === true };
  save.vipNoAds = raw.vipNoAds === true;
  save.purchases = strs(raw.purchases).filter((id) => /^kromi_[a-z_]{2,40}$/.test(id)).slice(0, 20);
  save.orders = strs(raw.orders).filter((t) => t.length <= 200).slice(-30);
  save.dailyChest = Number.isFinite(raw.dailyChest) && raw.dailyChest > 0 ? Math.floor(raw.dailyChest) : 0;
  if (raw.rank && typeof raw.rank === 'object') save.rank = { rooms: int(raw.rank.rooms, 0, 1e8), bosses: int(raw.rank.bosses, 0, 1e7), waves: int(raw.rank.waves, 0, 1e8) };
  else save.rank = { rooms: save.raids * 4, bosses: (save.boss ? 1 : 0) + (save.reina ? 1 : 0), waves: save.abyssBest };
  // v3.8: Maestría (quien ya venció a un jefe arranca con su ★) e hitos del Abismo (no se cobran
  // retroactivamente: el primer hito por encima del récord se gana al alcanzarlo de nuevo)
  const ma = raw.mastery && typeof raw.mastery === 'object' ? raw.mastery : {};
  // v1.0: Mundo 3 (los guardados viejos arrancan con todo en falso: nada se pierde)
  save.tryW3 = raw.tryW3 === true;
  save.monocromo = !!raw.monocromo;
  save.trueEnding = !!raw.trueEnding || save.monocromo;
  save.titles = strs(raw.titles).filter((t) => ['arquitecto', 'domador', 'cristalero', 'rompeobsidiana', 'retador', 'fundador', 'sobreviviente'].includes(t));
  // Kromi v1.0: Botín de Jefes, Asalto de Jefes, Lienzo Cero, Ranking semanal y Fundadores
  save.rush = { best: int(raw.rush?.best, 0, 1e8), wins: int(raw.rush?.wins, 0, 1e6), runs: int(raw.rush?.runs, 0, 1e7) };
  save.lienzo = raw.lienzo === true;
  save.lb = { week: typeof raw.lb?.week === 'string' && /^\d{4}-W\d{2}$/.test(raw.lb.week) ? raw.lb.week : '', best: int(raw.lb?.best, 0, 1e9), wave: int(raw.lb?.wave, 0, 1e5) };
  save.founderV1 = raw.founderV1 === true;
  save.skipTut = raw.skipTut === true;
  // Kromi v1.0 · FASE 2: Ecos del Abismo, Altar, Pactos, incursión guardada, Pesadilla y Logros
  save.abyssEchoes = int(raw.abyssEchoes, 0, 1e7);
  const au = raw.abyssUp && typeof raw.abyssUp === 'object' ? raw.abyssUp : {};
  save.abyssUp = { coins: int(au.coins, 0, 5), luck: int(au.luck, 0, 5), merchant: int(au.merchant, 0, 5), mastery: int(au.mastery, 0, 3) };
  save.abyssBless = strs(raw.abyssBless).slice(0, 3);
  save.abyssPacts = strs(raw.abyssPacts).slice(0, 3);
  save.abyssSuspend = raw.abyssSuspend && typeof raw.abyssSuspend === 'object' && Number.isFinite(raw.abyssSuspend.wave) ? raw.abyssSuspend : null;
  const nm = raw.nightmare && typeof raw.nightmare === 'object' ? raw.nightmare : {};
  save.nightmare = { open: nm.open === true, clears: int(nm.clears, 0, 1e6), survivor: nm.survivor === true, crown: nm.crown === true };
  const ac = raw.achievements && typeof raw.achievements === 'object' ? raw.achievements : {};
  const flags = (o) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([, v]) => v === true));
  const nums = (o) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([, v]) => Number.isFinite(v)).map(([k, v]) => [k, Math.max(0, Math.floor(v))]));
  save.achievements = { unlocked: flags(ac.unlocked), claimed: flags(ac.claimed), stats: nums(ac.stats) };
  save.mastery = { pradera: Math.max(int(ma.pradera, 0, 4), save.boss ? 1 : 0), jardin: Math.max(int(ma.jardin, 0, 4), save.reina ? 1 : 0), fortaleza: Math.max(int(ma.fortaleza, 0, 4), save.monocromo ? 1 : 0) };
  const ms = raw.masterySel && typeof raw.masterySel === 'object' ? raw.masterySel : {};
  save.masterySel = { pradera: int(ms.pradera, 1, 4), jardin: int(ms.jardin, 1, 4), fortaleza: int(ms.fortaleza, 1, 4) };
  // v1.0 Campaña Parte 2: el progreso por mundos se traduce al mapa de 9 etapas (sin tocar Aspectos,
  // Estelas, Esencia ni Pase). Mundo completo = sus 3 etapas completadas y la primera del siguiente abierta.
  const STG = ['1-1', '1-2', '1-3', '2-1', '2-2', '2-3', '3-1', '3-2', '3-3'];
  const stg = new Set(strs(raw.stages).filter((id) => STG.includes(id)));
  [save.boss, save.reina, save.monocromo].forEach((won, w) => { if (won) for (const k of [1, 2, 3]) stg.add(`${w + 1}-${k}`); });
  save.stages = STG.filter((id) => stg.has(id));
  save.mapAll = raw.mapAll === true;
  // Final Verdadero: también quien ya cerró la 3-3, tiene a Kromi Prisma 01 o terminó la campaña Beta
  if (save.stages.includes('3-3') || save.unlockedSkins.includes('skin_prisma01') || raw.betaCampaignCleared === true || save.betaFinaleSeen) save.trueEnding = true;
  if (save.trueEnding && !save.endings.includes('verdadero')) save.endings.push('verdadero');
  const nextOpen = STG.find((id) => !stg.has(id)) || '3-3';
  save.stageSel = STG.includes(raw.stageSel) && (stg.has(raw.stageSel) || raw.stageSel === nextOpen || save.mapAll) ? raw.stageSel : nextOpen;
  // v1.0 Campaña Parte 3: Escudo Prismático (nodo 1-2), colores por nodo (2-1 Violeta, 2-2 Esmeralda),
  // Compañero Activo y Maestría de Alquimia. Nada se quita: solo se suman desbloqueos ya merecidos.
  save.pshield = raw.pshield === true || save.stages.includes('1-2');
  if (save.stages.includes('2-1') || save.reina) save.violet = true;
  if (save.stages.includes('2-2') || save.reina) save.emerald = true;
  save.companion = typeof raw.companion === 'string' && save.rescued.includes(raw.companion) ? raw.companion : '';
  save.parries = int(raw.parries, 0, 1e7);
  for (const k of ALCH_ALL) save.alchMastery[k] = int(raw.alchMastery?.[k], 0, 1e7);
  save.abyssMs = Array.isArray(raw.abyssMs) ? [...new Set(raw.abyssMs.filter((n) => [5, 10, 15, 20, 25].includes(n)))] : [];
  if (firstSets) {
    const done = { king: save.boss, crystal: save.reina, seraph: save.abyssBest >= 10 };
    for (const [id, ok] of Object.entries(done)) if (ok) {
      save.cos.annc.push(id);
      if (!save.cos.sets.includes(id)) { save.cos.sets.push(id); save.cos.fresh.push(id); }
    }
    if (!save.cos.sets.includes(save.cos.set)) save.cos.set = 'none';
  }
  if (legacy || firstSets || firstTrails) writeSave();      // deja el guardado migrado
  return save;
}

let resetting = false;
export function writeSave() {
  if (resetting) return;
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* modo privado / sin espacio: se juega igual */ }
  dirtyT = -1;
}

// Guardado diferido para cambios frecuentes (Esencia al recoger monedas): como mucho cada 2 s.
let dirtyT = -1;
export function markDirty() { if (dirtyT < 0) dirtyT = 2; }
export function tickSave(dt, essence) {
  if (essence !== save.essence) { save.essence = essence; markDirty(); }
  if (dirtyT >= 0 && (dirtyT -= dt) <= 0) writeSave();
}

export function addFragment(id) {
  if (save.fragments.includes(id)) return false;
  save.fragments.push(id);
  writeSave();
  return true;
}

// Agrega un id a una lista del guardado (puzzles, chests) y guarda.
export function addTo(list, id) {
  if (!save[list].includes(id)) save[list].push(id);
  writeSave();
}

export function addPurified(id) {
  if (!save.purified.includes(id)) save.purified.push(id);
  writeSave();
}

// Respaldo: escribe un guardado importado (ya validado por backup.js) y bloquea escrituras posteriores
// para que el cierre de página no lo pise antes de recargar.
export function replaceSave(obj) {
  try { localStorage.setItem(KEY, JSON.stringify(obj)); } catch { return false; }
  resetting = true;
  return true;
}

// Borra la partida y recarga: el arranque vuelve a generar todo desde cero.
export function resetSave() {
  resetting = true;
  try { localStorage.removeItem(KEY); } catch { /* nada que borrar */ }
  location.reload();
}

// Al minimizar o cerrar la app, se escribe lo pendiente.
addEventListener('visibilitychange', () => { if (document.hidden && dirtyT >= 0) writeSave(); });
addEventListener('pagehide', () => { if (dirtyT >= 0) writeSave(); });
