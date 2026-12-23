// Panel de Control Maestro de KROMI (/admin): Resumen, Usuarios, Compras, Opiniones y Regalos.
// Una sola lectura al entrar o al tocar Actualizar (sin escuchas en vivo): todo lo demás se filtra en memoria.
// Todo texto que venga de Firestore pasa por esc().
import './admin.css';
import { MOCK } from '../firebase/betaShared.js';
import { GIFT_MAX, GIFT_MSG_MAX, GIFT_MSG_MIN } from '../data/liveops.js';
import { CATS, ESTADOS, PACKS, SKINS, UNKNOWN_PACK, USER_FILTERS, activeByDay, buildModel, channelName, filterUsers, packOf, sales, salesByDay, skinName } from './adminData.js';
import { drawBars, shortDay } from './adminCharts.js';
import { icon, stars } from './adminIcons.js';
import { clearNews, updateNews } from './adminNews.js';
import { updateIfNew } from './autoUpdate.js';
import { pushApp, pushBlocked, pushDisable, pushEnable, pushHelp, pushOn, pushPossible, pushSync, pushTest } from './adminPush.js';

const api = () => (MOCK ? import('./adminMock.js') : import('./adminService.js'));
const app = document.getElementById('app');
const $ = (s, r = app) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = (n) => Math.round(n).toLocaleString('es-MX');
const mxn = (n) => '$' + nf(n);
const hrs = (sec) => { const h = sec / 3600; return h >= 100 ? nf(h) : h.toLocaleString('es-MX', { maximumFractionDigits: 1 }); };
const fdate = (t) => (t ? new Date(t).toLocaleString('es-MX', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Sin fecha');
const ago = (t) => {
  if (!t) return 'Sin conexión registrada';
  const m = Math.max(0, Math.round((Date.now() - t) / 60000));
  return m < 1 ? 'Hace un momento' : m < 60 ? `Hace ${m} min` : m < 1440 ? `Hace ${Math.round(m / 60)} h` : `Hace ${Math.round(m / 1440)} d`;
};
const handle = (u) => (u?.username ? '@' + esc(u.username) : `<span class="mono">${esc((u?.uid || '').slice(0, 10)) || 'Sin usuario'}</span>`);
const est = (on) => (on ? '<em class="est">~est.</em>' : '');
const chips = (name, list, cur) => `<div class="chips" role="group">${list.map(([id, t]) => `<button type="button" data-act="${name}" data-v="${esc(id)}" aria-pressed="${String(id) === String(cur)}">${esc(t)}</button>`).join('')}</div>`;

const TABS = [['resumen', 'Resumen', 'chart'], ['usuarios', 'Usuarios', 'users'], ['compras', 'Compras', 'bag'], ['opiniones', 'Opiniones', 'chat'], ['regalos', 'Regalos', 'gift']];
const PAGE = 40;
const newGift = () => ({ user: '', uid: '', username: '', gems: '', essence: '', echoes: '', vip: false, skin: '', message: '' });
const S = { me: null, M: null, failed: [], news: [], bell: false, tab: 'resumen', days: 7, measure: 'mxn', uq: '', uf: 'all', un: PAGE, open: new Set(), bn: PAGE, bsku: 'all', fc: 'all', fs: 'all', fe: 'all', gift: newGift(), confirm: false, gn: PAGE };

// ---------- Acceso ----------
function gate(msg = '') {
  app.innerHTML = `<main class="gate"><form class="card"><h1>Panel Maestro</h1><p class="mut">KROMI · solo la cuenta del estudio</p>
    <label>Correo<input name="email" type="email" autocomplete="username" required></label>
    <label>Contraseña<input name="pass" type="password" autocomplete="current-password" required></label>
    <p class="err" role="alert">${esc(msg)}</p><button class="btn main">Entrar</button></form></main>`;
  $('form').onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target, b = $('.btn');
    b.disabled = true; b.textContent = 'Entrando…';
    try { S.me = await (await api()).login(f.email.value, f.pass.value); await load(true); } catch (x) {
      gate(x?.code === 'auth/network-request-failed' ? 'Sin conexión. Revisa tu red.' : x?.code === 'auth/too-many-requests' ? 'Demasiados intentos. Espera unos minutos.' : /^auth\//.test(x?.code || '') ? 'Correo o contraseña incorrectos.' : 'No se pudo entrar. Inténtalo de nuevo.');
    }
  };
}
function apply(raw) { S.failed = raw.failed; S.M = buildModel(raw); S.news = updateNews(S.M, !raw.failed.length); }
// La sesión solo se cierra con el botón Cerrar sesión, o si alguien acaba de entrar con una cuenta que no es la del estudio (fresh)
async function readAll() {
  const a = await api();
  try { return await a.loadAll(); } catch (e) {
    if (e?.code !== 'permission-denied') throw e;
    await a.refresh();
    return a.loadAll();
  }
}
async function load(fresh = false) {
  try {
    apply(await readAll());
  } catch (e) {
    if (fresh && e?.code === 'permission-denied') { S.M = null; await (await api()).logout(); gate('Esta cuenta no es la administradora de KROMI (o su correo no está verificado).'); return; }
    if (S.M) { toast('No se pudo actualizar. Se muestran los datos anteriores.', true); return; }
    app.innerHTML = '<main class="gate"><div class="card"><h1>No se pudieron leer los datos</h1><p class="mut">' + (e?.code === 'permission-denied' ? 'Firestore rechazó la lectura.' : 'Revisa tu conexión.') + ' Tu sesión sigue abierta.</p><button class="btn main" data-act="retry">Reintentar</button><button class="btn" data-act="logout">Cerrar sesión</button></div></main>';
    return;
  }
  shell();
}

// ---------- Marco ----------
function shell() {
  app.innerHTML = `<header class="top"><div><b>KROMI</b><span>Panel Maestro</span></div><div class="top-r"><small>${new Date(S.M.now).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}</small>
      ${pushApp ? `<button class="ibtn" data-act="bell" aria-label="Avisos en el celular">${icon('bell')}</button>` : ''}<button class="ibtn" data-act="reload" aria-label="Actualizar datos">${icon('reload')}</button><button class="ibtn" data-act="logout" aria-label="Cerrar sesión">${icon('out')}</button></div></header>
    <nav class="tabs" aria-label="Secciones">${TABS.map(([id, t, i]) => `<button type="button" data-act="tab" data-v="${id}">${icon(i)}<span>${t}</span></button>`).join('')}</nav>
    <main class="page">${MOCK ? `<p class="note">${icon('warn')}<span><b>Datos de prueba.</b> Usuarios, compras y opiniones son inventados; nada toca Firebase.</span></p>` : ''}
    ${S.failed.length ? `<p class="note bad">${icon('warn')}<span>No se pudo leer: ${esc(S.failed.map((f) => f.name).join(', '))}. ${S.failed.some((f) => f.code === 'permission-denied') ? 'Faltan por publicar las reglas nuevas de firestore.rules.' : 'Toca Actualizar para reintentar.'}</span></p>` : ''}<div id="bell"></div><div id="news"></div><div id="view"></div></main>
    <div class="toast" role="status" hidden></div>`;
  vBell(); vNews();
  view();
}
// Avisos con el panel cerrado: se ofrece solo mientras no estén activos; la campana lo abre siempre
function vBell(msg = '') {
  const on = pushOn(), can = pushPossible() && !pushBlocked();
  $('#bell').innerHTML = !pushApp || !(S.bell || (can && !on)) ? '' : `<section class="card bell"><h2>Avisos en el celular</h2>
    <p class="mut">${esc(msg || (on ? 'Activos: te avisan de cada usuario nuevo y cada compra, aunque el panel esté cerrado.' : pushBlocked() ? 'Bloqueaste los avisos. Permítelos en los ajustes de notificaciones de tu celular y vuelve a abrir el panel.' : can ? 'Entérate de cada usuario nuevo y cada compra, aunque el panel esté cerrado.' : pushHelp()))}</p>
    ${on ? '<div class="acts"><button type="button" class="btn" data-act="pushtest">Enviar prueba</button><button type="button" class="btn" data-act="pushoff">Desactivar</button></div>' : can ? '<div class="acts"><button type="button" class="btn main" data-act="pushon">Activar avisos</button></div>' : ''}</section>`;
}
function vNews() {
  const l = S.news, nu = l.filter((n) => n.type === 'user').length, nb = l.length - nu;
  $('#news').innerHTML = l.length ? `<section class="card news" role="status"><div class="hd"><h2>${[nu && `${nu} ${nu === 1 ? 'usuario nuevo' : 'usuarios nuevos'}`, nb && `${nb} ${nb === 1 ? 'compra nueva' : 'compras nuevas'}`].filter(Boolean).join(' · ')}</h2><button type="button" class="btn" data-act="newsok">Entendido</button></div>
    <ul>${l.slice(0, 5).map((n) => `<li>${icon(n.type === 'user' ? 'users' : 'bag')}<span>${n.type === 'user' ? `${handle(n)} se unió a KROMI` : `${handle(n)} compró <b>${esc(packOf(n.sku).name)}</b>${n.channel ? ` (${esc(channelName(n.channel))})` : ''}`}</span></li>`).join('')}</ul>${l.length > 5 ? `<p class="mut">y ${l.length - 5} más</p>` : ''}</section>` : '';
}
function view() {
  for (const b of app.querySelectorAll('.tabs button')) b.toggleAttribute('aria-current', b.dataset.v === S.tab);
  ({ resumen: vResumen, usuarios: vUsuarios, compras: vCompras, opiniones: vOpiniones, regalos: vRegalos })[S.tab]();
}
let toastT = 0;
function toast(t, bad = false) { const e = $('.toast'); if (!e) return; e.textContent = t; e.classList.toggle('bad', bad); e.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { e.hidden = true; }, 3800); }

// ---------- 1. Resumen ----------
const split = (T) => [T.mxnPlay && `Android ${mxn(T.mxnPlay)}`, T.mxnSim && `Simuladas ${mxn(T.mxnSim)}`, T.mxnNone && `Sin canal ${mxn(T.mxnNone)}`].filter(Boolean).join(' · ') || 'Aún sin compras';
const kpi = (l, v, s = '') => `<div class="kpi"><span>${l}</span><strong>${v}</strong><small>${s}</small></div>`;
function vResumen() {
  const { kpi: K, seats } = S.M;
  $('#view').innerHTML = `<section class="kpis">
      ${kpi('Usuarios totales', nf(K.total))}
      ${kpi('Activos hoy', nf(K.active), 'Últimas 24 h')}
      ${kpi('Jugando ahora', nf(K.live), 'Últimos 7 min')}
      ${kpi('Horas de juego', hrs(K.playSec) + est(K.playEst), 'Todas las cuentas')}
      ${kpi('Compras totales', `${mxn(K.mxn)} <i>est.</i>`, `MXN · ${nf(K.units)} compras · ${split(K)}`)}
      ${kpi('Calificación', K.ratings ? `${K.rating.toFixed(1)} <i>/5</i>` : 'Sin datos', K.ratings === 1 ? '1 opinión' : `${nf(K.ratings)} opiniones`)}
    </section>
    <div class="row">${chips('days', [[7, '7 días'], [30, '30 días']], S.days)}</div>
    <div class="charts">
      <section class="card"><div class="hd"><h2>Compras e ingresos por día</h2>${chips('measure', [['mxn', 'Ingresos'], ['units', 'Unidades']], S.measure)}</div><p class="mut" id="c1s"></p><div class="chart" id="c1"></div><div id="c1l"></div><details class="tbl"><summary>Ver tabla</summary><div id="c1t"></div></details></section>
      <section class="card"><div class="hd"><h2>Jugadores activos por día</h2></div><p class="mut" id="c2s"></p><div class="chart" id="c2"></div><p class="mut small">Los días anteriores al contador de tiempo solo incluyen la última visita de cada jugador.</p><details class="tbl"><summary>Ver tabla</summary><div id="c2t"></div></details></section>
    </div>
    <details class="card seats"><summary>Cupos de la Beta Cerrada ${icon('down')}</summary><p>${nf(seats.onboarded)} de ${nf(seats.total)} cupos con @usuario · ${nf(seats.active)} activos · ${nf(seats.total - seats.active)} desactivados.</p><p class="mut">Los cupos se dan de alta o de baja con <code>npm run seed-beta</code> y <code>npm run tester</code>.</p></details>`;
  charts();
}
function skuBars(T, by) {
  const list = [...PACKS, ...(T.unknown ? [UNKNOWN_PACK] : [])], max = Math.max(1, ...list.map((P) => T.bySku[P.sku][by]));
  return `<ul class="skus">${list.map((P) => { const b = T.bySku[P.sku]; return `<li><span class="k"><i style="background:${P.c}"></i>${esc(P.name)}</span><span class="bar"><i style="width:${(b[by] / max) * 100}%;background:${P.c}"></i></span><b>${P.sku ? mxn(b.mxn) : 'Sin monto'}</b><small>${nf(b.units)} u.</small></li>`; }).join('')}</ul>`;
}
const table = (head, rows) => `<table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
function charts() {
  const { rows, total } = salesByDay(S.M, S.days), by = S.measure, fmt = by === 'mxn' ? mxn : nf;
  const undated = S.M.buys.filter((b) => !b.at).length, series = [...PACKS, UNKNOWN_PACK];
  $('#c1s').textContent = `${mxn(total.mxn)} MXN est. en ${nf(total.units)} ${total.units === 1 ? 'compra' : 'compras'} · ${split(total)}${undated ? ` · ${nf(undated)} sin fecha fuera de la gráfica` : ''}`;
  drawBars($('#c1'), {
    label: `${by === 'mxn' ? 'Ingresos estimados en MXN' : 'Unidades vendidas'} por día y paquete, últimos ${S.days} días`, fmt,
    rows: rows.map((r) => ({ day: r.day, parts: series.map((P) => ({ c: P.c, v: r.by[P.sku]?.[by] || 0 })) })),
    tip: (i) => [...series.filter((P) => rows[i].by[P.sku]).map((P) => ({ c: P.c, k: P.name, v: `${P.sku ? mxn(rows[i].by[P.sku].mxn) : 'Sin monto'} · ${rows[i].by[P.sku].units} u.` })), { k: 'Total', v: `${mxn(rows[i].mxn)} · ${rows[i].units} u.` }],
  });
  $('#c1l').innerHTML = skuBars(total, by);
  $('#c1t').innerHTML = table(['Día', ...PACKS.map((P) => esc(P.name)), 'Total'], [...rows].reverse().map((r) => [shortDay(r.day), ...PACKS.map((P) => (r.by[P.sku] ? `${mxn(r.by[P.sku].mxn)} (${r.by[P.sku].units})` : '0')), `${mxn(r.mxn)} (${r.units})`]));
  const act = activeByDay(S.M, S.days), peak = act.reduce((a, b) => (b.users > a.users ? b : a));
  $('#c2s').textContent = peak.users ? `Promedio ${(act.reduce((s, r) => s + r.users, 0) / act.length).toFixed(1)} al día · máximo ${peak.users} el ${shortDay(peak.day)}` : 'Sin actividad en este periodo';
  drawBars($('#c2'), { label: `Jugadores activos por día, últimos ${S.days} días`, fmt: nf, rows: act.map((r) => ({ day: r.day, parts: [{ c: '#3987e5', v: r.users }] })), tip: (i) => [{ k: 'Jugadores', v: nf(act[i].users) }, { k: 'Horas medidas', v: hrs(act[i].sec) }] });
  $('#c2t').innerHTML = table(['Día', 'Jugadores', 'Horas medidas'], [...act].reverse().map((r) => [shortDay(r.day), nf(r.users), hrs(r.sec)]));
}

// ---------- 2. Usuarios ----------
function vUsuarios() {
  $('#view').innerHTML = `<label class="search">${icon('search')}<input id="uq" type="search" placeholder="Buscar @usuario, correo o uid" aria-label="Buscar usuario" autocapitalize="off" autocorrect="off" spellcheck="false" value="${esc(S.uq)}"></label>
    ${chips('uf', USER_FILTERS, S.uf)}<div id="ulist"></div>`;
  $('#uq').oninput = (e) => { S.uq = e.target.value; S.un = PAGE; uList(); };
  uList();
}
const live = (u) => (u.live ? '<span class="pill on">En vivo</span>' : u.active ? '<span class="pill">Hoy</span>' : '');
function uList() {
  const l = filterUsers(S.M, S.uq, S.uf);
  $('#ulist').innerHTML = `<p class="mut count">${nf(l.length)} ${l.length === 1 ? 'usuario' : 'usuarios'}</p>` + (l.length ? l.slice(0, S.un).map((u, i) => {
    const open = S.open.has(u.uid);
    return `<article class="user ${open ? 'open' : ''}"><button type="button" class="uh" data-act="user" data-v="${esc(u.uid)}" aria-expanded="${open}">
        ${S.uf === 'abyss' ? `<span class="pos">${i + 1}</span>` : ''}<span class="un"><b>${handle(u)}</b><small>${ago(u.lastAt)}</small></span>
        <span class="tags">${live(u)}${u.vip ? '<span class="pill gold">VIP</span>' : ''}${u.founder ? '<span class="pill">Fundador</span>' : ''}</span>
        <span class="um">${S.uf === 'abyss' ? `Oleada ${nf(u.abyss)}` : `${hrs(u.playSec)} h${est(u.playEst)}`}</span>${icon('down')}</button>${open ? uCard(u) : ''}</article>`;
  }).join('') : '<p class="empty">Nadie coincide con esa búsqueda.</p>') + more(l.length, S.un, 'moreu');
}
const more = (n, shown, act) => (n > shown ? `<button type="button" class="btn wide" data-act="${act}">Mostrar más (${nf(n - shown)})</button>` : '');
const dl = (rows) => `<dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
function uCard(u) {
  return `<div class="ub">${dl([
    ['Estado', u.live ? 'Jugando ahora' : u.active ? 'Activo hoy' : 'Desconectado'],
    ['Última actividad', u.lastAt ? fdate(u.lastAt) : 'Sin progreso en la nube'],
    ['Horas de juego', `${hrs(u.playSec)} h${est(u.playEst)}`],
    ['XP', `${nf(u.xp)}${u.level ? ` · Nivel ${nf(u.level)}` : ''}`],
    ['Récord del Abismo', u.abyss ? `Oleada ${nf(u.abyss)}` : 'Sin récord'],
    ['Jefes derrotados', `${nf(u.bossKills)}${u.bosses.length ? ` · ${esc(u.bosses.join(', '))}` : ''}`],
    ['Plataforma', esc(u.platform) || 'Sin dato'], ['Versión', esc(u.version) || 'Sin dato'],
    ['Correo', esc(u.email) || 'Sin dato'], ['UID', `<span class="mono">${esc(u.uid)}</span>`],
  ])}<h3>Paquetes comprados</h3>${u.buys.length ? `<ul class="plain">${u.buys.map((b) => `<li><span>${esc(packOf(b.sku).name)}</span><small>${channelName(b.channel)} · ${fdate(b.at)}</small></li>`).join('')}</ul>` : `<p class="mut">${u.vipGift ? 'Ninguno. Su VIP fue un regalo.' : 'Ninguno.'}</p>`}
    <button type="button" class="btn main" data-act="giftTo" data-v="${esc(u.uid)}">${icon('gift')}Enviar recompensa</button></div>`;
}

// ---------- 3. Compras ----------
function vCompras() {
  const T = sales(S.M.buys);
  $('#view').innerHTML = `<section class="kpis three">${kpi('Ingreso estimado', `${mxn(T.mxn)} <i>MXN</i>`, split(T))}${kpi('Unidades vendidas', nf(T.units))}${kpi('Compradores', nf(new Set(S.M.buys.map((b) => b.uid)).size))}</section>
    <section class="card"><h2>Por paquete</h2>${skuBars(T, 'mxn')}<p class="mut small">Montos con el precio de lista de la Tienda, sin comisiones ni impuestos. Las simuladas no cobraron dinero. Lo cobrado de verdad está en Google Play Console.</p>
    ${T.unknown ? `<p class="mut small">${nf(T.unknown)} de Android sin identificar: el juego guardó el recibo de Google Play sin el nombre del paquete, por eso no suman ingreso.</p>` : ''}</section>
    <section class="card"><h2>Compras recientes</h2>${chips('bsku', [['all', 'Todas'], ...PACKS.map((P) => [P.sku, P.name.replace(/ \(.*/, '')])], S.bsku)}<div id="blist"></div></section>`;
  bList();
}
function bList() {
  const l = S.M.buys.filter((b) => S.bsku === 'all' || b.sku === S.bsku);
  $('#blist').innerHTML = l.length ? `<ul class="buys">${l.slice(0, S.bn).map((b) => { const P = packOf(b.sku); return `<li><i style="background:${P.c}"></i><button type="button" class="link" data-act="goUser" data-v="${esc(b.uid)}">${handle(b)}</button><span class="p">${esc(P.name)}</span><b>${P.sku ? mxn(P.mxn) : 'Sin monto'}</b><small>${channelName(b.channel)}</small><small class="d">${fdate(b.at)}</small></li>`; }).join('')}</ul>${more(l.length, S.bn, 'moreb')}` : '<p class="empty">Aún no hay compras de este tipo.</p>';
}

// ---------- 4. Opiniones ----------
function vOpiniones() {
  const l = S.M.feedback.filter((f) => (S.fc === 'all' || f.cat === S.fc) && (S.fs === 'all' || f.rating === +S.fs) && (S.fe === 'all' || f.estado === S.fe));
  $('#view').innerHTML = `<div class="filters">${chips('fc', [['all', 'Todo'], ...Object.entries(CATS)], S.fc)}${chips('fe', [['all', 'Cualquier estado'], ...Object.entries(ESTADOS)], S.fe)}${chips('fs', [['all', 'Todas las estrellas'], ...[1, 2, 3, 4, 5].map((n) => [n, n === 1 ? '1 estrella' : `${n} estrellas`])], S.fs)}</div>
    <p class="mut count">${nf(l.length)} de ${nf(S.M.feedback.length)} mensajes</p>
    ${l.map((f) => `<article class="card fb"><div class="hd"><span class="tags"><span class="pill">${esc(CATS[f.cat] || f.cat)}</span><span class="pill st-${f.estado}">${ESTADOS[f.estado]}</span></span>${stars(f.rating)}</div>
      <p class="msg">${esc(f.text)}</p><p class="mut small"><button type="button" class="link" data-act="goUser" data-v="${esc(f.uid)}">${handle(f)}</button> · ${esc(f.ctx)} · ${fdate(f.at)} · v${esc(f.version)} · ${esc(f.platform.split(' · ').slice(0, 2).join(' · '))}</p>
      <div class="acts">${Object.keys(ESTADOS).filter((k) => k !== f.estado).map((k) => `<button type="button" class="btn" data-act="estado" data-v="${esc(f.id)}" data-e="${k}">${{ nuevo: 'Volver a Nuevo', revision: 'Marcar revisado', resuelto: 'Marcar resuelto' }[k]}</button>`).join('')}
      <button type="button" class="btn main" data-act="compensar" data-v="${esc(f.id)}">${icon('gift')}Compensar usuario</button></div></article>`).join('') || '<p class="empty">No hay mensajes con esos filtros.</p>'}`;
}

// ---------- 5. Regalos ----------
const MOTIVOS = ['Premio de campaña ARKADEN', 'Compensación por reporte de bug', 'Gracias por jugar KROMI'];
function rewardsOf(g) {
  return [g.gems && `${nf(g.gems)} Gemas`, g.essence && `${nf(g.essence)} Esencia`, g.echoes && `${nf(g.echoes)} Ecos del Abismo`, g.vip && 'VIP Sin Anuncios', g.skin && `Aspecto ${skinName(g.skin)}`].filter(Boolean).join(' + ');
}
function vRegalos() {
  const G = S.gift, num = (k, t) => `<label>${t}<input name="${k}" type="number" inputmode="numeric" min="0" max="${GIFT_MAX[k]}" step="1" placeholder="0" value="${esc(G[k])}"><small>Máx. ${nf(GIFT_MAX[k])}</small></label>`;
  $('#view').innerHTML = `<section class="card"><h2>Enviar recompensa</h2><form id="gf" novalidate autocomplete="off">
      <label>Para<input name="user" list="ulst" placeholder="@usuario o uid" autocapitalize="off" autocorrect="off" spellcheck="false" value="${esc(G.user)}"></label>
      <datalist id="ulst">${S.M.users.filter((u) => u.username).slice(0, 500).map((u) => `<option value="@${esc(u.username)}">`).join('')}</datalist>
      <div class="g3">${num('gems', 'Gemas')}${num('essence', 'Esencia')}${num('echoes', 'Ecos del Abismo')}</div>
      <label>Desbloquear aspecto<select name="skin"><option value="">Ninguno</option>${SKINS.map((s) => `<option value="${s.id}" ${s.id === G.skin ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
      <label class="chk"><input type="checkbox" name="vip" ${G.vip ? 'checked' : ''}><span>Activar VIP Sin Anuncios</span></label>
      <label>Mensaje para el jugador<textarea name="message" rows="2" maxlength="${GIFT_MSG_MAX}">${esc(G.message)}</textarea></label>
      ${chips('motivo', MOTIVOS.map((m) => [m, m]), G.message)}
      <p class="err" role="alert"></p><div id="gsend"></div></form></section>
    <section class="card"><h2>Historial</h2><div id="glist"></div></section>`;
  const f = $('#gf');
  f.oninput = () => { for (const k of ['user', 'gems', 'essence', 'echoes', 'skin', 'message']) G[k] = f[k].value; G.vip = f.vip.checked; if (S.confirm) { S.confirm = false; gSend(); } $('#gf .err').textContent = ''; for (const b of f.querySelectorAll('[data-act=motivo]')) b.setAttribute('aria-pressed', String(b.dataset.v === G.message)); };
  f.onsubmit = (e) => { e.preventDefault(); if (!S.confirm) review(); };
  gSend(); gList();
}
function gSend() {
  const c = S.confirm;
  $('#gsend').innerHTML = c ? `<div class="confirm"><p>Enviar <b>${esc(rewardsOf(c))}</b> a <b>${handle(c)}</b>. Un regalo enviado no se puede retirar.</p><div class="acts"><button type="button" class="btn" data-act="gcancel">Cancelar</button><button type="button" class="btn main" data-act="gsend">${icon('check')}Confirmar envío</button></div></div>`
    : `<button class="btn main">${icon('gift')}Revisar envío</button>`;
}
async function review() {
  const G = S.gift, err = (t) => { $('#gf .err').textContent = t; }, q = G.user.trim().replace(/^@/, '');
  err('');
  if (!q) return err('Escribe el @usuario o uid del jugador.');
  const g = { vip: G.vip, skin: G.skin, message: G.message.trim() };
  for (const [k, t] of [['gems', 'Gemas'], ['essence', 'Esencia'], ['echoes', 'Ecos']]) {
    g[k] = G[k] === '' ? 0 : Number(G[k]);
    if ($('#gf')[k].validity.badInput || !Number.isInteger(g[k]) || g[k] < 0 || g[k] > GIFT_MAX[k]) return err(`${t}: escribe un número entero entre 0 y ${nf(GIFT_MAX[k])}.`);
  }
  if (!g.gems && !g.essence && !g.echoes && !g.vip && !g.skin) return err('Elige al menos una recompensa.');
  if (g.message.length < GIFT_MSG_MIN) return err('Escribe el mensaje que verá el jugador.');
  let u = S.M.byUid.get(q) || S.M.users.find((x) => x.username.toLowerCase() === q.toLowerCase());
  if (!u && /^\w{3,16}$/.test(q)) { try { u = await (await api()).findUser(q); } catch { return err('No se pudo buscar al jugador. Revisa tu conexión.'); } }
  if (!u) return err('No existe ningún jugador con ese @usuario o uid.');
  if (S.tab !== 'regalos') return undefined;
  S.confirm = { ...g, uid: u.uid, username: u.username || '' };
  gSend();
  $('[data-act="gsend"]').focus();
  return undefined;
}
let sending = false;
async function doSend(b) {
  if (sending || !S.confirm) return;
  sending = true; b.disabled = true; b.textContent = 'Enviando…';
  const g = S.confirm;
  try {
    const id = await (await api()).sendGift(g);
    S.M.gifts.unshift({ ...g, id, claimed: false, sentBy: S.me?.uid || '', at: Date.now(), claimedMs: 0 });
    S.gift = newGift(); S.confirm = false;
    if (S.tab === 'regalos') vRegalos();
    toast(`Regalo enviado a ${g.username ? '@' + g.username : g.uid}.`);
  } catch (e) {
    S.confirm = false;
    if (S.tab === 'regalos') { gSend(); $('#gf .err').textContent = e?.code === 'permission-denied' ? 'Firestore rechazó el regalo. ¿Ya publicaste las reglas nuevas?' : 'No se confirmó el envío. Toca Actualizar y revisa el historial antes de repetirlo.'; }
  }
  sending = false;
}
function gList() {
  const l = S.M.gifts, pend = l.filter((g) => !g.claimed).length;
  $('#glist').innerHTML = l.length ? `<p class="mut count">${nf(l.length)} enviados · ${nf(pend)} pendientes</p><ul class="gifts">${l.slice(0, S.gn).map((g) => `<li><div><b>${handle(g)}</b><span class="pill ${g.claimed ? 'ok' : 'gold'}">${g.claimed ? 'Reclamado' : 'Pendiente'}</span></div><p>${esc(rewardsOf(g))}</p><p class="mut">${esc(g.message)}</p><small>Enviado ${fdate(g.at)}${g.claimed && g.claimedMs ? ` · Reclamado ${fdate(g.claimedMs)}` : ''} · por <span class="mono">${esc(String(g.sentBy || '').slice(0, 8))}</span></small></li>`).join('')}</ul>${more(l.length, S.gn, 'moreg')}` : '<p class="empty">Todavía no has enviado regalos.</p>';
}
function openGift(u, message = '') { S.gift = { ...newGift(), user: u.username ? '@' + u.username : u.uid, message }; S.confirm = false; go('regalos'); }
function go(tab) { S.tab = tab; S.confirm = false; view(); scrollTo(0, 0); }

// ---------- Acciones (delegadas) ----------
const ACT = {
  tab: (v) => go(v),
  bell: () => { S.bell = !S.bell; vBell(); scrollTo(0, 0); },
  pushon: async (_, b) => {
    b.disabled = true; S.bell = true;
    try { vBell(await pushEnable(async () => (await api()).idToken()) ? '' : 'No se concedió el permiso para avisos.'); } catch { vBell('No se pudo conectar con el servidor de avisos. Inténtalo de nuevo.'); }
  },
  pushoff: async (_, b) => { b.disabled = true; await pushDisable().catch(() => {}); S.bell = true; vBell('Avisos desactivados en este dispositivo.'); },
  pushtest: async (_, b) => { b.disabled = true; try { await pushTest(); toast('Enviado: en unos segundos te llega el aviso.'); } catch { toast('No se pudo enviar la prueba.', true); } b.disabled = false; },
  retry: () => load(), newsok: () => { clearNews(); S.news = []; vNews(); },
  reload: async (_, b) => { b.disabled = true; b.classList.add('spin'); const y = scrollY; await load(); scrollTo(0, y); },
  logout: async () => { await pushDisable().catch(() => {}); await (await api()).logout(); S.M = null; S.me = null; gate(); },
  days: (v) => { S.days = +v; vResumen(); }, measure: (v) => { S.measure = v; vResumen(); },
  uf: (v) => { S.uf = v; S.un = PAGE; vUsuarios(); },
  user: (v) => { if (!S.open.delete(v)) S.open.add(v); uList(); },
  moreu: () => { S.un += PAGE; uList(); }, moreb: () => { S.bn += PAGE; bList(); }, moreg: () => { S.gn += PAGE; gList(); },
  giftTo: (v) => openGift(S.M.byUid.get(v)),
  goUser: (v) => { if (!S.M.byUid.has(v)) { toast('Ese jugador ya no está en el directorio.', true); return; } S.uq = v; S.uf = 'all'; S.open.add(v); go('usuarios'); },
  bsku: (v) => { S.bsku = v; S.bn = PAGE; vCompras(); },
  fc: (v) => { S.fc = v; vOpiniones(); }, fs: (v) => { S.fs = v; vOpiniones(); }, fe: (v) => { S.fe = v; vOpiniones(); },
  estado: async (v, b) => {
    const f = S.M.feedback.find((x) => x.id === v), e = b.dataset.e;
    b.disabled = true;
    try { await (await api()).setFeedbackStatus(v, e); f.estado = e; toast(`Guardado: ${ESTADOS[e]}.`); if (S.tab === 'opiniones') vOpiniones(); } catch (x) {
      b.disabled = false; toast(x?.code === 'permission-denied' ? 'Firestore rechazó el cambio. ¿Ya publicaste las reglas nuevas?' : 'No se pudo guardar. Inténtalo de nuevo.', true);
    }
  },
  compensar: (v) => { const f = S.M.feedback.find((x) => x.id === v); openGift(f, f.cat === 'bug' ? MOTIVOS[1] : MOTIVOS[2]); },
  motivo: (v) => { S.gift.message = v; S.confirm = false; vRegalos(); },
  gcancel: () => { S.confirm = false; gSend(); },
  gsend: (_, b) => doSend(b),
};
app.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) ACT[b.dataset.act]?.(b.dataset.v, b); });

// ---------- Al día sin tocar nada ----------
// Con el panel visible: datos cada 5 min y al volver a la app. Nunca interrumpe si se está escribiendo o armando un regalo.
const EVERY = 300000, BACK = 60000;
let lastRead = Date.now(), reading = false;
const busy = () => S.tab === 'regalos' || !!document.activeElement?.matches?.('input, textarea, select') || (!S.M && [...app.querySelectorAll('input')].some((i) => i.value));
async function keepFresh(gap) {
  if (document.hidden || reading || Date.now() - lastRead < gap) return;
  reading = true; lastRead = Date.now();
  try {
    if (await updateIfNew(busy) || !S.M || busy()) return;
    const raw = await readAll();
    if (!S.M || busy() || document.hidden) return;
    const y = scrollY;
    apply(raw); shell(); scrollTo(0, y);
  } catch { /* sin red: siguen los datos anteriores */ } finally { reading = false; }
}
// Tocar un aviso abre su pestaña
const toTab = (t) => { if (!TABS.some(([id]) => id === t)) return; S.tab = t; if (S.M) { view(); scrollTo(0, 0); lastRead = 0; keepFresh(0); } };
if (pushApp) {
  toTab(new URLSearchParams(location.search).get('tab'));
  if (location.search) history.replaceState(null, '', location.pathname);
  navigator.serviceWorker?.addEventListener('message', (e) => toTab(e.data?.tab));
}
setInterval(() => keepFresh(EVERY), 30000);
document.addEventListener('visibilitychange', () => keepFresh(BACK));

(async () => {
  app.innerHTML = '<main class="gate"><p class="mut">Cargando…</p></main>';
  try { S.me = await (await api()).restore(); } catch (e) {
    if (e?.code === 'kromi/not-configured') { app.innerHTML = '<main class="gate"><div class="card"><h1>Falta configurar Firebase</h1><p class="mut">Agrega las claves VITE_FIREBASE_* en .env.local, o abre <code>/admin?betaMock</code> con <code>npm run dev</code> para ver el panel con datos de prueba.</p></div></main>'; return; }
  }
  if (S.me) await load(); else gate();
  if (S.me && pushOn()) try { await pushSync(await (await api()).idToken()); } catch { /* se renueva al abrir otra vez */ }
})();
