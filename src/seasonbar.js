// Barra animada de XP de Temporada en los paneles de cierre (victoria, Mundo completado y derrota):
// llena desde la XP con la que empezó la partida hasta la actual; si cruza niveles, la barra se vacía
// y vuelve a llenarse por cada uno (solo transform/width en CSS, sin canvas).
import { seasonLevel, seasonRunGain } from './seasonpass.js';
import { CURRENT_SEASON as S } from './data/seasons.js';
import { spriteUrl, SEASON_IMG } from './assets.js';
import { sfxCoin, sfxFanfare } from './audio.js';

const timers = new WeakMap();

export function seasonStrip(panel) {
  const side = panel.querySelector('.side') || panel.querySelector('.panel');
  if (!side) return;
  let box = side.querySelector('.sstrip');
  if (!box) {
    box = document.createElement('div');
    box.className = 'sstrip';
    box.innerHTML = `<img src="${spriteUrl(SEASON_IMG.shield)}" alt="" onerror="this.remove()">
      <div class="si"><span class="sl"><b>TEMPORADA ${S.number}</b><em></em></span><span class="sb"><i></i></span></div><span class="sg"></span>`;
    side.appendChild(box);
  }
  clearTimeout(timers.get(box));
  const g = seasonRunGain();
  if (!g || g.to <= g.from) { box.classList.add('hidden'); return; }
  box.classList.remove('hidden');
  const a = seasonLevel(g.from), b = seasonLevel(g.to);
  const fill = box.querySelector('.sb i'), lbl = box.querySelector('.sl em');
  box.querySelector('.sg').textContent = `+${g.to - g.from} XP`;
  // Pasos: nivel por nivel hasta el final
  const steps = [];
  for (let lv = a.lv; lv <= b.lv; lv++) {
    const from = lv === a.lv ? a.frac : 0, to = lv === b.lv ? b.frac : 1;
    if (lv === b.lv && b.max && lv !== a.lv) break;
    steps.push({ lv, from, to, up: lv < b.lv });
  }
  fill.style.transition = 'none';
  fill.style.width = (a.frac * 100).toFixed(1) + '%';
  lbl.textContent = a.max ? 'NIVEL MÁX.' : `NIVEL ${a.lv} · ${a.cur}/${a.need}`;
  let k = 0;
  const next = () => {
    const st = steps[k++];
    if (!st) { lbl.textContent = b.max ? '¡NIVEL MÁXIMO!' : `NIVEL ${b.lv} · ${b.cur}/${b.need}`; return; }
    fill.style.transition = 'none';
    fill.style.width = (st.from * 100).toFixed(1) + '%';
    void fill.offsetWidth;
    fill.style.transition = 'width .7s cubic-bezier(.3,1.25,.5,1)';
    fill.style.width = (st.to * 100).toFixed(1) + '%';
    sfxCoin();
    timers.set(box, setTimeout(() => {
      if (st.up) {
        lbl.textContent = `¡NIVEL ${st.lv + 1}!`;
        box.classList.remove('lvup'); void box.offsetWidth; box.classList.add('lvup');
        sfxFanfare();
      }
      timers.set(box, setTimeout(next, st.up ? 380 : 0));
    }, 760));
  };
  timers.set(box, setTimeout(next, 450));
}
