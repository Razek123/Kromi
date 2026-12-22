// Plugin de Vite: al terminar el build lista todos los archivos de dist/ y escribe dist/sw.js
// con la lista de precaché y una versión derivada del contenido (cambia solo si cambia algo).
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { createHash } from 'node:crypto';

// admin*: el Panel Maestro nunca se descarga en los equipos de los jugadores
const SKIP = /(^|\/)(admin[^/]*|sw\.js|\.DS_Store|_headers|_redirects|vercel\.json)$|\.map$/;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}

export default function precache() {
  let outDir = 'dist';
  return {
    name: 'kromi-precache',
    apply: 'build',
    configResolved(cfg) { outDir = resolve(cfg.root, cfg.build.outDir); },
    closeBundle() {
      const hash = createHash('sha256');
      const files = walk(outDir)
        .map((p) => relative(outDir, p).split('\\').join('/'))
        .filter((f) => !SKIP.test(f))
        .sort();
      for (const f of files) hash.update(f).update(readFileSync(join(outDir, f)));
      // index.html también como "./" para que la raíz quede disponible sin conexión
      const list = ['./', ...files];
      const tpl = readFileSync(new URL('./sw-template.js', import.meta.url), 'utf8');
      const sw = tpl.replace('__VERSION__', hash.digest('hex').slice(0, 10)).replace('__FILES__', JSON.stringify(list, null, 0));
      writeFileSync(join(outDir, 'sw.js'), sw);
      const kb = files.reduce((s, f) => s + statSync(join(outDir, f)).size, 0) / 1024;
      console.log(`\n[precache] sw.js: ${list.length} archivos en precaché (${(kb / 1024).toFixed(1)} MB)`);
    },
  };
}
