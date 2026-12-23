// Panel Maestro como app para celular, en su propio sitio (no incluye el juego):
// Se publica solo con cada push a v1-official-dev (.github/workflows/panel-maestro.yml). A mano:
//   npx vite build --config tools/panel-maestro/vite.config.js   →   tools/panel-maestro/dist
//   npx -y firebase-tools deploy --only hosting --config tools/panel-maestro/firebase.json --project kromi-beta
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const at = (p) => fileURLToPath(new URL(p, import.meta.url));
export default defineConfig({
  root: at('./'),
  envDir: at('../../'),
  define: { 'import.meta.env.VITE_APP_STAGE': JSON.stringify('beta_final'), 'import.meta.env.VITE_PANEL_APP': JSON.stringify('1') },
  build: { target: 'es2020', outDir: at('./dist'), emptyOutDir: true, modulePreload: { polyfill: false } },
});
