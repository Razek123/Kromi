// Precarga de sprites ilustrados (public/assets/sprites) con fallback silencioso:
// si una imagen falta o falla, su entrada queda en null y el motor usa el dibujo procedural.
// Cada sprite se reduce una sola vez a su tamaño real en pantalla (memoria y 60 FPS en móvil).
import { DEBUG } from './config.js';
import { BIOME, ARENA_FLOOR } from './data/biomes.js';
import { COSTUMES, portraitFile } from './data/costumes.js';

const BASE = import.meta.env.BASE_URL + 'assets/sprites/';
const MANIFEST = {
  gotero: 'enemy-gotero.webp',
  bruto: 'enemy-bruto.webp',
  crystalRed: 'crystal-red.webp',
  crystalCyan: 'crystal-cyan.webp',
  crystalGold: 'crystal-gold.webp',
  bush: 'prop-bush.webp',
  barrel: 'prop_barrel.webp',
  grass: BIOME.tiles.ground,
  // Paquete 2
  manchador: 'enemy-manchador.webp',
  wall: BIOME.tiles.wall,
  portal: 'portal-grieta.webp',
  essence: 'item_essence.webp',
  stone: BIOME.tiles.path,
  // Paquete 3
  tintero: 'boss-tintero.webp',
  bramble: 'puzzle-bramble.webp',
  core: 'puzzle-core.webp',
  ptotem: 'puzzle-totem.webp',
  chest: 'prop-chest.webp',
  // Paquete 4 (Santuario y Vestidor)
  pedestal: 'prop-pedestal.webp',
  hatCrown: 'hat-crown.webp',   // corona del Bruto Rey y de la entrada del Jefe
  // Paquete Roguelite (npm run slice-overhaul)
  barrelBroken: 'prop_barrel_broken.webp',
  heart: 'item_heart.webp',
  // Paquete final + Mundo 2 (npm run slice-world2)
  crystalViolet: 'crystal_violet.webp',
  crystalEmerald: 'crystal_emerald.webp',
  fountain: 'prop_fountain.webp',
  // Pedestales de altares (npm run slice-pedestals; sin archivo → respaldo vectorial en events.js)
  pedSpeed: 'props/pedestal_speed.webp', pedShield: 'props/pedestal_shield.webp', pedRainbow: 'props/pedestal_rainbow.webp',
  pedPower: 'props/pedestal_power.webp', pedRisk: 'props/pedestal_risk.webp', pedEssence: 'props/pedestal_essence.webp',
  portalLuz: 'portal_luz.webp',
  portalAlquimia: 'portal_alquimia.webp',
  portalTinta: 'portal_tinta.webp',
  crystalProp: 'prop-crystal.webp',
  crystalGround: 'tile-crystal.webp',   // piel de la arena del Jardín de Cristal (world.js)
  // v1.0 · Campaña Parte 2: emblemas de las Puertas de Ruta y de la Puerta Monumental (roomChoice.js)
  doorAlchemy: 'adventure/door_alchemy.webp', doorForge: 'adventure/door_forge.webp',
  doorTreasure: 'adventure/door_treasure.webp', doorElite: 'adventure/door_elite.webp',
  // v1.0 · Pulido Isaac (npm run slice-isaac): arcos del Muro Norte y pilares/rompibles exclusivos por mundo
  archAlchemy: 'adventure/door_alchemy_arch.webp', archForge: 'adventure/door_forge_arch.webp',
  archTreasure: 'adventure/door_treasure_arch.webp', archElite: 'adventure/door_elite_arch.webp',
  pillarMoss: 'props/pillar_stone_moss.webp', pillarCrystal: 'props/pillar_crystal.webp', pillarObsidian: 'props/pillar_obsidian.webp',
  barrelW: 'props/barrel_wood.webp', barrelWDmg: 'props/barrel_wood_dmg.webp', barrelWBroken: 'props/barrel_wood_broken.webp',
  geode: 'props/geode_crystal.webp', geodeDmg: 'props/geode_crystal_dmg.webp', geodeBroken: 'props/geode_crystal_broken.webp',
  urn: 'props/urn_obsidian.webp', urnDmg: 'props/urn_obsidian_dmg.webp', urnBroken: 'props/urn_obsidian_broken.webp',
};
// Suelos ilustrados de las arenas (M1 pradera · M2 cristal · M3 lava): world.js los hornea en los chunks.
// Carga perezosa por mundo: solo vive en memoria el del mundo actual (cada uno ~8 MB decodificado).
const floorCache = { id: '', cv: null, wait: null };
let floorPr = 1;
export function arenaFloor(skin, onReady) {
  const f = ARENA_FLOOR[skin];
  if (!f) return null;
  if (floorCache.id === skin) return floorCache.cv;
  floorCache.id = skin; floorCache.cv = null;
  const want = skin;
  floorCache.wait = loadImage(import.meta.env.BASE_URL + 'assets/maps/' + f).then((img) => {
    if (floorCache.id !== want) return;
    floorCache.cv = img ? downscale(img, Math.round(1600 * Math.min(1.5, floorPr))) : null;
    if (floorCache.cv) onReady?.();
  });
  return null;
}
export const arenaFloorReady = () => floorCache.wait || Promise.resolve();
export const LOGO_URL = import.meta.env.BASE_URL + 'assets/logo-cartoon.webp';
export const ESSENCE_URL = BASE + 'item_essence.webp';
// Ilustraciones que se usan en el DOM (cartas, Alquimia, botón de Dash). Si una falta,
// la interfaz muestra su ícono de respaldo (ver imgOr).
export const CARD_IMG = {
  triple: 'card_triple_spit.webp', dashBoom: 'card_dash_explosive.webp', volatile: 'card_crystals_volatile.webp',
  ring360: 'card_rainbow_360.webp', vampire: 'card_vampire.webp', giant: 'card_giant_proj.webp',
  rapid: 'card_haste.webp', stomach2: 'card_shield.webp',
  // Ultra Rara (npm run slice-espectro → ui/). Sin el archivo, imgOr cae al ícono SVG 'spectrum'.
  espectro_total: 'ui/card_espectro_total.webp',
  // Evoluciones de carta (npm run slice-evo-brand → extras/)
  evo_electric_rain: 'extras/evo_electric_rain.webp', evo_solar_comet: 'extras/evo_solar_comet.webp',
  evo_prism_vortex: 'extras/evo_prism_vortex.webp', evo_immortal_heart: 'extras/evo_immortal_heart.webp',
};
// Compañeros del Santuario Vivo (sanctuary.js los carga a demanda, con respaldo procedural)
export const NPC_FILES = {
  npc_brush_elder: 'extras/npc_brush_elder.webp', npc_mini_slimes: 'extras/npc_mini_slimes.webp',
  npc_prism_flower: 'extras/npc_prism_flower.webp', npc_crystal_owl: 'extras/npc_crystal_owl.webp',
};
export const ARKADEN_LOGO_FILE = 'logo-arkaden-games.webp';
// Temporada 0 · Tienda Prisma · Medallas de Rango (npm run slice-season → season/). Se usan en el DOM
// y en la Run Card; cada <img> lleva su respaldo (emoji) por si el archivo falta.
export const SEASON_IMG = {
  shield: 'season/season_shield.webp', vip: 'season/season_vip_ticket.webp', chest: 'season/season_chest.webp', crown: 'season/season_crown.webp',
  gem: 'season/gem_pack_1.webp',
};
// v1.0 · Íconos ilustrados de UI (npm run slice-ui-icons → ui-icons/): menú lateral, categorías de misión y Estelas.
// El SW los precachea solo (pwa/precache-plugin.js recorre dist/); con imgOr() caen a su respaldo si faltan.
export const UI_ICON = {
  wardrobe: 'ui-icons/nav_wardrobe.webp', upgrades: 'ui-icons/nav_upgrades.webp', missions: 'ui-icons/nav_missions.webp',
  codex: 'ui-icons/nav_codex.webp', trails: 'ui-icons/nav_trails.webp',
  combat: 'ui-icons/mission_combat.webp', alchemy: 'ui-icons/mission_alchemy.webp', waves: 'ui-icons/mission_waves.webp',
};
// v1.0 · Campaña Parte 1 (npm run slice-adventure → adventure/ y maps/): puertas de ruta, escudo, nodos del
// mapa y guía de tutorial. El mapa de Cromalia queda optimizado para la Parte 2. Precache automático en sw.js.
export const ADV_ICON = {
  doorAlchemy: 'adventure/door_alchemy.webp', doorForge: 'adventure/door_forge.webp', doorTreasure: 'adventure/door_treasure.webp',
  doorElite: 'adventure/door_elite.webp', shield: 'adventure/skill_prismatic_shield.webp', boss: 'adventure/map_boss_node.webp',
  stage: 'adventure/map_stage_node.webp', guide: 'adventure/icon_tutorial_guide.webp',
};
// Beta · Drops de Jefes (npm run slice-drops → ui/): Gota de Tinta Pura, Cristal Prisma, Fragmento de Obsidiana
// y Sello del Lienzo. Precache automático en sw.js; con imgOr() caen al ícono SVG si faltan.
export const DROP_IMG = { tinta: 'ui/drop_ink.webp', prisma: 'ui/drop_prism.webp', obsidiana: 'ui/drop_obsidian.webp', seal: 'ui/drop_canvas_seal.webp' };
export const WORLD_MAP_URL = './assets/maps/cromalia-overworld.webp';
export const REAC_IMG = {
  steam: 'reac_vapor.webp', storm: 'reac_storm.webp', solar: 'reac_solar.webp',
  crystal: 'reac_crystal.webp', nova: 'reac_nova.webp', acid: 'reac_acid.webp', eclipse: 'reac_eclipse.webp',
};
export const DASH_IMG = 'btn_dash.webp';
export const SHOOT_IMG = 'btn_shoot.webp';
export const RAINBOW_IMG = 'btn_rainbow.webp';
export const PORTAL_IMG = { luz: 'portal_luz.webp', alquimia: 'portal_alquimia.webp', tinta: 'portal_tinta.webp' };
// Miniatura de un sprite ya reducido (data URL, una sola vez): Bestiario y entrada de jefe
const thumbs = {};
export function spriteThumb(key) {
  if (thumbs[key]) return thumbs[key];
  const s = sprites[key] || atlases[key]?.move?.[0];   // sin sprite fijo: primer cuadro del atlas
  if (!s) return null;               // aún cargando o sin sprite: se reintenta la próxima vez
  try { thumbs[key] = s.cv.toDataURL(); } catch { return null; }
  return thumbs[key];
}
// <img> con respaldo: si el archivo no carga se reemplaza por el HTML de respaldo (emoji/SVG)
export function imgOr(file, fallback, cls = '') {
  const fb = String(fallback).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  return `<img class="${cls}" src="${BASE + file}" alt="" draggable="false" data-fb="${fb}" onerror="this.outerHTML=this.dataset.fb">`;
}
// Lado mayor máximo en pantalla, en unidades lógicas (se multiplica por la densidad de píxeles).
const DISPLAY = {
  gotero: 80, bruto: 130,
  crystalRed: 44, crystalCyan: 44, crystalGold: 44, bush: 130, barrel: 72,
  manchador: 80, wall: 180, portal: 200, essence: 30,
  tintero: 240, bramble: 200, core: 130, ptotem: 140, chest: 100,
  pedestal: 280, hatCrown: 110,
  barrelBroken: 80, heart: 40,
  crystalViolet: 44, crystalEmerald: 44, fountain: 170, pedSpeed: 170, pedShield: 170, pedRainbow: 170, pedPower: 170, pedRisk: 170, pedEssence: 170, portalLuz: 150, portalAlquimia: 150, portalTinta: 150, crystalProp: 150,
  doorAlchemy: 96, doorForge: 96, doorTreasure: 96, doorElite: 96,
  archAlchemy: 230, archForge: 230, archTreasure: 230, archElite: 230,
  pillarMoss: 200, pillarCrystal: 200, pillarObsidian: 200,
  barrelW: 110, barrelWDmg: 110, barrelWBroken: 110, geode: 110, geodeDmg: 110, geodeBroken: 110, urn: 110, urnDmg: 110, urnBroken: 110,
};
export const spriteUrl = (file) => BASE + file;
// Recompensas de Fundador (Bóveda del Santuario, cierre de la Beta)
export const FOUNDER_CHEST_URL = BASE + 'ui/founder_chest.webp', FOUNDER_BADGE_URL = BASE + 'ui/founder_badge.webp';
// Final Verdadero «El Renacer de Cromalia» (npm run slice-open → ui/epilogue_true.webp): Códice › Epílogos y tarjeta de victoria
export const EPILOGUE_TRUE = 'ui/epilogue_true.webp';

// ---------- Kromi v1.0 (npm run slice-v1-assets) ----------
// Props de lanzamiento (ui/prop_*.webp): Asalto de Jefes, Ranking del Abismo, Fundadores, Tienda y Pase
export const PROP_IMG = {
  vip: 'ui/prop_vip_crest.webp', welcome: 'ui/prop_welcome_pack.webp', season: 'ui/prop_season_pass.webp',
  daily: 'ui/prop_daily_chest.webp', trophy: 'ui/prop_abyss_trophy.webp', challenger: 'ui/prop_challenger_badge.webp',
  // FASE 2.5 · Estación del Abismo (npm run slice-v1-assets → station-props-raw)
  heal: 'ui/prop_heal_potion.webp', slot: 'ui/prop_card_slot.webp', level: 'ui/prop_upgrade_card.webp', epic: 'ui/prop_epic_card.webp',
  waystone: 'ui/prop_waystone.webp', chest: 'ui/prop_extract_chest.webp', portal: 'ui/prop_descend_portal.webp', echo: 'ui/prop_abyss_echo.webp',
  // FASE 2.6 · Abismo Infinito (abyss-hub-props-raw): Pactos de Riesgo, Nueva Incursión y Altar del Abismo
  pact_speed: 'ui/pact_speed.webp', pact_bosshp: 'ui/pact_boss.webp', pact_heal: 'ui/pact_blood.webp', newRun: 'ui/prop_new_run.webp',
  // Bendiciones pre-incursión: reutilizan props reales ya publicados
  bless_vigor: 'ui/prop_heal_potion.webp', bless_card: 'ui/prop_card_slot.webp', bless_prism: 'ui/card_espectro_total.webp', bless_reroll: 'ui/altar_luck.webp',
  altar_coins: 'ui/altar_pouch.webp', altar_luck: 'ui/altar_luck.webp', altar_merchant: 'ui/altar_merchant.webp', altar_mastery: 'ui/altar_reaction.webp',
};
// FASE 2.5 · Emblemas de Logros por categoría (ach-props-raw)
export const ACH_IMG = {
  campaign: 'ui/ach_campaign.webp', boss: 'ui/ach_boss.webp', alchemy: 'ui/ach_alchemy.webp',
  parry: 'ui/ach_parry.webp', abyss: 'ui/ach_abyss.webp', mythic: 'ui/ach_mythic.webp',
};
// Lienzo Cero: retrato del Bestiario (recorte de idle_01). Los 24 cuadros del jefe se cargan más abajo
// (loadLienzoFrames). Kromi Anomalía (skins/anomalia): pose de victoria (vista previa y pantalla de victoria).
export const LIENZO_PORTRAIT = 'bosses/lienzo_cero/lienzo_portrait.webp';
export const ANOMALIA_VICTORY = 'skins/anomalia/victory.webp';

export const sprites = {};      // clave -> { cv, w, h, aspect, img } | null (img: original, para el logo)
// Atlas de animación frame-by-frame (npm run slice-kromi / slice-enemies):
// nombre -> { estado: [frame], refW } | null; frame = { cv, w, h, aspect, ax, ay, top, bw }.
// refW = ancho real (alfa) del primer frame: referencia para igualar el tamaño en pantalla de siempre.
const ATLAS_FILES = { kromi: 'kromi-atlas', gotero: 'gotero-atlas', manchador: 'manchador-atlas', bruto: 'bruto-atlas', tintero: 'boss-tintero-atlas',
  prismato: 'prismato-atlas', reina: 'boss-reina-atlas' };
export const atlases = {};
export let kromiAtlas = null;
export let grassTile = null;    // canvas repetible sin costuras | null
export const GRASS_TILE_SIZE = 256; // tamaño del tile en unidades lógicas
export let crystalTile = null;  // suelo de cristal (repetible) | null
export let stoneTile = null;    // tile-stone.webp ya es repetible: solo se reduce
export const STONE_TILE_SIZE = 200;
export let logoImg = null;      // logo de la pantalla de título (precargado y decodificado)
// v3.8 — VFX del Rayo Arcoíris (npm run slice-rainbow-vfx): { muzzle: [f, f], body: [f, f], impact: [f, f] }
// f = { cv, w, h, ax, ay, band? } en px del sprite. null → el Rayo se dibuja procedural (projectiles.js).
export let beamVfx = null;

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

export function loadImage(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

// Reducción progresiva a la mitad: mucho más nítida que un solo drawImage grande.
export function downscale(img, maxSide) {
  let src = img, w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
  const k = Math.min(1, maxSide / Math.max(w, h));
  const tw = Math.max(1, Math.round(w * k)), th = Math.max(1, Math.round(h * k));
  while (w / 2 >= tw && h / 2 >= th) {
    const c = canvas(Math.ceil(w / 2), Math.ceil(h / 2));
    c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
    src = c; w = c.width; h = c.height;
  }
  const out = canvas(tw, th);
  const x = out.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.drawImage(src, 0, 0, tw, th);
  return out;
}

// Vuelve repetible una textura: mezcla con su copia desplazada medio tile,
// primero en X y luego en Y, con una rampa que oculta la costura central.
function seamless(src) {
  const S = src.width;
  let cur = src;
  for (const axis of ['x', 'y']) {
    const out = canvas(S, S), x = out.getContext('2d');
    const h = S / 2;
    for (const [ox, oy] of axis === 'x' ? [[-h, 0], [h, 0]] : [[0, -h], [0, h]]) x.drawImage(cur, ox, oy);
    const m = canvas(S, S), mx = m.getContext('2d');
    mx.drawImage(cur, 0, 0);
    mx.globalCompositeOperation = 'destination-in';
    const g = axis === 'x' ? mx.createLinearGradient(0, 0, S, 0) : mx.createLinearGradient(0, 0, 0, S);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.3, 'rgba(0,0,0,1)');
    g.addColorStop(0.7, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    mx.fillStyle = g;
    mx.fillRect(0, 0, S, S);
    x.drawImage(m, 0, 0);
    cur = out;
  }
  return cur;
}

// Silueta de un color (parpadeo blanco al impacto, tinte de pigmento, ralentizado). Cacheada.
export function silhouette(s, color) {
  s.sil ||= {};
  let c = s.sil[color];
  if (!c) {
    c = canvas(s.w, s.h);
    const x = c.getContext('2d');
    x.drawImage(s.cv, 0, 0);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = color;
    x.fillRect(0, 0, s.w, s.h);
    s.sil[color] = c;
  }
  return c;
}

// Corta cada frame del atlas en su propio canvas (teñido y silueta por frame, sin desbordes).
const VFX_DRAW = { muzzle: 0.3, impact: 0.36, body: 0.48 };   // escalas de dibujo (projectiles.js → VFX)
async function loadBeamVfx(pr) {
  try {
    const res = await fetch(BASE + 'vfx/beam.json');
    if (!res.ok) throw new Error(res.status);
    const meta = await res.json();
    const out = { muzzle: [], body: [], impact: [] };
    await Promise.all(Object.entries(meta).map(async ([name, m]) => {
      const img = await loadImage(BASE + 'vfx/' + name + '.webp');
      if (!img) throw new Error('falta ' + name);
      // Se reduce una vez a su tamaño real en pantalla (escala de dibujo × zoom máx. × DPR): memoria y 60 FPS
      const k = Math.min(1, VFX_DRAW[name.split('_')[0]] * 1.15 * pr);
      const cv = downscale(img, Math.round(Math.max(m.w, m.h) * k));
      const f = cv.width / m.w;
      const [kind, i] = name.split('_');
      out[kind][+i - 1] = { cv, w: m.w, h: m.h, ax: m.ax, ay: m.ay, band: m.band, f };
    }));
    if (['muzzle', 'body', 'impact'].some((k) => out[k].length !== 2 || out[k].includes(undefined))) throw new Error('incompleto');
    beamVfx = out;
  } catch (e) {
    beamVfx = null;
    if (DEBUG) console.warn('[assets] VFX del Rayo no disponible, se usa el procedural', e);
  }
}

async function loadAtlas(name) {
  const file = ATLAS_FILES[name];
  try {
    const [res, img] = await Promise.all([fetch(BASE + file + '.json'), loadImage(BASE + file + '.webp')]);
    if (!res.ok || !img) throw new Error('atlas no disponible');
    const meta = await res.json();
    const out = {};
    for (const [state, frames] of Object.entries(meta.states)) {
      out[state] = frames.map((f) => {
        const cv = canvas(f.w, f.h);
        cv.getContext('2d').drawImage(img, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h);
        return { cv, w: f.w, h: f.h, aspect: f.w / f.h, ax: f.anchorX, ay: f.anchorY, top: f.top, bw: f.bw };
      });
    }
    const f0 = (out.idle || out.move)?.[0];
    if (!f0) throw new Error('atlas sin frames base');
    let x0 = f0.w, x1 = 0;
    try {
      const d = f0.cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, f0.w, f0.h).data;
      for (let y = 0; y < f0.h; y++) for (let x = 0; x < f0.w; x++) if (d[(y * f0.w + x) * 4 + 3] > 128) { if (x < x0) x0 = x; if (x > x1) x1 = x; }
    } catch { /* noop */ }
    out.refW = x1 > x0 ? x1 - x0 + 1 : f0.bw * 1.1;
    atlases[name] = out;
  } catch (e) {
    atlases[name] = null;
    if (DEBUG) console.warn(`[assets] falta ${file}: se usa el respaldo`, e);
  }
}

// Aspectos integrales: una fila del atlas por aspecto, con los 11 cuadros idle×3 · move×3 · dash×2 ·
// attack · hurt · rainbow (el atlas de Temporada trae además el retrato, cuadro 11). Tres hojas:
//   kromi-costumes-atlas (npm run slice-kromi-costumes), season-costumes-atlas (npm run slice-season) y
//   mythic-forms-atlas (las 6 Formas Míticas, npm run slice-option-a; su rainbow trae la boca medida).
// v1.0 · Opción A: cero tintes, sin máscaras. Se guarda la imagen y cada aspecto se corta en canvases solo la
// primera vez que se dibuja (memoria: un aspecto ≈ 1,5 MB, no quince).
// + los 2 Aspectos de Fundador de la Beta (skins/skin_proto, skins/skin_prisma01 · npm run slice-founder)
// + Kromi Lienzo Cero (skins/skin_lienzo_cero · npm run slice-v1-assets): recompensa secreta de los Sellos del Lienzo
// skins/skin_anomalia: atlas de 11 cuadros de Kromi Anomalía (npm run slice-v1-assets); si aún no existe, Kromi usa su cuerpo base
const COS_SHEETS = ['kromi-costumes-atlas', 'season-costumes-atlas', 'mythic-forms-atlas', 'skins/skin_proto', 'skins/skin_prisma01', 'skins/skin_anomalia'];
let cosSheets = [];   // [{ meta, img, bw }]
const cosCache = {};
async function loadCostumeAtlas(file) {
  try {
    const [res, img] = await Promise.all([fetch(BASE + file + '.json'), loadImage(BASE + file + '.webp')]);
    if (!res.ok || !img) throw new Error('atlas de aspectos no disponible');
    const meta = await res.json();
    // Cada hoja está dibujada a su propia escala: ancho de cuerpo común = el mayor idle 1 de esa hoja
    // (en los demás la capa o la bufanda tapa los costados y achicaría la medida).
    const bw = Math.max(...Object.values(meta.costumes).map((c) => c.idle[0].bw));
    cosSheets.push({ meta, img, bw });
  } catch (e) {
    if (DEBUG) console.warn(`[assets] falta ${file}: esos aspectos usan el Kromi base`, e);
  }
}
// id → { idle, move, dash, attack, hurt, rainbow, bw } | null (sin atlas o aspecto desconocido).
export function costumeAtlas(id) {
  if (id in cosCache) return cosCache[id];
  const sh = cosSheets.find((x) => x.meta.costumes?.[id]);
  if (!sh) return null;
  const out = {};
  for (const [state, frames] of Object.entries(sh.meta.costumes[id])) out[state] = cutFrames(sh.img, frames);
  out.bw = sh.bw;
  return (cosCache[id] = out);
}
// Miniatura de un aspecto (data URL del idle 1, una sola vez) para el Vestidor, la Tienda y el Pase:
// las Formas Míticas no tienen retrato aparte. null si su atlas aún no cargó.
const aspectThumbs = {};
export function aspectThumb(id) {
  if (aspectThumbs[id]) return aspectThumbs[id];
  const f = costumeAtlas(id)?.idle?.[0];
  if (!f) return null;
  try { aspectThumbs[id] = f.cv.toDataURL('image/webp', 0.9); } catch { return null; }
  return aspectThumbs[id];
}
// Un cuadro concreto de un aspecto como data URL (la Bóveda y el cierre de la Beta muestran a Kromi Prisma 01 feliz)
const aspectFrames = {};
export function aspectFrame(id, state = 'idle', i = 0) {
  const k = `${id}:${state}:${i}`;
  if (aspectFrames[k]) return aspectFrames[k];
  const f = costumeAtlas(id)?.[state]?.[i];
  if (!f) return null;
  try { aspectFrames[k] = f.cv.toDataURL('image/webp', 0.92); } catch { return null; }
  return aspectFrames[k];
}
// Imagen de un Aspecto para la UI: retrato dibujado (Épicos/Temporada) o el cuadro idle de su Forma Mítica
export function aspectSrc(id) {
  const C = COSTUMES.find((c) => c.id === id);
  if (id === 'skin_anomalia') return anomaliaPose();   // Kromi Anomalía: pose de victoria (o la vista previa)
  if (C?.mythic || C?.founder) return aspectThumb(id) || '';
  return BASE + portraitFile(id);
}

// kromi-shoot-puff-atlas: cuadro limpio de disparo (cachetes inflados, sin burbuja) del Kromi base y los 8
// disfraces. refBw = ancho de gelatina de la hoja (escala igual que el disfraz). null → cuadro attack del atlas.
let puffSheet = null;
const puffCache = {};
async function loadPuff() {
  try {
    const [res, img] = await Promise.all([fetch(BASE + 'kromi-shoot-puff-atlas.json'), loadImage(BASE + 'kromi-shoot-puff-atlas.webp')]);
    if (!res.ok || !img) throw new Error('kromi-shoot-puff-atlas no disponible');
    puffSheet = { meta: await res.json(), img };
  } catch (e) {
    puffSheet = null;
    if (DEBUG) console.warn('[assets] falta kromi-shoot-puff-atlas: el disparo usa el cuadro attack', e);
  }
}
export function puffFrame(id) {
  if (!puffSheet) return null;
  if (id in puffCache) return puffCache[id];
  const f = puffSheet.meta.puff[id];
  return (puffCache[id] = f ? cutFrames(puffSheet.img, [f], { refBw: puffSheet.meta.refBw })[0] : null);
}

// ======================= v1.0 — atlases nuevos (npm run slice-v1) =======================
// kromi-fluid-atlas: por disfraz (none = Kromi base) los cuadros limpios de la Ulti [inhale, mouth]. Los cuadros
// de cada disfraz se cortan en canvases la primera vez que se dibujan. mouth lleva mx/my: centro de la boca
// abierta relativo al pivote (px del atlas) → ancla exacta del Rayo. (v1.0 · Opción A: el ciclo de movimiento
// fluido se retiró; Kromi vuelve al ciclo clásico ágil de 11 cuadros.)
// gelSide: √(área de gelatina) del idle 1 del Kromi base, para medir los cuadros nuevos igual que siempre.
let fluidSheet = null;
const fluidCache = {};
export let kromiGelSide = 0;
function cutFrames(img, list, extra = {}) {
  return list.map((f) => {
    const cv = canvas(f.w, f.h);
    cv.getContext('2d').drawImage(img, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h);
    const o = { cv, w: f.w, h: f.h, aspect: f.w / f.h, ax: f.anchorX, ay: f.anchorY, top: f.top, bw: f.bw, ...extra };
    if (f.mouthX !== undefined) { o.mx = f.mouthX; o.my = f.mouthY; }
    return o;
  });
}
async function loadFluid() {
  try {
    const [res, img] = await Promise.all([fetch(BASE + 'kromi-fluid-atlas.json'), loadImage(BASE + 'kromi-fluid-atlas.webp')]);
    if (!res.ok || !img) throw new Error('kromi-fluid-atlas no disponible');
    fluidSheet = { meta: await res.json(), img };
  } catch (e) {
    fluidSheet = null;
    if (DEBUG) console.warn('[assets] falta kromi-fluid-atlas: la Ulti usa los cuadros antiguos', e);
  }
}
export const hasFluid = () => !!fluidSheet;
// id de disfraz ('none' = base) → { inhale, mouth, refSide } | null (v1.0 · Opción A: solo la Ulti)
export function fluidAtlas(id) {
  if (!fluidSheet) return null;
  const key = id || 'none';
  if (key in fluidCache) return fluidCache[key];
  const rows = fluidSheet.meta.rows[key];
  if (!rows?.inhale || !rows?.mouth) return (fluidCache[key] = null);
  return (fluidCache[key] = { refSide: fluidSheet.meta.refSide, inhale: cutFrames(fluidSheet.img, rows.inhale), mouth: cutFrames(fluidSheet.img, rows.mouth) });
}
// √(área de gelatina menta) del idle 1 del atlas base (una sola lectura de píxeles al cargar)
function measureGel(f) {
  try {
    const d = f.cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, f.w, f.h).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 128) continue;
      const r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), c = mx - mn;
      if (c <= 40 || 0.299 * r + 0.587 * g + 0.114 * b <= 80) continue;
      // mismo criterio que el recortador (scripts/slice-v1-animations-world3.mjs → isMint): tono 120°–185°
      const h = ((mx === r ? ((g - b) / c) % 6 : mx === g ? (b - r) / c + 2 : (r - g) / c + 4) * 60 + 360) % 360;
      if (h > 120 && h < 185) n++;
    }
    return Math.sqrt(n);
  } catch { return 0; }
}

// sanctuary-npcs-atlas: compañeros del Santuario Vivo con 5 cuadros (breathe, takeoff, hop, wave, celebrate)
export let npcAtlas = null;   // { npc_brush_elder: { breathe: [f], … } } | null
async function loadNpcAtlas() {
  try {
    const [res, img] = await Promise.all([fetch(BASE + 'sanctuary-npcs-atlas.json'), loadImage(BASE + 'sanctuary-npcs-atlas.webp')]);
    if (!res.ok || !img) throw new Error('sanctuary-npcs-atlas no disponible');
    const meta = await res.json(), out = {};
    for (const [id, states] of Object.entries(meta.chars)) {
      out[id] = {};
      for (const [st, list] of Object.entries(states)) out[id][st] = cutFrames(img, list);
    }
    npcAtlas = out;
  } catch (e) {
    npcAtlas = null;
    if (DEBUG) console.warn('[assets] falta sanctuary-npcs-atlas: compañeros estáticos', e);
  }
}

// world3-atlas: los 3 enemigos de la Fortaleza de Obsidiana y Lord Monocromo. Cada personaje queda en
// atlases[id] con el mismo formato que el resto (estado → cuadros, refW) para enemies.js / animator.js.
export const WORLD3_IDS = ['escudero_bisel', 'tejedor_cromatico', 'cazador_relampago', 'lord_monocromo'];
async function loadWorld3() {
  try {
    const [res, img] = await Promise.all([fetch(BASE + 'world3-atlas.json'), loadImage(BASE + 'world3-atlas.webp')]);
    if (!res.ok || !img) throw new Error('world3-atlas no disponible');
    const meta = await res.json();
    for (const [id, ch] of Object.entries(meta.chars)) {
      const out = {};
      for (const [st, list] of Object.entries(ch.states)) out[st] = cutFrames(img, list);
      if (!out.move && out.hover) out.move = out.hover;
      out.refW = out.move[0].bw || out.move[0].w * 0.8;
      atlases[id] = out;
    }
    atlases.centinela = atlases.escudero_bisel;   // el Centinela de Cuarzo Negro es un Escudero gigante
  } catch (e) {
    for (const id of WORLD3_IDS) atlases[id] = null;
    atlases.centinela = null;
    if (DEBUG) console.warn('[assets] falta world3-atlas: el Mundo 3 usa el dibujo procedural', e);
  }
}

// world3-props-atlas (npm run slice-w3-props): Sifón del Vacío, Altar del Prisma Perdido, Barril de Obsidiana
// y el Compañero #5 (Espíritu Prisma). w3Props[id][estado] = cuadro | null → dibujo procedural.
export let w3Props = null;   // { void_siphon: { intact: f, damaged: f, shattered: f }, … } | null
async function loadW3Props() {
  try {
    const [res, img] = await Promise.all([fetch(BASE + 'world3-props-atlas.json'), loadImage(BASE + 'world3-props-atlas.webp')]);
    if (!res.ok || !img) throw new Error('world3-props-atlas no disponible');
    const meta = await res.json(), out = {};
    for (const [id, states] of Object.entries(meta.props)) {
      out[id] = {};
      for (const [st, f] of Object.entries(states)) out[id][st] = cutFrames(img, [f])[0];
    }
    w3Props = out;
  } catch (e) {
    w3Props = null;
    if (DEBUG) console.warn('[assets] falta world3-props-atlas: props del Mundo 3 procedurales', e);
  }
}

// Lienzo Cero (Jefe Secreto v1.0 · npm run slice-lienzo): 24 cuadros 256×256 con el pivote abajo al
// centro (pies en y = 246). Se cargan al entrar al Desafío (no frenan el arranque); si falta alguno, el jefe se
// dibuja con su silueta procedural. lienzoFrames[anim] = [{ cv, w, h }] | null.
export const LIENZO_ANIMS = { idle: 4, sweep: 4, guard: 3, stun: 2, phase_shift: 4, erase: 3, vortex: 4 };
export const LIENZO_PIVOT = { x: 128, y: 246, size: 256 };
export const lienzoFrames = {};
let lienzoP = null;
export function loadLienzoFrames() {
  if (lienzoP) return lienzoP;
  const one = async (anim, i) => {
    const img = await loadImage(`${BASE}bosses/lienzo_cero/${anim}_${String(i + 1).padStart(2, '0')}.webp`);
    if (!img) return null;
    const cv = canvas(img.naturalWidth, img.naturalHeight);
    cv.getContext('2d').drawImage(img, 0, 0);
    return { cv, w: cv.width, h: cv.height };
  };
  lienzoP = Promise.all(Object.entries(LIENZO_ANIMS).map(async ([anim, n]) => {
    const list = await Promise.all(Array.from({ length: n }, (_, i) => one(anim, i)));
    lienzoFrames[anim] = list.every(Boolean) ? list : null;
    if (DEBUG && !lienzoFrames[anim]) console.warn(`[assets] faltan cuadros de Lienzo Cero (${anim}): dibujo procedural`);
  }));
  return lienzoP;
}
// Espectro Espejismo (mini-jefe v1.0 · npm run slice-v1-assets): 12 cuadros 256×256, pivote (128, 246).
// Se cargan al presentarlo (no frenan el arranque); si falta alguno, se dibuja su silueta procedural.
export const ESPECTRO_FRAMES = ['idle_01', 'idle_02', 'vanish_01', 'vanish_02', 'appear_01', 'slash_01', 'slash_02', 'mirage_01', 'burst_01', 'burst_02', 'hurt_01', 'defeat_01'];
export const ESPECTRO_PIVOT = { x: 128, y: 246, size: 256 };
export const espectroFrames = {};
export const ESPECTRO_PORTRAIT = 'enemies/espectro_espejismo/idle_01.webp';
let espectroP = null;
export function loadEspectroFrames() {
  if (espectroP) return espectroP;
  espectroP = Promise.all(ESPECTRO_FRAMES.map(async (name) => {
    const img = await loadImage(`${BASE}enemies/espectro_espejismo/${name}.webp`);
    if (!img) { if (DEBUG) console.warn(`[assets] falta el cuadro ${name} del Espectro Espejismo`); return; }
    const cv = canvas(img.naturalWidth, img.naturalHeight);
    cv.getContext('2d').drawImage(img, 0, 0);
    espectroFrames[name] = { cv, w: cv.width, h: cv.height };
  }));
  return espectroP;
}
// Kromi Anomalía: victory.webp (cuadro 12 de su hoja) en la victoria y las vistas previas; mientras no se recorte
// la hoja, preview.webp. Se comprueba una sola vez al cargar (loadAssets).
export const ANOMALIA_PREVIEW = 'skins/anomalia/preview.webp';
let anomaliaFile = ANOMALIA_PREVIEW;
export const anomaliaPose = () => BASE + anomaliaFile;

export async function loadAssets(pixelRatio) {
  const pr = Math.min(2.5, Math.max(1, pixelRatio));
  const atlasP = Promise.all([...Object.keys(ATLAS_FILES).map(loadAtlas), ...COS_SHEETS.map(loadCostumeAtlas), loadFluid(), loadPuff(), loadNpcAtlas(), loadWorld3(), loadW3Props()]);
  const vfxP = loadBeamVfx(pr);
  loadImage(BASE + ANOMALIA_VICTORY).then((img) => { if (img) anomaliaFile = ANOMALIA_VICTORY; });
  const logoP = loadImage(LOGO_URL).then(async (img) => { try { await img?.decode?.(); } catch { /* noop */ } logoImg = img; });
  floorPr = pr;
  const loaded = await Promise.all(Object.entries(MANIFEST).map(async ([k, f]) => [k, await loadImage(BASE + f)]));
  await logoP;
  await atlasP;
  await vfxP;
  kromiAtlas = atlases.kromi;
  if (kromiAtlas) kromiGelSide = measureGel(kromiAtlas.idle[0]);
  if (DEBUG && !logoImg) console.warn('[assets] falta logo-cartoon.webp: se usa el logo de respaldo');
  for (const [k, img] of loaded) {
    if (!img) {
      sprites[k] = null;
      if (DEBUG) console.warn(`[assets] falta ${MANIFEST[k]}: se usa el dibujo procedural`);
      continue;
    }
    try {
      if (k === 'grass' || k === 'crystalGround') {
        const t = seamless(downscale(img, Math.round(GRASS_TILE_SIZE * Math.min(2, pr))));
        if (k === 'grass') grassTile = t; else crystalTile = t;
        continue;
      }
      if (k === 'stone') {
        stoneTile = downscale(img, Math.round(STONE_TILE_SIZE * Math.min(2, pr)));
        continue;
      }
      const cv = downscale(img, DISPLAY[k] * pr);
      sprites[k] = { cv, w: cv.width, h: cv.height, aspect: cv.width / cv.height, img };
    } catch (e) {
      sprites[k] = null;
      if (DEBUG) console.warn('[assets]', k, e);
    }
  }
}
