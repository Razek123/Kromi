# CLAUDE.md — Reglas de Desarrollo para KROMI

## Contexto
Videojuego móvil 2D (HTML5 Canvas + ES6 modular + PWA) descrito en `GDD.md`.
Lee siempre `GDD.md` antes de proponer arquitectura o cambios de mecánicas.

## Stack y Reglas Técnicas
- **Sin frameworks pesados innecesarios:** HTML5 Canvas 2D + JavaScript ES6 modular (o Vite como bundler ligero para hot-reload y red local).
- **Mobile-first obligatorio (Landscape 16:9 o más ancho, controles twin-stick a dos manos):**
  - Solo horizontal: en celular/tablet en vertical se muestra el aviso "Gira tu celular" (`orient.js`) y el juego se congela; en PC la ventana se adapta. `manifest.json` usa `"orientation": "landscape"`.
  - Mitad izquierda = joystick de movimiento; abajo a la derecha = stick de disparo (toque = auto-apuntado, arrastre = apuntado manual con línea guía) con Rayo y Dash en arco. Multitáctil por `pointerId`.
  - La interfaz DOM se mide en `--u` (= min(ancho/760, alto/400), lo calcula `canvas.js`); el mundo en unidades lógicas (base 1066×600). Diseñar paneles anchos en 2 columnas, nunca cajas verticales centradas.
  - Bloquear zoom, selección de texto, pull-to-refresh y scroll (`touch-action: none`, `user-select: none`).
  - Respetar `env(safe-area-inset-*)`, sobre todo left/right (notch y barras laterales en horizontal).
  - Escalar el Canvas con `window.devicePixelRatio` (tope en `2`) para nitidez en pantallas AMOLED sin matar batería.
- **Rendimiento 60 FPS en gama media:**
  - Usar `deltaTime` con cap máximo (`Math.min(dt, 0.05)`) para evitar saltos físicos.
  - Usar object pooling o límites estrictos en partículas, manchas de pintura y proyectiles.
- **Arquitectura limpia:** Un archivo por responsabilidad (`input`, `player`, `world`, `dungeon`, `enemies`, `projectiles`, `fx`, `audio`, `hud`, `storage`). Prohibido meter todo en un solo archivo gigante.
- **Arte coherente con `assets/style-ref.png` (caricatura 2D cel-shaded, ver GDD §2):** Los sprites ilustrados viven en `public/assets/sprites/` y se cargan vía `src/assets.js` (siempre con fallback procedural). Lo que no tenga sprite se dibuja en Canvas con contorno oscuro grueso `#232136`, sombra elíptica en el piso, reflejo blanco curvo y colores planos (sin degradados borrosos). Kromi con squash & stretch fuerte y ojos expresivos que miran hacia donde apunta. El HUD es DOM + CSS estilo caramelo.

## Flujo de Trabajo
- Trabajamos por sprints pequeños y jugables. No implementes sprints futuros sin que se pidan.
- Antes de escribir código de un sprint nuevo, presenta un plan breve de archivos a crear/modificar.
- Al finalizar cada entrega, indica exactamente qué comando ejecutar para probar en celular por red local y qué 3 cosas verificar en pantalla táctil.
