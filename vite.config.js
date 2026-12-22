import { defineConfig, loadEnv } from 'vite';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import precache from './pwa/precache-plugin.js';
import site from './pwa/site-plugin.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ command, mode }) => ({
  // Etapa de la app (src/appStage.js): 'beta_final' por defecto; 'production' en el Lanzamiento Oficial
  //   VITE_APP_STAGE=production npm run build
  define: { 'import.meta.env.VITE_APP_STAGE': JSON.stringify(process.env.VITE_APP_STAGE || loadEnv(mode, process.cwd(), 'VITE_').VITE_APP_STAGE || 'beta_final') },
  // Rutas relativas: el mismo dist/ sirve en la raíz (Netlify/Vercel) o en una subcarpeta (GitHub Pages)
  base: './',
  // Sitio multi-página: landing (/), juego (/jugar) y páginas legales; rutas limpias también en vite/preview
  appType: 'mpa',
  plugins: [site(), precache()],
  server: { host: true, port: 5173 },
  preview: { host: true, port: 4173 },
  build: {
    target: 'es2020', outDir: 'dist', emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),          // Landing pública (/)
        jugar: resolve(__dirname, 'jugar.html'),         // El juego (/jugar)
        privacidad: resolve(__dirname, 'privacidad.html'),
        terminos: resolve(__dirname, 'terminos.html'),
        admin: resolve(__dirname, 'admin.html'),         // Panel Maestro (/admin): datos protegidos por isAdmin()
      },
    },
  },
  // Blindaje de producción: en `vite build` se eliminan `debugger` y cualquier console.log/info/debug
  // (los avisos de carga de assets.js ya van tras DEBUG). El panel DEV y el Sandbox Local dependen de
  // import.meta.env.DEV, que aquí es la constante false → Rollup los quita por tree-shaking.
  esbuild: command === 'build' ? { drop: ['debugger'], pure: ['console.log', 'console.info', 'console.debug'] } : {},
}));
