import { defineConfig } from 'vite';
import precache from './pwa/precache-plugin.js';

export default defineConfig({
  // Rutas relativas: el mismo dist/ sirve en la raíz (Netlify/Vercel) o en una subcarpeta (GitHub Pages)
  base: './',
  plugins: [precache()],
  server: { host: true, port: 5173 },
  preview: { host: true, port: 4173 },
  build: { target: 'es2020', outDir: 'dist', emptyOutDir: true },
});
