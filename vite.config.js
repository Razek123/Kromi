import { defineConfig } from 'vite';
import precache from './pwa/precache-plugin.js';

export default defineConfig(({ command }) => ({
  // Rutas relativas: el mismo dist/ sirve en la raíz (Netlify/Vercel) o en una subcarpeta (GitHub Pages)
  base: './',
  plugins: [precache()],
  server: { host: true, port: 5173 },
  preview: { host: true, port: 4173 },
  build: { target: 'es2020', outDir: 'dist', emptyOutDir: true },
  // Blindaje de producción: en `vite build` se eliminan `debugger` y cualquier console.log/info/debug
  // (los avisos de carga de assets.js ya van tras DEBUG). El panel DEV y el Sandbox Local dependen de
  // import.meta.env.DEV, que aquí es la constante false → Rollup los quita por tree-shaking.
  esbuild: command === 'build' ? { drop: ['debugger'], pure: ['console.log', 'console.info', 'console.debug'] } : {},
}));
