// Puente ligero hacia el panel DEV (devPanel.js). El panel solo se importa (dinámicamente) con el servidor
// de desarrollo `vite` (import.meta.env.DEV). En `npm run build` la condición es la constante `false` y
// Rollup elimina devPanel.js del bundle por completo: no existe ni una línea suya en dist/.
export const DEV_BUILD = import.meta.env.DEV;

let mod = null, slot = null;
// lobby.js deja un hueco en Ajustes; cuando el módulo DEV llega, se monta ahí
export function devSlot(root, opts) {
  slot = { root, opts };
  mount();
}
function mount() {
  if (!mod || !slot) return;
  const host = slot.root.querySelector('.dev-slot');
  if (!host || host.dataset.on) return;
  host.dataset.on = '1';
  host.innerHTML = mod.devPanelHtml();
  mod.bindDevPanel(slot.root, slot.opts);
}
export function loadDev(chipArgs) {
  if (!DEV_BUILD) return;
  import('./devPanel.js').then((m) => { mod = m; m.initDevChip(...chipArgs); mount(); });
}
