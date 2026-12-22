// Bandeja de Regalos de ARKADEN: al entrar al Santuario busca regalos sin reclamar y los muestra en un modal.
// Módulo aislado: main.js solo llama a checkGiftInbox({ ready, onClaimed }).
//
// Nunca se cobra dos veces ni se pierde: primero se marca claimed en la nube (la regla solo lo permite una vez, aunque
// haya dos equipos) y después se acredita. Antes de marcar se anota aquí un «nonce»; si la respuesta se pierde
// a medio camino, la siguiente visita ve claimed + ese mismo nonce y termina de acreditar.
import './ui/giftInbox.css';
import { save, writeSave } from './storage.js';
import { player } from './player.js';
import { costumeById, grantAspect } from './customization.js';
import { GIFT_MAX } from './data/liveops.js';
import { ESSENCE_URL, PROP_IMG, SEASON_IMG, aspectSrc, imgOr } from './assets.js';
import { svgIcon } from './ui/icons.js';
import { sfxDeny, sfxFanfare, sfxTap } from './audio.js';
import { haptic } from './fx.js';
import { MOCK, beta, betaReady } from './firebase/betaShared.js';
import { queueProgressSync } from './firebase/progressSync.js';
import { markGiftVip } from './telemetry.js';

const api = () => (MOCK ? import('./firebase/giftsMock.js') : import('./firebase/giftsService.js'));
const RECHECK = 5 * 60000;
const LEDGER = 'kromi_gifts_v1';   // { uid: { intents: { giftId: nonce }, done: [giftId] } }

let opts = {}, queue = [], shownFor = '', lastAt = 0, checking = false, waitT = 0, root = null;

function ledger(fn) {
  let all;
  try { all = JSON.parse(localStorage.getItem(LEDGER)) || {}; } catch { all = {}; }
  const me = (all[beta.uid] ||= { intents: {}, done: [] });
  if (fn) { fn(me); me.done = me.done.slice(-100); try { localStorage.setItem(LEDGER, JSON.stringify(all)); } catch { /* sin almacenamiento */ } }
  return me;
}
const amount = (g, k) => (Number.isFinite(g[k]) ? Math.max(0, Math.min(GIFT_MAX[k], Math.floor(g[k]))) : 0);
const skinOf = (g) => { const C = typeof g.skin === 'string' && g.skin ? costumeById(g.skin) : null; return C && C.id === g.skin && C.id !== 'none' ? C : null; };

function credit(g) {
  if (ledger().done.includes(g.id)) return;
  const ess = amount(g, 'essence'), skin = skinOf(g);
  save.gems += amount(g, 'gems');
  if (ess) { player.essence += ess; save.essence = player.essence; }
  save.abyssEchoes += amount(g, 'echoes');
  if (g.vip === true && !save.vipNoAds) { save.vipNoAds = true; save.vanity.vip = true; markGiftVip(); }   // sin SKU: no cuenta como compra
  if (skin) grantAspect(skin.id);
  writeSave();
  ledger((m) => { m.done.push(g.id); delete m.intents[g.id]; });
}

// ---------- Llamada única desde el Santuario ----------
// ready(): ¿se puede abrir un modal ahora? · onClaimed(): refrescar los contadores del Santuario
export async function checkGiftInbox(o = {}) {
  opts = o;
  if (!betaReady() || (beta.offline && !MOCK)) return;
  if (shownFor !== beta.uid) { shownFor = beta.uid; queue = []; lastAt = 0; }
  if (!checking && !queue.length && Date.now() - lastAt >= RECHECK) {
    checking = true;
    const uid = beta.uid;
    try {
      const A = await api();
      // Reclamos a medias de una visita anterior
      for (const [id, nonce] of Object.entries(ledger().intents)) {
        const g = await A.getGift(id);
        if (uid !== beta.uid) return;
        if (g?.claimed && g.claimNonce === nonce) { credit(g); opts.onClaimed?.(); queueProgressSync(true); } else ledger((m) => { delete m.intents[id]; });
      }
      const list = await A.listGifts();
      if (uid !== beta.uid) return;
      queue = list;
      lastAt = Date.now();
    } catch { /* sin red o reglas sin publicar: se reintenta en la próxima visita al Santuario */ } finally { checking = false; }
  }
  wait();
}
// Espera a que no haya otra pantalla encima (tarjetas, mapa, recorrido, iris) para no pisar nada
function wait() {
  clearInterval(waitT);
  if (!queue.length) return;
  waitT = setInterval(() => {
    if (!queue.length) { clearInterval(waitT); return; }
    if (document.hidden || opts.ready?.() === false || document.body.classList.contains('modal') || document.getElementById('tourtip')) return;
    clearInterval(waitT);
    show(queue[0]);
  }, 700);
}

// ---------- Modal ----------
const pic = (url, icon) => (url ? imgOr(url, svgIcon(icon)) : svgIcon(icon));
function rewardsHtml(g) {
  const n = (v) => v.toLocaleString('es-MX'), out = [], add = (p, b, s) => out.push(`<li><span class="gi-pic">${p}</span><span><b>${b}</b><small>${s}</small></span></li>`);
  if (amount(g, 'gems')) add(pic(SEASON_IMG.gem, 'gem'), '+' + n(amount(g, 'gems')), 'Gemas Prisma');
  if (amount(g, 'essence')) add(`<img src="${ESSENCE_URL}" alt="">`, '+' + n(amount(g, 'essence')), 'Esencia');
  if (amount(g, 'echoes')) add(pic(PROP_IMG.echo, 'gem'), '+' + n(amount(g, 'echoes')), 'Ecos del Abismo');
  if (g.vip === true) add(pic(PROP_IMG.vip, 'crown'), 'VIP', save.vipNoAds ? 'Ya lo tenías activo' : 'Sin Anuncios');
  const S = skinOf(g);
  if (S) add(aspectSrc(S.id) ? `<img src="${aspectSrc(S.id)}" alt="">` : svgIcon('crown'), S.name, save.cos.sets.includes(S.id) ? 'Ya lo tenías' : 'Aspecto nuevo');
  return out.join('');
}
function build() {
  root = document.createElement('div');
  root.id = 'giftinbox';
  root.className = 'hidden';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-labelledby', 'gi-ttl');
  root.innerHTML = `<div class="gi-card"><h2 id="gi-ttl">¡REGALO DE ARKADEN!</h2><p class="gi-msg"></p><ul class="gi-list"></ul><p class="gi-err" role="alert"></p>
    <div class="gi-acts"><button class="gi-later" type="button">Más tarde</button><button class="gi-go" type="button">RECLAMAR</button></div></div>`;
  document.body.appendChild(root);
  root.addEventListener('pointerdown', (e) => e.stopPropagation());
  root.querySelector('.gi-go').onclick = claim;
  root.querySelector('.gi-later').onclick = () => { if (busy) return; sfxTap(); queue = []; close(); };   // vuelve a salir en una visita posterior
}
let busy = false;
function show(g) {
  if (!root) build();
  root.querySelector('.gi-msg').textContent = String(g.message || '');
  root.querySelector('.gi-list').innerHTML = rewardsHtml(g);
  error('');
  setBusy(false);
  root.classList.remove('hidden');
  document.body.classList.add('modal');
  sfxFanfare();
}
function close() { root.classList.add('hidden'); document.body.classList.remove('modal'); }
function error(t) { const e = root.querySelector('.gi-err'); e.textContent = t; e.hidden = !t; }
function setBusy(on) { busy = on; const b = root.querySelector('.gi-go'); b.disabled = on; b.textContent = on ? 'RECLAMANDO…' : 'RECLAMAR'; }

async function claim() {
  const g = queue[0];
  if (busy || !g) return;
  setBusy(true); error('');
  const nonce = ledger().intents[g.id] || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  ledger((m) => { m.intents[g.id] = nonce; });
  let mine = false;
  try {
    const A = await api();
    try { await A.claimGift(g.id, nonce); mine = true; } catch (e) {
      if (e?.code !== 'permission-denied') throw e;
      const cur = await A.getGift(g.id);   // ¿reclamado antes por este mismo equipo (respuesta perdida) o por otro?
      if (!cur?.claimed) throw e;
      mine = cur.claimNonce === nonce;
    }
  } catch {
    sfxDeny(); setBusy(false);
    error('No pudimos reclamarlo ahora. Tu regalo sigue guardado: revisa tu conexión e inténtalo otra vez.');
    return;
  }
  queue.shift();
  if (!mine) {
    ledger((m) => { delete m.intents[g.id]; });
    sfxDeny(); setBusy(false);
    root.querySelector('.gi-go').disabled = true;
    error('Este regalo ya se reclamó en otro dispositivo.');
    setTimeout(() => { close(); wait(); }, 2200);
    return;
  }
  credit(g);
  sfxFanfare(true); haptic([20, 40, 20, 40, 80]);
  close();
  opts.onClaimed?.();
  queueProgressSync(true);
  wait();
}
