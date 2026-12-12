# Kromi

Videojuego móvil 2D (HTML5 Canvas + JavaScript ES6 + PWA) en horizontal, con controles twin-stick. Diseño completo en [`GDD.md`](GDD.md).

**Beta Cerrada (oficial):** https://kromi-beta.web.app — acceso solo con invitación (correo + contraseña).
El enlace de GitHub Pages (https://razek123.github.io/Kromi/) redirige ahí.

## Desarrollo
```
npm install
npx vite --host --port 5173   # abrir la URL "Network" desde el celular en la misma Wi-Fi
npm run build                 # genera dist/ (incluye sw.js para jugar sin conexión)
```
Cada push a `main` publica en GitHub Pages (`.github/workflows/deploy.yml`) un build sin claves que redirige a la Beta oficial.
La Beta oficial se publica en Firebase Hosting: ver [`BETA-LANZAMIENTO.md`](BETA-LANZAMIENTO.md).
