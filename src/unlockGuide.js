// Guía de Desbloqueos: la PRIMERA vez que se desbloquea algo importante sale una tarjeta corta
// (ícono de la Guía + ícono del objeto, título, 2 frases y "¡Entendido!"). Se recuerda en
// localStorage "seenUnlockGuides" (aparte del guardado de partida: nunca lo rompe).
// API: unlockGuide.trigger(guideId, customData) — lista para los ganchos de las Partes 2/3
// (mapa, puertas de ruta, Escudo Prismático, barra de Postura).
import { save } from './storage.js';
import { showCard, unlockCardData } from './unlocks.js';
import { ALCH_INFO, REAC_ICON } from './alchemy.js';
import { REAC_IMG, ADV_ICON, NPC_FILES } from './assets.js';
import { NPCS } from './sanctuary.js';
import { TRAILS, COSTUMES } from './data/costumes.js';
import { MASTERY_BONUS, masteryLevelTxt } from './alchemyMastery.js';
import { ALCH_ALL } from './storage.js';

const KEY = 'seenUnlockGuides';
let seen = null;
function load() {
  if (seen) return seen;
  try { seen = new Set(JSON.parse(localStorage.getItem(KEY) || '[]')); } catch { seen = new Set(); }
  return seen;
}
function persist() { try { localStorage.setItem(KEY, JSON.stringify([...load()])); } catch { /* modo privado */ } }

const reac = (k, lead) => () => ({
  tag: '¡NUEVA ALQUIMIA!', title: `¡${ALCH_INFO[k].name.toUpperCase()}!`, img: REAC_IMG[k], imgFb: REAC_ICON[k],
  recipe: ALCH_INFO[k].recipe, txt: lead, extra: ALCH_INFO[k].txt,
});

// Cada guía: data(custom) → datos de tarjeta; also: ids de unlocks.js que ya la cubren (no se repite)
export const GUIDES = {
  reaction_steam: { data: reac('steam', 'Marca a un enemigo con Cian y remátalo con Rojo (o al revés).') },
  reaction_storm: { also: 'storm', data: () => unlockCardData('storm') },
  reaction_solar: { also: 'solar', data: () => unlockCardData('solar') },
  reaction_crystal: { also: 'crystal', data: reac('crystal', 'Marca con Cian y remata con Violeta.') },
  reaction_nova: { also: 'nova', data: reac('nova', 'Marca con Rojo y remata con Violeta.') },
  reaction_acid: { also: 'acid', data: reac('acid', 'Marca con Oro y remata con Esmeralda.') },
  reaction_eclipse: { also: 'eclipse', data: () => unlockCardData('eclipse') },
  color_violet: { also: 'violet', data: () => unlockCardData('violet') },
  color_emerald: { also: 'emerald', data: () => unlockCardData('emerald') },
  first_card: { data: (c = {}) => ({
    tag: 'BENDICIÓN PRISMA', title: '¡TU PRIMERA CARTA!', img: c.img, imgFb: c.icon || 'card',
    txt: `${c.name ? `<b>${c.name}</b> ya trabaja para ti. ` : ''}Tras cada sala eliges 1 de 3 cartas y suben de nivel si repites.`,
    extra: 'Duran toda la incursión: combínalas para armar tu estilo.' }) },
  first_evolution: { data: (c = {}) => ({
    tag: '★ EVOLUCIÓN DORADA ★', title: c.name ? c.name.toUpperCase() : '¡EVOLUCIÓN!', img: c.img, imgFb: 'star',
    txt: 'Al tener una carta a nivel máximo junto a su pareja, puede salir su Evolución Dorada.',
    extra: 'Es mucho más fuerte y queda registrada en el Códice.' }) },
  world_2: { data: () => ({
    tag: '¡NUEVO MUNDO!', title: 'JARDÍN DE CRISTAL', img: ADV_ICON.stage, imgFb: 'gem',
    txt: 'El Mundo 2 ya está abierto en el Mapa de Cromalia: avanza al nodo 2-1 hasta la Reina de Cristal.',
    extra: 'Sus salas te regalan dos colores nuevos: Violeta y Esmeralda.' }) },
  world_3: { data: () => ({
    tag: '¡NUEVO MUNDO!', title: 'FORTALEZA DE OBSIDIANA', img: ADV_ICON.boss, imgFb: 'castle',
    txt: 'El Mundo 3 te espera en el nodo 3-1: Grietas de Ámbar, Sifones del Vacío y Lord Monocromo.',
    extra: 'Rompe los Sifones con Alquimia para cargar el Rayo más rápido.' }) },
  // v1.0 Campaña Parte 2
  world_map_intro: { data: () => ({
    tag: 'MAPA DE CROMALIA', title: '¡TU AVENTURA, NODO A NODO!', img: ADV_ICON.stage, imgFb: 'map',
    txt: 'Avanza etapa por etapa: cada nodo superado abre el siguiente camino.',
    extra: 'Al final de cada mundo te espera su Jefe en el nodo de la corona.' }) },
  route_doors_intro: { data: () => ({
    tag: 'PUERTAS DE RUTA', title: '¡ELIGE TU CAMINO!', img: ADV_ICON.doorAlchemy, imgFb: 'door',
    txt: 'Camina hacia una puerta: Alquimia, Forja, Tesoro o Élite deciden tu próxima sala y su premio.',
    extra: 'Antes del final aparece una sola Puerta Monumental.' }) },
  // v1.0 Campaña Parte 3
  prismatic_shield_unlock: { data: () => ({
    tag: '¡NUEVO PODER!', title: 'ESCUDO PRISMÁTICO', img: ADV_ICON.shield, imgFb: 'shield',
    txt: 'Toca el botón del Escudo (arriba del Dash): una cúpula de 1,5 s bloquea un golpe entero y estalla empujando a los enemigos.',
    extra: 'Además limpia la tinta cercana y detona a los enemigos que ya tengan marca de color. Mejóralo en MEJORAS.' }) },
  active_companion_intro: { data: (c = {}) => ({
    tag: 'COMPAÑERO ACTIVO', title: (c.name || '¡UN AMIGO EN COMBATE!').toUpperCase(), img: c.img || ADV_ICON.guide, imgFb: 'paw',
    txt: 'Equipa 1 compañero tocándolo en el Santuario o desde la tarjeta del Mapa: flotará junto a Kromi y usará su habilidad solo.',
    extra: c.short ? `Su habilidad: ${c.short}.` : 'No recibe daño ni añade botones: solo ayuda.' }) },
  boss_posture_intro: { data: () => ({
    tag: 'DUELO DE JEFE', title: '¡BARRA DE POSTURA!', img: ADV_ICON.boss, imgFb: 'burst',
    txt: 'La barra dorada bajo su vida es su Postura: las Reacciones de Alquimia, el Parry y el Escudo Prismático la rompen rápido.',
    extra: 'Al vaciarla queda ATURDIDO 3 s y recibe +45 % de daño: ¡suelta el Rayo Arcoíris!' }) },
  abyss: { data: () => ({
    tag: '¡NUEVO MODO!', title: 'ABISMO INFINITO', img: ADV_ICON.doorElite, imgFb: 'spiral',
    txt: 'Salas sin fin que se endurecen en cada ciclo. ¿Hasta dónde llegas?',
    extra: 'Tu récord se guarda y sube en el ranking.' }) },
  companion: { data: (c = {}) => ({
    tag: '¡COMPAÑERO RESCATADO!', title: (c.name || 'NUEVO AMIGO').toUpperCase(), img: c.img, imgFb: 'paw',
    txt: 'Ahora vive en tu Santuario y lo verás animado al volver.',
    extra: 'Cada rescate llena de vida y color el Santuario.' }) },
  trails: { data: (c = {}) => ({
    tag: '¡ESTELA DE LUZ!', title: (c.name || 'ESTELA DE LUZ').toUpperCase(), img: ADV_ICON.shield, imgFb: 'sparkle',
    txt: 'Kromi deja un rastro de luz al moverse y destella al hacer Dash.',
    extra: 'Equípala en el VESTIDOR › ESTELAS. Es solo visual.' }) },
  mythic: { data: (c = {}) => ({
    tag: '★ FORMA MÍTICA ★', title: (c.name || 'FORMA MÍTICA').toUpperCase(), img: ADV_ICON.guide, imgFb: 'crown',
    txt: 'Un aspecto legendario con partículas propias que siguen a Kromi.',
    extra: 'Póntelo en el VESTIDOR › ASPECTOS.' }) },
};

// Maestría de Alquimia (Nv. 2 y Nv. 3 de cada Reacción): una tarjeta por subida
for (const k of ALCH_ALL) for (const lv of [2, 3]) {
  GUIDES[`mastery_${k}_${lv}`] = { data: () => ({
    tag: lv === 3 ? '★ MAESTRÍA DE ALQUIMIA ★' : '¡ALQUIMIA NV. 2!', title: `¡${ALCH_INFO[k].name.toUpperCase()} NV. ${lv}!`, img: REAC_IMG[k], imgFb: REAC_ICON[k],
    recipe: ALCH_INFO[k].recipe,
    txt: lv === 3 ? `Dominas esta Reacción: ${masteryLevelTxt(3)}.` : `Ya la detonaste 15 veces: ${masteryLevelTxt(2)}.`,
    extra: lv === 3 ? `Bonus de Maestría: ${MASTERY_BONUS[k].txt}.` : 'Sigue detonándola: a las 45 alcanzas la Maestría (Nv. 3).' }) };
}

export const guideSeen = (id) => load().has(id) || (GUIDES[id]?.also && save.seenUnlocks.includes(GUIDES[id].also));

// Muestra la guía si es la primera vez. force: ignora "ya vista" (vista previa DEV). Devuelve true si salió.
let silent = false;
function trigger(id, custom, force = false) {
  const G = GUIDES[id];
  if (!G || (!force && guideSeen(id))) return false;
  if (silent) { load().add(id); return false; }
  const d = G.data(custom);
  if (!d) return false;
  if (!force) { load().add(id); persist(); }
  showCard({ btn: '¡ENTENDIDO!', ...d, guide: true, onClose: custom?.onClose });
  return true;
}

// Guías ganadas en pleno combate (p. ej. la primera Reacción): esperan a un momento tranquilo
const later = [];
function queueLater(id, custom) { if (!guideSeen(id) && !later.some((l) => l.id === id)) later.push({ id, custom }); }
function flush() { let n = 0; while (later.length) { const l = later.shift(); if (trigger(l.id, l.custom)) n++; } return n; }

// Revisión al abrir el Santuario: mundos, Abismo, compañeros, Estelas y Formas Míticas
// Partidas que ya existían antes de la Guía: lo ya desbloqueado se da por visto (sin avalancha de tarjetas)
function checkLobby() {
  let fresh = false;
  try { fresh = localStorage.getItem(KEY) == null; } catch { /* sin almacenamiento */ }
  if (fresh) { silent = true; lobbyChecks(); silent = false; persist(); return 0; }
  return lobbyChecks();
}
function lobbyChecks() {
  let n = 0;
  if (save.boss && trigger('world_2')) n++;
  if (save.boss && trigger('abyss')) n++;
  if (save.reina && trigger('world_3')) n++;
  const npc = NPCS.find((x) => save.rescued.includes(x.id));
  if (npc && trigger('companion', { name: npc.name, img: NPC_FILES[npc.id] })) n++;
  const tr = TRAILS.find((t) => save.cos.trails.includes(t.id));
  if (tr && trigger('trails', { name: tr.name })) n++;
  const my = COSTUMES.find((c) => c.mythic && save.cos.sets.includes(c.id));
  if (my && trigger('mythic', { name: my.name })) n++;
  return n;
}

// Vista previa DEV: muestra un ejemplo sin marcarlo como visto
function preview(id = 'reaction_steam') { return trigger(id, { name: 'Fresa Glaseada' }, true); }

export const unlockGuide = { trigger: (id, custom) => trigger(id, custom), later: queueLater, flush, pending: () => later.length > 0, checkLobby, preview, seen: guideSeen,
  reset: () => { seen = new Set(); persist(); } };
