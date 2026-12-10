# Kromi

Videojuego móvil 2D (HTML5 Canvas + JavaScript ES6 + PWA) en horizontal, con controles twin-stick. Diseño completo en [`GDD.md`](GDD.md).

**Beta pública:** https://razek123.github.io/Kromi/

## Desarrollo
```
npm install
npx vite --host --port 5173   # abrir la URL "Network" desde el celular en la misma Wi-Fi
npm run build                 # genera dist/ (incluye sw.js para jugar sin conexión)
```
Cada push a `main` publica la Beta en GitHub Pages (`.github/workflows/deploy.yml`).
