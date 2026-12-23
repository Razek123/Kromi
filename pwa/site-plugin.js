// Plugin de Vite para el sitio público multi-página:
//  · Rutas limpias en `vite` y `vite preview` (/jugar, /privacidad, /terminos), igual que firebase.json › cleanUrls.
//  · Sustituye __SITE_URL__ y __SUPPORT_EMAIL__ en los HTML (canonical, Open Graph, correo de soporte).
//  · En el build, los mismos valores en robots.txt y sitemap.xml (antes de que el precaché calcule su versión).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { loadEnv } from 'vite';

export const CLEAN = { '/jugar': '/jugar.html', '/privacidad': '/privacidad.html', '/terminos': '/terminos.html', '/admin': '/admin.html' };
const htmlEsc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function siteValues(mode, root = process.cwd()) {
  const env = { ...loadEnv(mode, root, 'VITE_'), ...Object.fromEntries(Object.entries(process.env).filter(([k]) => k.startsWith('VITE_'))) };
  return {
    url: (env.VITE_SITE_URL || 'https://kromi.arkadenstudio.com').trim().replace(/\/+$/, ''),
    email: (env.VITE_SUPPORT_EMAIL || '').trim() || 'soporte@arkadenstudio.com',
  };
}
export const fillSite = (text, v) => text.replaceAll('__SITE_URL__', htmlEsc(v.url)).replaceAll('__SUPPORT_EMAIL__', htmlEsc(v.email));

function cleanUrls(req, _res, next) {
  const [path, q] = (req.url || '').split('?');
  const p = path.length > 1 ? path.replace(/\/+$/, '') : path;
  if (CLEAN[p]) req.url = CLEAN[p] + (q ? '?' + q : '');
  next();
}

export default function site() {
  let v, outDir = 'dist';
  return {
    name: 'kromi-site',
    configResolved(cfg) { v = siteValues(cfg.mode, cfg.root); outDir = resolve(cfg.root, cfg.build.outDir); },
    configureServer(server) { server.middlewares.use(cleanUrls); },
    configurePreviewServer(server) { server.middlewares.use(cleanUrls); },
    transformIndexHtml: { order: 'pre', handler: (html) => fillSite(html, v) },
    writeBundle: { sequential: true, order: 'pre', handler() {
      for (const f of ['robots.txt', 'sitemap.xml']) {
        const p = join(outDir, f);
        if (existsSync(p)) writeFileSync(p, fillSite(readFileSync(p, 'utf8'), v));
      }
    } },
  };
}
