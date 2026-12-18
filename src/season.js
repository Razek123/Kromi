// Pestaña TEMPORADA del Santuario (Pase de Batalla). Hoja panorámica a 2 columnas:
//   izquierda: encabezado de la temporada, nivel y barra de XP, Pase Premium (Gemas) y vista previa de
//              Astro Prisma, Campeón Arkaden y el Aspecto Mítico Galaxia Cósmica;
//   derecha:   pista horizontal deslizable con los 25 niveles (carril Gratis arriba, Premium abajo) y
//              botón "Reclamar" en cada recompensa lista, con efecto festivo.
// Todo sale de data/seasons.js: una temporada nueva no toca este archivo.
import { svgIcon } from './ui/icons.js';
import { save } from './storage.js';
import { CURRENT_SEASON as S, SEASON_BOOST } from './data/seasons.js';
import { seasonLevel, rewardsAt, isClaimed, canClaim, claimLevel, claimAll, claimableCount, activatePremium, ensureSeason } from './seasonpass.js';
import { ESSENCE_URL, imgOr, SEASON_IMG, aspectSrc } from './assets.js';
import { costumeById, trailById } from './customization.js';
import { trailIcon } from './data/costumes.js';
import { sfxTap, sfxFanfare, sfxDeny } from './audio.js';
import { haptic } from './fx.js';
import { showToast } from './hud.js';
import { RAINBOW } from './config.js';

let el = null, o = null, sure = false;
const GEM = (cls = '') => imgOr('season/gem_pack_1.webp', svgIcon('gem'), cls);

export function buildSeasonSheet(parent, opts) {
  o = opts;
  el = document.createElement('div');
  el.className = 'sheet candy season hidden';
  el.innerHTML = `
    <div class="sh-head">
      <span class="s-shield">${imgOr(SEASON_IMG.shield, svgIcon('shield'))}</span>
      <b class="toon-text">TEMPORADA ${S.number}</b><span class="s-sub">${S.title.split(': ')[1] || ''}</span>
      <span class="s-lvl">Nivel <b>0</b> / ${S.maxLevel}</span>
      <button class="s-all candy hidden" type="button"><span>RECLAMAR TODO</span></button>
      <button class="gbal candy" type="button" aria-label="Gemas Prisma">${GEM()}<b>0</b></button>
      <button class="x candy" type="button" aria-label="Cerrar">✕</button>
    </div>
    <div class="s-cols">
      <div class="s-info">
        <div class="s-lv"><span class="s-badge"><small>NV</small><b>0</b></span>
          <span class="s-xp"><small>NIVEL DE TEMPORADA</small><span class="s-bar"><i></i></span><em></em></span></div>
        <button class="s-prem btn-big candy" type="button">${imgOr(SEASON_IMG.vip, svgIcon('ticket'))}<span></span></button>
        <div class="s-prev">
          <div class="pv" data-id="astro"><img src="${aspectSrc('astro')}" alt="" onerror="this.remove()"><b>Astro Prisma</b><small>Premium · Nv 8</small></div>
          <div class="pv" data-id="arkaden"><img src="${aspectSrc('arkaden')}" alt="" onerror="this.remove()"><b>Campeón Arkaden</b><small>Premium · Nv 18</small></div>
          <div class="pv myth" data-id="galaxia_cosmica"><img class="gx" alt=""><b>Galaxia Cósmica</b><small>Mítico · Nv 25</small></div>
        </div>
      </div>
      <div class="s-trackwrap">
        <div class="s-lanes"><span class="ln free">GRATIS</span><span class="ln prem">PREMIUM ★</span></div>
        <div class="s-trackbox">
          <div class="s-track scroll"></div>
          <button class="s-arr l candy" type="button" aria-label="Niveles anteriores">${svgIcon('chevL')}</button>
          <button class="s-arr r candy" type="button" aria-label="Niveles siguientes">${svgIcon('chevR')}</button>
          <div class="s-tip hidden" role="status"></div>
        </div>
      </div>
    </div>`;
  parent.appendChild(el);
  el.querySelector('.x').onclick = () => { sfxTap(); o.close(); };
  el.querySelector('.gbal').onclick = () => { sfxTap(); o.openGems(); };
  el.querySelector('.s-prem').onclick = premium;
  el.querySelector('.s-all').onclick = (e) => {
    const got = claimAll(o.player);
    if (!got.length) return;
    party(e.currentTarget, 26);
    showToast('¡RECOMPENSAS DE TEMPORADA!', summary(got), 3);
    after();
  };
  for (const pv of el.querySelectorAll('.pv')) pv.onclick = () => { sfxTap(); o.preview(pv.dataset.id); };
  const T = el.querySelector('.s-track');
  dragScroll(T);
  // Flechas rápidas: ~4 niveles por toque, con desplazamiento suave
  const step = () => Math.max(1, Math.round(T.clientWidth * 0.8));
  el.querySelector('.s-arr.l').onclick = () => { sfxTap(); hideTip(); T.scrollBy({ left: -step(), behavior: 'smooth' }); };
  el.querySelector('.s-arr.r').onclick = () => { sfxTap(); hideTip(); T.scrollBy({ left: step(), behavior: 'smooth' }); };
  T.addEventListener('scroll', paintArrows, { passive: true });
  // Vista previa al tocar una recompensa (no el botón RECLAMAR)
  T.addEventListener('click', (e) => {
    if (e.target.closest('.claim')) return;
    const c = e.target.closest('.cell');
    if (c) { sfxTap(); showTip(c); }
  });
  el.querySelector('.s-tip').onclick = hideTip;
  return el;
}

export const seasonSheet = () => el;

// ---------- Íconos de recompensa ----------
function rewardHtml(r) {
  switch (r.t) {
    case 'ess': return `<span class="rw"><img src="${ESSENCE_URL}" alt=""><b>${r.n}</b></span>`;
    case 'chest': return `<span class="rw">${imgOr(SEASON_IMG.chest, svgIcon('chest'))}<b>${r.n}</b></span>`;
    case 'gems': return `<span class="rw gem">${GEM()}<b>${r.n}</b></span>`;
    case 'set': { const C = costumeById(r.id), src = aspectSrc(r.id); return `<span class="rw big">${src ? `<img src="${src}" alt="" onerror="this.remove()">` : ''}<b>${C.name}</b></span>`; }
    case 'vip': return `<span class="rw big">${imgOr(SEASON_IMG.vip, svgIcon('ticket'))}<b>VIP + Marco</b></span>`;
    case 'boost': return `<span class="rw big"><i class="boost">+${Math.round(SEASON_BOOST * 100)}%</i><b>XP Temporada</b></span>`;
    case 'crown': return `<span class="rw big">${imgOr(SEASON_IMG.crown, svgIcon('crown'))}<b>Corona</b></span>`;
    case 'trail': { const T = trailById(r.id); return `<span class="rw big">${imgOr(trailIcon(r.id), '<i class="trail"></i>')}<b>${T?.name || 'Estela'}</b></span>`; }
    default: return '';
  }
}
// Nombre y descripción de cada recompensa (vista previa)
function rewardInfo(r) {
  switch (r.t) {
    case 'ess': return [`${r.n} Esencia`, 'Esencia Cromática para Mejoras, Alquimia y el Vestidor.'];
    case 'chest': return ['Cofre de Temporada', `Se abre al reclamarlo: unas ${r.n} de Esencia (con bonificaciones de tu disfraz).`];
    case 'gems': return [`${r.n} Gemas Prisma`, 'Moneda premium: activa el Pase Premium o úsala en la Tienda Prisma.'];
    case 'set': { const C = costumeById(r.id); return [`${C.mythic ? 'Aspecto Mítico' : 'Aspecto'} ${C.name}`, `${C.mythic ? 'Forma Mítica exclusiva del Pase' : 'Atuendo exclusivo de Temporada'}. Ventaja: ${C.perkTxt}.`]; }
    case 'vip': return ['Insignia VIP + Marco Dorado', 'Marco dorado en tu perfil y en tu Tarjeta de Run.'];
    case 'boost': return [`+${Math.round(SEASON_BOOST * 100)} % XP de Temporada`, 'Subes de nivel más rápido el resto de la Temporada.'];
    case 'crown': return ['Corona de Temporada', 'Corona sobre tu nivel en el Santuario y en tu Tarjeta de Run.'];
    case 'trail': { const T = trailById(r.id); return [`Estela de Luz ${T?.name || ''}`, `${T?.desc || ''}. Combínala con cualquier Aspecto en el Vestidor.`]; }
    default: return ['Recompensa', ''];
  }
}
function showTip(c) {
  const lane = c.dataset.l, lv = +c.dataset.v, list = rewardsAt(lane, lv);
  if (!list.length) return;
  const tip = el.querySelector('.s-tip');
  const status = isClaimed(lane, lv) ? '✓ Reclamada' : canClaim(lane, lv) ? '¡Lista para reclamar!'
    : lane === 'prem' && !save.season.premium ? `${svgIcon('lock')} Requiere Pase Premium` : `Se desbloquea en el Nivel ${lv}`;
  tip.innerHTML = `<div class="tg ${lane}">${lane === 'prem' ? 'PREMIUM ★' : 'GRATIS'} · NIVEL ${lv}</div>` +
    list.map((r) => { const [n, d] = rewardInfo(r); return `<div class="ti">${rewardHtml(r)}<span><b>${n}</b><small>${d}</small></span></div>`; }).join('') +
    `<div class="ts">${status}</div>`;
  tip.classList.remove('hidden');
  tip.animate([{ transform: 'translateX(-50%) scale(.85)', opacity: 0 }, { transform: 'translateX(-50%) scale(1)', opacity: 1 }], { duration: 160, easing: 'ease-out' });
  clearTimeout(showTip.t);
  showTip.t = setTimeout(hideTip, 4500);
}
function hideTip() { el?.querySelector('.s-tip')?.classList.add('hidden'); }
function paintArrows() {
  const T = el.querySelector('.s-track'), max = T.scrollWidth - T.clientWidth - 2;
  el.querySelector('.s-arr.l').classList.toggle('off', T.scrollLeft <= 2);
  el.querySelector('.s-arr.r').classList.toggle('off', T.scrollLeft >= max);
}

function cell(lane, lv, reached) {
  const list = rewardsAt(lane, lv), done = isClaimed(lane, lv), ok = canClaim(lane, lv);
  const lockP = lane === 'prem' && !save.season.premium;
  const cls = ['cell', lane, done ? 'done' : '', ok ? 'ready' : '', !reached ? 'far' : '', lockP ? 'plock' : '', list.some((r) => r.t === 'set' || r.t === 'trail') ? 'star' : ''].join(' ');
  const st = done ? '<span class="st ok">✓</span>' : ok ? `<button class="claim candy" type="button" data-l="${lane}" data-v="${lv}"><span>RECLAMAR</span></button>`
    : lockP ? `<span class="st lk">${svgIcon('lock')}</span>` : '';
  return `<div class="${cls}" data-l="${lane}" data-v="${lv}">${list.map(rewardHtml).join('')}${st}</div>`;
}

// ---------- Render ----------
export function renderSeason() {
  if (!el) return;
  ensureSeason();
  const L = seasonLevel();
  const gx = el.querySelector('.pv .gx');
  if (gx && !gx.src) { const src = aspectSrc('galaxia_cosmica'); if (src) gx.src = src; }
  el.querySelector('.s-badge b').textContent = L.lv;
  el.querySelector('.s-lvl b').textContent = L.lv;
  el.querySelector('.s-bar i').style.width = (L.frac * 100).toFixed(1) + '%';
  el.querySelector('.s-xp em').textContent = L.max ? '¡NIVEL MÁXIMO!' : `${L.cur} / ${L.need} XP · Nivel ${L.lv + 1} de ${S.maxLevel}${save.season.boost ? ' · +10 %' : ''}`;
  el.querySelector('.gbal b').textContent = save.gems;
  const P = el.querySelector('.s-prem'), span = P.querySelector('span');
  P.classList.toggle('on', save.season.premium);
  P.classList.toggle('sure', sure);
  span.innerHTML = save.season.premium ? 'PASE PREMIUM ACTIVO ✓'
    : sure ? `¿ACTIVAR? TOCA DE NUEVO · ${GEM('mini')} ${S.premiumCostGems}`
    : `Activar Pase Premium <small>(${S.premiumCostGems} Gemas)</small>`;
  const T = el.querySelector('.s-track'), keep = T.scrollLeft;
  let html = '';
  for (let lv = 1; lv <= S.maxLevel; lv++) {
    const reached = lv <= L.lv;
    html += `<div class="col ${reached ? 'got' : ''} ${lv === L.lv + 1 ? 'cur' : ''}" data-v="${lv}">
      <span class="lvn">${lv}</span>${cell('free', lv, reached)}${cell('prem', lv, reached)}</div>`;
  }
  T.innerHTML = html;
  T.scrollLeft = keep;
  for (const b of T.querySelectorAll('.claim')) b.onclick = () => claimOne(b.dataset.l, +b.dataset.v, b);
  el.querySelector('.s-all').classList.toggle('hidden', claimableCount() < 2);
  paintArrows();
}
// Al abrir: la pista se desliza (suave) hasta la primera recompensa reclamable o el nivel siguiente
export function openSeason() {
  sure = false;
  hideTip();
  renderSeason();
  const T = el.querySelector('.s-track');
  T.scrollLeft = 0;
  requestAnimationFrame(() => {
    const cur = T.querySelector('.col.cur') || T.querySelector('.col:last-child');
    const target = T.querySelector('.claim')?.closest('.col') || cur;
    if (target) T.scrollTo({ left: Math.max(0, target.offsetLeft - T.clientWidth * 0.35), behavior: 'smooth' });
    paintArrows();
  });
}

function claimOne(lane, lv, btn) {
  const got = claimLevel(lane, lv, o.player);
  if (!got) return;
  party(btn, 16);
  showToast(`¡NIVEL ${lv} ${lane === 'prem' ? 'PREMIUM ' : ''}RECLAMADO!`, summary(got), 2.6);
  after();
}
function after() {
  sfxFanfare(true); haptic([15, 30, 15, 30, 60]);
  o.celebrate();
  renderSeason();
  o.refresh();
}
const summary = (got) => [...new Set(got)].slice(0, 4).join(' · ');

function premium() {
  if (save.season.premium) return;
  if (!sure) {
    if (save.gems < S.premiumCostGems) {
      sfxDeny();
      showToast('FALTAN GEMAS PRISMA', `Tienes ${save.gems} de ${S.premiumCostGems}. Consíguelas en la Tienda Prisma (Beta: $0).`, 2.6);
      o.openGems();
      return;
    }
    sfxTap(); sure = true; renderSeason();
    return;
  }
  sure = false;
  const r = activatePremium();
  if (r === 'ok') {
    party(el.querySelector('.s-prem'), 30);
    showToast('★ ¡PASE PREMIUM ACTIVO! ★', 'Temporada 0 · reclama ya las recompensas del carril Premium', 3);
    after();
  } else { sfxDeny(); renderSeason(); }
}

// Confeti DOM desde un botón (solo transform/opacity; se borra solo)
function party(from, n) {
  const a = from.getBoundingClientRect();
  for (let i = 0; i < n; i++) {
    const c = document.createElement('i');
    c.className = 'confetti';
    c.style.left = a.left + a.width / 2 + 'px'; c.style.top = a.top + a.height / 2 + 'px';
    c.style.background = RAINBOW[i % RAINBOW.length];
    document.body.appendChild(c);
    const ang = Math.random() * Math.PI * 2, d = 50 + Math.random() * 120;
    c.animate([
      { transform: 'translate(-50%,-50%) scale(.4) rotate(0)', opacity: 1 },
      { transform: `translate(calc(-50% + ${Math.cos(ang) * d}px), calc(-50% + ${Math.sin(ang) * d - 40}px)) scale(1) rotate(${Math.random() * 540}deg)`, opacity: 1, offset: 0.55 },
      { transform: `translate(calc(-50% + ${Math.cos(ang) * d * 1.2}px), calc(-50% + ${Math.sin(ang) * d + 60}px)) scale(.8) rotate(${Math.random() * 720}deg)`, opacity: 0 },
    ], { duration: 800 + Math.random() * 400, easing: 'cubic-bezier(.2,.7,.4,1)' }).onfinish = () => c.remove();
  }
}

// Arrastre horizontal con pointerdown (dedo o ratón). El desplazamiento nativo táctil sigue activo
// (touch-action: pan-x); un arrastre de más de 6 px anula el toque para no reclamar por accidente.
function dragScroll(T) {
  let id = null, x0 = 0, s0 = 0, moved = false;
  T.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') return;   // en táctil manda el scroll nativo (con inercia)
    id = e.pointerId; x0 = e.clientX; s0 = T.scrollLeft; moved = false;
  });
  T.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    const dx = e.clientX - x0;
    if (!moved && Math.abs(dx) > 6) { moved = true; T.setPointerCapture?.(id); T.classList.add('drag'); }
    if (moved) T.scrollLeft = s0 - dx;
  });
  const end = (e) => { if (e.pointerId !== id) return; id = null; T.classList.remove('drag'); };
  T.addEventListener('pointerup', end);
  T.addEventListener('pointercancel', end);
  T.addEventListener('click', (e) => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
}
