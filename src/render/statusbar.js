// Barrita bajo Kromi: vida arriba y carga del Dash abajo, para no quitar la vista de la acción.
// Aparece en combate, con vida incompleta o mientras el Dash recarga; si no, se desvanece.
const W = 50, HP_H = 7, DASH_H = 4, GAP = 2;
let alpha = 0, lastT = 0, hpShown = 1;

export function drawStatusBar(ctx, p, time, inCombat) {
  const dt = Math.min(0.05, Math.max(0, time - lastT));
  lastT = time;
  if (p.dead) { alpha = 0; return; }
  const hp = Math.max(0, p.hp / p.maxHp);
  const want = inCombat || hp < 0.999 || p.dashCd > 0 ? 1 : 0;
  alpha += (want - alpha) * Math.min(1, dt * (want ? 10 : 2.5));
  hpShown += (hp - hpShown) * Math.min(1, dt * 6);   // la vida perdida se vacía con un poco de retraso
  if (hpShown < hp) hpShown = hp;
  if (alpha < 0.02) return;

  const x = p.x - W / 2, y = p.y + p.r * 0.95 + 9;
  const h = HP_H + GAP + DASH_H;
  ctx.save();
  ctx.globalAlpha = alpha * 0.95;
  // Fondo con contorno oscuro (estilo caramelo)
  ctx.fillStyle = '#232136';
  roundRect(ctx, x - 2.5, y - 2.5, W + 5, h + 5, 5); ctx.fill();
  ctx.fillStyle = '#4A4562';
  roundRect(ctx, x, y, W, HP_H, 3); ctx.fill();
  // Vida: el tramo blanco muestra lo recién perdido
  if (hpShown > hp) { ctx.fillStyle = '#FFFFFF'; roundRect(ctx, x, y, W * hpShown, HP_H, 3); ctx.fill(); }
  ctx.fillStyle = hp > 0.5 ? '#4AE3B5' : hp > 0.25 ? '#FFD23F' : '#FF4D6D';
  if (hp > 0) { roundRect(ctx, x, y, Math.max(3, W * hp), HP_H, 3); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  if (hp > 0) ctx.fillRect(x + 2, y + 1, Math.max(0, W * hp - 4), 1.6);
  // Dash: barra que se llena al recargar; lista = arcoíris
  const dy = y + HP_H + GAP;
  const k = p.dashCd > 0 ? 1 - p.dashCd / (p.dashCdMax || 1) : 1;
  ctx.fillStyle = '#4A4562';
  roundRect(ctx, x, dy, W, DASH_H, 2); ctx.fill();
  if (k >= 1) {
    const g = ctx.createLinearGradient(x, 0, x + W, 0);
    g.addColorStop(0, '#FF4D6D'); g.addColorStop(0.35, '#FFD23F'); g.addColorStop(0.7, '#29C5F6'); g.addColorStop(1, '#9B5DE5');
    ctx.fillStyle = g;
  } else ctx.fillStyle = '#C9C3DA';
  roundRect(ctx, x, dy, Math.max(2, W * k), DASH_H, 2); ctx.fill();
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
