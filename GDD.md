# GDD — KROMI

## 1. Concepto
Juego móvil 2D de vista superior (*top-down*) que combina **exploración narrativa y recolección** en un mundo oscurecido con **calabozos de oleadas** de acción rápida.
Controlas a **Kromi**, un slime translúcido capaz de absorber pigmentos luminosos y escupir ataques de color —culminando en un chorro arcoíris prismático— para purificar un mundo consumido por la Tinta Obsidiana.

## 2. Identidad Visual — Caricatura 2D cel-shaded (referencia: `assets/style-ref.png`)
- **Estética:** Caricatura 2D vibrante, brillante y expresiva, con vista superior (*top-down*) y ligera perspectiva 3/4. El conflicto visual es **mundo colorido y vivo vs. zonas corruptas desaturadas** por la Tinta: la Tinta "le roba el color" al mundo, pero nunca lo vuelve negro puro.
- **Regla estricta de caricatura (Outline + Gloss)** para personajes, proyectiles, cristales y enemigos:
  - Contorno oscuro grueso `#232136` (`lineWidth` de 3 a 4 px).
  - Sombra elíptica semitransparente en el piso debajo de cada entidad.
  - Reflejo blanco curvo y brillante (efecto gelatina/caramelo).
  - Sombreado cel: un tono plano más oscuro en la parte inferior derecha, sin degradados borrosos.
- **Paleta oficial:**
  - **Pradera:** verde `#6EC85E` y `#57B34B`, con flores, matas de pasto y arbustos con contorno.
  - **Caminos de adoquín:** lavanda `#B6ADC8` con juntas `#7E7494`. En los límites del mapa hay bordillos y muros de piedra con relieve.
  - **Zonas corruptas:** piedra gris-lavanda desaturada (`#9C97AE`, `#8A84A0`, grietas `#6E6984`) con pasto marchito.
  - **Kromi:** verde menta brillante `#4AE3B5` (sombra cel `#2FBF93`), mejillas rosadas, ojos grandes con doble destello blanco y boca expresiva.
  - **Pigmento Rojo Coral:** `#FF4D6D`.
  - **Pigmento Azul Cielo:** `#29C5F6`.
  - **Pigmento Amarillo Sol:** `#FFD23F`.
  - **Acentos arcoíris:** naranja `#FF9F43`, menta `#4AE3B5` y violeta `#9B5DE5`.
  - **Tinta enemiga:** morado oscuro `#3B2D54` (sombra `#2A1F3D`).
- **Pintura:** charcos sólidos con silueta irregular, gotitas satélite, brillo claro y destellos de estrella (+). Sin degradados borrosos ni opacos. La pintura queda horneada en el suelo de forma permanente.
- **Rayo Arcoíris:** una cinta gruesa de 6 bandas planas con bordes definidos y contorno oscuro, brillo superior animado, un estallido en forma de estrella en la punta, y chispas y gotas que saltan a los lados.
- **Recolectables:** cristales facetados (Rojo, Azul) y bayas brillantes (Amarillo) que flotan suavemente con estrellitas titilantes. Cada pigmento tiene una silueta distinta para que sea legible con daltonismo.
- **Enemigos:** gotas de tinta morado oscuro con cuernitos, cejas enojadas y ojos amarillos. Al recibir un impacto parpadean en blanco, se aplastan y muestran un número de daño flotante con contorno.
- **HUD estilo caramelo/arcade:** piezas con borde grueso oscuro, relieve inferior 3D (sombra sólida), brillo blanco superior y animación elástica al presionar. Vida y los 3 medidores de pigmento van arriba a la izquierda; Oleada / Esencia / Pausa arriba a la derecha; el joystick de movimiento abajo a la izquierda y el stick de disparo con Rayo y Dash en arco abajo a la derecha.
- **Sensación de juego (Game Feel):** squash & stretch fuerte al moverse, tragar y escupir; manchas de pintura que permanecen en el suelo; micro-sacudida de cámara al impactar; feedback háptico (`navigator.vibrate`) en ataques especiales.

### Sprites ilustrados (paquete 1)
- Archivos en `public/assets/sprites/` en **WebP** (v2.2: 256 px sprites/ítems/accesorios, 384 px Kromi, 512 px jefe/pedestal/logo/muro/texturas). Los maestros PNG/JPG viven en `assets-src/` (no se publican) y `npm run optimize` (`scripts/optimize-assets.mjs`, con `sharp`) regenera los WebP y recomprime una sola vez los iconos PNG de la PWA (con paleta). Arte nuevo: déjalo como PNG en `public/assets/sprites/` (a mano o con `tools/optimize_sprites.py`) y corre `npm run optimize`: el script lo mueve a `assets-src/` y crea su WebP. Se precargan en `src/assets.js` antes del game loop; si falta uno, se usa el dibujo procedural equivalente.
- **Kromi (v2.3):** animación frame-by-frame desde `kromi-atlas.webp` + `kromi-atlas.json` (34 frames: idle 6, move 6, dash 6, attack 6, hurt 5, rainbow 5; ~200 px por frame, pivote inferior-centro). Squash & stretch y volteo con `ctx.scale` desde la base, encima de la animación. `kromi-idle.webp` queda solo para la viñeta del prólogo.
- **Enemigos (v2.4):** animación frame-by-frame desde `gotero-atlas`, `manchador-atlas`, `bruto-atlas` y `boss-tintero-atlas` (`.webp` + `.json`, 52 cuadros: move 4, ataque 4 —slam y barrage en el jefe—, hurt 2 y defeat 2). Miran hacia Kromi; parpadeo blanco con silueta cacheada por cuadro, brillo rosa al telegrafiar y rebote de escala al impacto. Los sprites fijos `enemy-*.webp` / `boss-tintero.webp` quedan para las tarjetas del Santuario, el prólogo y como respaldo si falta un atlas.
- **Cristales:** `crystal-red/cyan/gold` con flotación senoidal y brillo aditivo sutil.
- **Suelo:** `tile-grass.webp` como patrón de 256×256 lógicos; zonas corruptas = capa desaturada lavanda-gris encima.
- **Props:** `prop-bush` y `prop-barrel` con colisión circular en la base.
- **Profundidad 2.5D:** sombra elíptica `rgba(28,22,48,0.28)` bajo cada sprite y Y-sorting por la base (Kromi, enemigos, cristales, props).

### Sprites ilustrados (paquete 2)
- **Suelo:** `tile-stone.webp` para caminos y plazas (borde oscuro grueso + anillo de sombra).
- **Muros:** `prop-wall` en tramos de 150 px con colisión rectangular y Y-sorting; recortes laterales como pilares. Enmarcan la plaza, los recintos de las grietas y el borde del mapa/arena.
- **Grietas:** `portal-grieta` girando en plano con pulso de escala; al purificarse se convierte en una flor arcoíris procedural.
- **Manchador:** `enemy-manchador`, se infla 0,4 s (telegrafía) y escupe una bola de tinta morada esquivable.
- **Esencia:** `item-essence` como moneda que rebota y se imanta a Kromi; también en el HUD.
- **Logo:** `public/assets/logo-cartoon.webp` en la pantalla de título (fondo de pasto animado + partículas arcoíris).

### Sprites ilustrados (paquete 3)
- **Jefe:** `boss-tintero` (El Tintero Mayor), con squash & stretch por estado, pulso rojo en fase 2 y tinte rosa al telegrafiar.
- **Puzles de color:** `puzzle-bramble` (zarza de tinta, solo Rojo), `puzzle-core` (núcleo de lava, se enfría con Azul), `puzzle-totem` (tótem prismático, se carga con Oro). Los tótems de memoria siguen siendo procedurales.
- **Cofre:** `prop-chest`, liberado al resolver un puzle; al tocarlo estalla en 40 de Esencia.
- **Ícono PWA:** `public/icons/icon-512.png` / `icon-192.png`.

### Sprites ilustrados (paquete 4 — Santuario y Vestidor)
- **Pedestal:** `prop-pedestal`, base de piedra con runa arcoíris donde Kromi posa en el Santuario.
- **Accesorios (v2–v3.2; desde v3.3 los reemplazan los Disfraces en 3 capas, ver §6):** `hat-beret`, `hat-shades`, `hat-wizard`, `hat-halo`, `hat-crown`. Se dibujaban dentro de la transformación de Kromi (siguen el volteo y el squash & stretch), con anclajes por fracción de la caja del sprite (`customization.js`). El Halo flota con oscilación senoidal.
- **Colores de gelatina:** el sprite de Kromi se tiñe por píxel en un canvas aparte (`render/tint.js`, solo los tonos del cuerpo; ojos, mejillas y contorno intactos). No usa `ctx.filter`, así funciona en Safari iOS. Prisma Iridiscente recorre 8 tonos en caché con fundido suave.

## 3. Controles Móviles (Horizontal obligatorio — Twin-Stick a dos manos)
- **Orientación:** el juego es solo horizontal (16:9 y más ancho). En un celular o tablet en vertical aparece el aviso caricatura "Gira tu celular en horizontal para jugar" (todo queda congelado; al tocarlo se intenta pantalla completa + `screen.orientation.lock('landscape')`). En PC nunca aparece: la ventana se adapta. Se respetan `safe-area-inset-left/right` (notch y barras laterales en horizontal).
- **Mitad izquierda — mover:** joystick flotante que nace donde toca el pulgar izquierdo; solo mueve a Kromi. Multitáctil real por `pointerId` (moverse y apuntar a la vez). **Alternativa (v3.2): Cruceta (D-Pad)** fija abajo a la izquierda, estilo arcade, 8 direcciones deslizando el pulgar (los brazos se encienden según la dirección). Se elige en Ajustes o en Pausa ("MOVER: JOYSTICK ◉ / CRUCETA ✚"), se guarda en el perfil y se aplica al instante.
- **Abajo a la derecha — stick de disparo (grande, moneda ilustrada `btn_shoot` con insignia del color actual):** toque rápido (< 110 ms sin arrastrar) = disparo inmediato con auto-apuntado al enemigo o nodo destructible más cercano. Al mantener, la **línea guía punteada** (color y alcance del disparo actual) aparece al instante y el primer disparo sale a los 110 ms; arrastrando se apunta con precisión en 360° con disparo continuo. Tocar cualquier otro punto de la mitad derecha también crea el stick ahí. El botón muestra el color e ícono del disparo actual.
- **Rayo Arcoíris:** botón ilustrado `btn_rainbow` (v3.2) arriba-izquierda del stick de disparo; gira y pulsa cuando el estómago completa los 3 pigmentos. Chorro continuo de 3 s que atraviesa enemigos y pinta el terreno (sigue la dirección del stick mientras apuntas).
- **Dash Cromático (libre desde el minuto 1, v3):** botón ilustrado `btn_dash` abajo-izquierda del stick, con anillo de recarga que late al quedar listo. Impulso de 0,18 s con estela arcoíris, 0,25 s de invulnerabilidad y 1,5 s de recarga. Atravesar un barril lo rompe.
- **Pigmentos (v3):** 3 orbes en arco sobre el stick de disparo (al alcance del pulgar derecho); tocarlos elige el color de disparo.
- **[AUTO] (v3):** botón discreto junto a Pausa. Encendido, Kromi apunta y dispara solo al enemigo más cercano; arrastrar el stick derecho pasa a manual al instante. Se guarda en el perfil.
- **Combo (v3.1):** medidor arriba a la izquierda, bajo la vida (ver v3.1).
- **Barra de estado (v3, `render/statusbar.js`):** barrita bajo Kromi con PV (verde/amarillo/rojo con tramo blanco que se retrasa) y la recarga del Dash (arcoíris cuando está listo). Aparece en combate, con PV bajos o con el Dash recargando.
- **100 % móvil (v3.2):** ninguna pantalla menciona teclado, mouse ni PC. El teclado y el mouse siguen funcionando en silencio para pruebas (WASD/flechas, mouse, Espacio, E, 1-2-3, Shift, F/Enter, Esc/P).
- **Botones instantáneos (v3.2, `tap.js`):** todos los botones de HUD, menú, Pausa, Ajustes y modales actúan en el mismo `pointerdown` (sin esperar al click nativo, que se descarta). Excepción: los botones dentro de listas con scroll (Vestidor, Códice, Mejoras, Misiones) se activan al levantar el dedo si casi no se movió, para poder deslizar la lista. `touch-action: manipulation`, sin selección de texto ni menú de mantener pulsado.
- **Cámara panorámica:** base lógica 1066×600 (unos 1440×600 en un teléfono 20:9). **v3.2:** siempre centrada en Kromi, con un leve adelanto suave hacia donde apuntas; ya no se frena en los bordes del mapa: fuera de los muros se dibuja pasto oscurecido y matorrales (decorado sin colisión), también en las arenas.

## 4. Sistema de Pigmentos y Ataques
Kromi absorbe automáticamente gotas, frutas y cristales al acercarse (efecto imán suave):
1. **Rojo Coral (Explosivo):** Bolas de tinta densa que estallan en área pequeña; queman maleza de tinta en exploración.
2. **Azul Cielo (Control):** Chorro rápido que ralentiza y empuja enemigos; enfría núcleos inestables.
3. **Amarillo Sol (Rebote):** Proyectiles veloces que rebotan hasta 2 veces entre enemigos; activan totems prismáticos.
4. **Carga Arcoíris (Definitiva):** Al acumular carga de los tres colores, se habilita el **Rayo Arcoíris** (daño alto continuo + purificación del escenario).

### Reacciones Cromáticas (v2.2, `reactions.js`)
- Golpear con Rojo, Azul u Oro deja una **marca elemental de 4 s** (aura punteada del color en el piso + gota-icono sobre la cabeza que parpadea al expirar). El Menta y el Rayo Arcoíris no marcan ni reaccionan.
- Un segundo color distinto detona la **Reacción** (texto gigante con contorno, partículas y sonido propio):

| Combinación | Reacción | Efecto |
| :--- | :--- | :--- |
| Azul + Oro | **¡TORMENTA!** | Rayo en zigzag que salta hasta 3 enemigos cercanos (30 de daño c/u + ralentiza) |
| Azul + Rojo | **¡VAPOR!** | Explosión amplia (radio 140, 64 de daño = 2× Rojo) con empuje fuerte |
| Rojo + Oro | **¡SOLAR!** | Charco dorado hirviendo 4 s: 34 de daño/s a quien lo pise |

- **Escudo de Color** (desde la Oleada 2 en Grietas, Asalto y Abismo; 25–50 % de los enemigos): burbuja del color; los otros colores hacen −50 %. Su propio color o una Reacción lo revienta con **¡CRÍTICO! ×2.5** y una onda que salpica a los vecinos.
- Misiones nuevas: *Provoca N Reacciones Cromáticas* y *Rompe N Escudos de Color*.

### Guerra de Pintura en el Suelo (v2.2)
- **Deslizamiento:** pisar tu propia pintura reciente (charcos de color de menos de 6 s, `world.js` guarda el instante de cada salpicadura en una rejilla de 40 px) da +30 % de velocidad, rastro de destellos y recarga del Dash ×1.5.
- **Charcos de Tinta Oscura** (`inkpools.js`, máx. 14): los Brutos gotean tinta al perseguir, y las bolas del Manchador y del Tintero Mayor dejan charco al caer (también su golpe en el suelo). En Aventura salen con menos frecuencia (40 %). Pisarlos ralentiza −25 %. Cualquier disparo o explosión encima los limpia al instante y da **+2 % de carga Arcoíris**.

### Masa Dinámica y Parry (v2.2, `player.js`)
- Kromi crece suavemente hasta **+20 %** según lo lleno que esté su estómago (sprite y radio de colisión).
- **Embestida:** Dash con el estómago ≥ 60 % atropella a los Goteros: 10 de daño, empuje y **aturdido 1.2 s** (estrellitas sobre la cabeza).
- **"Tragar Tinta":** si el Dash intercepta una bola de tinta enemiga, Kromi se la traga (**¡TRAGADO!**): sin daño, +35 % de carga Arcoíris, destello y hit-stop de 60 ms.

## 5. Estructura de Modos de Juego
### A. Mundo Principal (Exploración e Historia)
- Mapa conectado por zonas cubiertas de Tinta Obsidiana.
- Al caminar con carga o escupir color, Kromi deja rastro vivo y revela detalles ocultos del bioma.
- Objetivos: recolectar pigmentos, encontrar Fragmentos de Memoria (pequeños diálogos/lore visual de 1-2 líneas), abrir bloqueos usando el color adecuado y localizar las **Grietas de Tinta**.

### B. Grietas de Tinta (Calabozos de Oleadas)
- Al entrar en una grieta del mapa principal, transición fluida a una arena cerrada de combate.
- **3 a 5 oleadas rápidas** (duración total: 90 a 150 segundos).
- Durante las oleadas aparecen periódicamente nodos de pigmento en la arena para forzar movimiento y recolección bajo presión.
- **Enemigos base:**
  - *Gotero:* Persigue rápido en grupo, poca vida. De cerca se infla 0,3 s y da un saltito (v2.4).
  - *Manchador:* Mantiene distancia y dispara proyectiles grises lentos.
  - *Bruto de Tinta:* Lento, mucha vida, embiste en línea recta con telegrafiado claro.
- **Bendición Prisma (v2.2, `blessings.js`):** al superar una oleada que no es la última (Grietas y Asalto: tras la 1 y la 2; Abismo: tras cada una) el juego se pausa y aparecen **3 cartas lado a lado**; se elige con un toque (o 1-2-3 en PC). Las cartas se activan a los 0.45 s para no elegir por accidente con el dedo que venía disparando. Cada bendición sube hasta Nv 3 y se pierde al salir de la run; los iconos activos se ven bajo la Esencia.

| Carta | Efecto (Nv 1) |
| :--- | :--- |
| Escupitajo Triple | Cada disparo sale en abanico de 3 |
| Dash Explosivo | Al terminar el Dash estallas (30 de daño en área) |
| Cristales Volátiles | Absorber un cristal lanza una onda de 25 de daño |
| Arcoíris 360° | Durante el Rayo salen anillos de 10 gotas Azul/Oro (¡que marcan y reaccionan!) |
| Vampiro de Reacciones | Cada Reacción cura 5 de vida |
| Proyectiles Gigantes | Disparos 40 % más grandes y 20 % más fuertes |
| Recarga Veloz | Disparas 28 % más rápido y el Dash recarga antes |
| Estómago Doble | Cada disparo de color gasta la mitad de pigmento |

- **Abismo Infinito:** cada 5 oleadas llega el mini-jefe **Bruto Rey** (Bruto coronado ×1.55 de tamaño, ×6 de vida, gotea charcos grandes y lanza cada ~4 s una **onda de 12 bolas de tinta** con telegrafiado de 0.85 s). Llegar a la **Oleada 10** desbloquea el disfraz **Serafín Prisma** en el Vestidor con aviso de Logro (v3.3; antes era el Halo Prisma suelto).
- **Recompensa:** Al limpiar el calabozo, la grieta explota en color, purifica permanentemente la zona correspondiente del mapa principal y otorga Esencia Cromática para mejoras permanentes (capacidad de estómago, velocidad, radio de imán, duración del arcoíris).

## 6. Hoja de Ruta por Sprints
- **Sprint 1 (Vertical Slice):** Setup PWA + Vite, canvas móvil a 60 FPS, joystick flotante, Kromi con física gelatinosa, recolección de 3 colores, disparo según color y botón de Rayo Arcoíris en un mapa de prueba.
- **Sprint 2 (Exploración + Primer Calabozo):** Mapa explorable con pintura persistente en el suelo, 1 Grieta de Tinta con transición a arena de 3 oleadas, 3 tipos de enemigos, HUD limpio y pantalla de victoria/derrota.
  - *Implementado:* Kromi con 100 PV (contacto gotero 8, bruto 18, tinta 12; regeneración lenta fuera de combate). 2 grietas independientes, cada una purifica su zona. Arena cerrada (desde v2.1: 1440×900 horizontal) con 3 oleadas (5G+1M · 5G+2M+1B · 6G+3M+2B), cristales cada 5 s, lluvia de Esencia al ganar y pantalla de derrota con "REINTENTAR CALABOZO" / "VOLVER AL MAPA" (la Esencia se conserva). Morir en el mundo revive en la plaza sin perder nada. La Esencia vive solo en memoria hasta el Sprint 3. Módulos: `walls.js`, `portals.js`, `enemies.js`, `loot.js`, `dungeon.js`.
- **Sprint 3 (Progresión e Historia):** Sistema de guardado (`localStorage`), tienda de mejoras con Esencia Cromática, fragmentos de historia en el mapa y purificación visual del bioma al vencer el calabozo.
  - *Implementado:* `storage.js` guarda en `kromi_save_v1` la Esencia, los 5 niveles de mejora, las Grietas purificadas, los Fragmentos y el silencio (tolera guardados dañados). `upgrades.js` + `shop.js`: tienda accesible desde la píldora de Esencia (solo en exploración y sin enemigos persiguiendo) y desde el panel de victoria; las compras se aplican en el acto. Estómago Prisma escala la carga de cada cristal (el medidor se llena con 3 cristales igual, pero rinde más disparos). 5 Fragmentos de Memoria: 2 al sellar Grietas + 3 tótems procedurales escondidos (toast superior de 3,5 s). Menú de pausa: continuar, sonido, progreso y "Reiniciar partida" con confirmación. Se pausa solo al minimizar la app.
  - *Adelantado del Sprint 4:* `audio.js` con Web Audio API (sin archivos): cristal pentatónico con combo, disparo por color, splat/pop de enemigos, acorde del Rayo, fanfarria, daño, monedas y fragmentos.
- **Sprint 4 (Cierre del Mundo 1: puzles, jefe y pulido arcade):** *(replanteado: el audio se adelantó al Sprint 3 y Capacitor queda para un sprint de empaquetado.)*
  - *Implementado:* `puzzles.js`: 3 mini-zonas secretas en "U" con cofre, bloqueadas por zarza (Rojo, también la explosión), núcleo (Azul sostenido; se recalienta si paras) y tótem (Oro). Color equivocado → el obstáculo vibra y muestra una burbuja con el color correcto. Puzles y cofres se guardan (`puzzles`, `chests`). `boss.js`: **El Tintero Mayor** (1800 PV) tras un Portal Dorado que aparece en la plaza al sellar las 2 Grietas; barra arcade "EL TINTERO MAYOR". Fase 1: avance pesado, salto con círculo rojo de 1 s que suelta un anillo de 6 gotas, invoca 2 Goteros cada 9 s. Fase 2 (<50 %): más rápido, ráfagas de 3 proyectiles y embestidas con carril de aviso; cristales de los 3 colores en las esquinas cada 5 s. Victoria: onda arcoíris, 150 de Esencia, Dash Cromático y pantalla "¡PRADERA PRISMA PURIFICADA!" (SEGUIR EXPLORANDO / TIENDA); el portal queda como flor dorada. Derrota: "REINTENTAR JEFE" / "VOLVER AL MAPA". `compass.js`: flecha de borde hacia la Grieta abierta más cercana o al Portal Dorado. Hit-stop (35 ms al rematar un Bruto con Rayo o crítico ≥30; 28 ms al golpear al jefe, máx. cada 0,3 s) + vibración. `guide.js`: mini-guía de 3 burbujas en la primera partida.
- **PWA lista para publicar:** `manifest.json` (standalone, horizontal desde v2.1, #6EC85E), íconos 512/192 + `apple-touch-icon` 180, rutas relativas (`base: './'`) y Service Worker generado en cada build (`pwa/precache-plugin.js`) que precarga todo el juego: carga instantánea y juego sin internet tras la primera visita. Sirve igual en Netlify, Vercel o GitHub Pages.
- **v2.0 — Pro Mobile Edition (Santuario, Vestidor y Misiones):**
  - *Flujo:* Título → Prólogo (solo la 1.ª vez; `story.js`, 3 viñetas de cómic con "Siguiente" / "Saltar") → **El Santuario** (`lobby.js` + `lobby.css`) → elegir modo → JUGAR. En la pausa de cualquier modo: "VOLVER AL SANTUARIO". El mundo queda congelado mientras el Santuario está abierto.
  - *Santuario:* pradera viva en Canvas (pasto que se desliza, luz horneada en caché, motas arcoíris) y Kromi en su pedestal con el color y el accesorio equipados. Tocar a Kromi: salto con squash & stretch, cara de ataque, chispas de color y sonido feliz (`sfxJoy`). Barra superior: Nivel de Pintor + barra de XP, Esencia, racha diaria y Ajustes (sonido, vibración, ver prólogo, reiniciar progreso). Botón lateral **CÓDICE** (`codex.js`): Fragmentos de Memoria y Bestiario con los sprites de los enemigos derrotados y su conteo. Barra inferior con 4 pestañas: SANTUARIO, VESTIDOR, MEJORAS (la tienda de siempre) y MISIONES, con punto rojo cuando hay algo para reclamar o comprar.
  - *Modos:* **Aventura** (el mundo, siempre disponible) · **Asalto Rápido** (arena de 3 oleadas: Esencia + 40 XP, no purifica) · **Jefe: Tintero Mayor** (se desbloquea al sellar las 2 Grietas; revancha = 60 de Esencia) · **Abismo Infinito** (tras vencer al jefe: oleadas sin fin con más enemigos y +10 % de vida por oleada; cada oleada da +20 % de vida, Esencia y 10 XP; récord guardado).
  - *Progreso (`progress.js`):* XP por Gotero 2, Manchador 4, Bruto 8, Tintero 200, Grieta 60, Asalto 40, oleada del Abismo 10 y misiones 35–50. El nivel N pide 100 + 50·N. Racha: +1 si jugaste ayer, vuelve a 1 si te saltaste un día (fecha local).
  - *Vestidor (`customization.js`):* Menta Original (gratis), Fresa Coral 30, Cian Glacial 30, Oro Solar 50, Lavanda Cósmica 70, Prisma Iridiscente 150. Accesorios: Boina 40, Lentes Arcoíris 60, Sombrero de Mago 90, Halo Prisma (desde v2.2 se gana llegando a la Oleada 10 del Abismo) y Corona del Tintero (se gana al vencer al jefe). Al tocar un artículo Kromi se lo prueba en vivo.
  - *Misiones diarias (`missions.js`):* la fecha local (AAAA-MM-DD) elige 3 misiones de forma determinística entre 9 tipos (enemigos, cristales, Rayo Arcoíris, arenas, zonas de tinta limpiadas [8 manchas de color sobre suelo corrupto = 1 zona], Brutos, Esencia y, desde v2.2, Reacciones Cromáticas y Escudos de Color rotos). Avanzan en vivo en cualquier modo (toast al completarlas); RECLAMAR da Esencia + XP. Reclamar las 3 abre el Cofre Diario (+60 de Esencia).
  - *Guardado:* `kromi_save_v1` pasa a `v: 2` con migración segura: se agregan los campos nuevos y nunca se borra progreso. Quien ya jugaba no ve el prólogo, y si ya había vencido al jefe recibe la Corona.
- **v2.1 — Landscape Twin-Stick:**
  - *Horizontal obligatorio:* `orient.js` (aviso de giro + bloqueo de orientación), `manifest.json` con `"orientation": "landscape"`, vista lógica 1066×600 y unidad de interfaz `--u` = min(ancho/760, alto/400) calculada en `canvas.js`.
  - *Twin-stick:* `input.js` reescrito (joystick de movimiento en la mitad izquierda + stick de disparo con toque/arrastre, multitáctil por `pointerId`; mouse y teclado en PC; se quitó el doble toque para el dash). `player.js`: prioridad stick manual → mouse → auto-apuntado. `render/aim.js`: línea guía punteada animada.
  - *HUD de combate:* vida + pigmentos arriba a la izquierda, Oleada/Esencia/Pausa arriba a la derecha, barra del jefe delgada arriba al centro, Rayo y Dash en arco alrededor del stick de disparo, "ENTRAR A GRIETA" abajo al centro. Paneles de pausa, victoria, derrota y Mundo completado en 2 columnas (información | acciones). Toast = píldora compacta arriba al centro que nunca tapa los botones de cerrar.
  - *Santuario:* barra superior delgada (Nivel/XP, racha, Esencia, Ajustes); columna izquierda de accesos (Vestidor, Mejoras, Misiones, Códice, con puntos rojos); Kromi grande al centro sobre su pedestal; selector de modos 2×2 + JUGAR gigante abajo a la derecha. Vestidor partido (Kromi a la izquierda ~42 %, pestañas Gelatina/Accesorios + Comprar/Equipar a la derecha ~58 %). Misiones, Mejoras, Códice y Ajustes en paneles panorámicos de 2 columnas. Prólogo con la viñeta a la izquierda y el texto + botones a la derecha; título con el logo a la izquierda y JUGAR a la derecha.
  - *Arena 1440×900:* 4 coberturas en los cuadrantes, jefe arriba al centro, Kromi abajo al centro. El guardado no cambia (`v: 2`).
- **v2.2 — Reacciones y Bendiciones:**
  - *Combate:* Reacciones Cromáticas (Tormenta, Vapor, Solar) y Escudos de Color (`reactions.js`), 2 misiones nuevas.
  - *Suelo:* Deslizamiento sobre pintura propia reciente (`world.js`) y Charcos de Tinta Oscura que ralentizan y se limpian a disparos (`inkpools.js`).
  - *Kromi:* masa dinámica (+20 %), embestida que aturde Goteros y parry "Tragar Tinta" (`player.js`).
  - *Roguelite:* cartas de Bendición Prisma (8 bendiciones, Nv 1–3, `blessings.js` + `hud.js`), Bruto Rey cada 5 oleadas del Abismo y Halo Prisma al llegar a la Oleada 10.
  - *Peso:* `scripts/optimize-assets.mjs` (sharp) → arte en WebP; precaché de la PWA de 7.1 MB a ~0.9 MB. El guardado sigue en `v: 2` (sin campos nuevos obligatorios).
- **v2.3 — Animación frame-by-frame de Kromi:**
  - *Recorte automático:* `npm run slice-kromi` (`scripts/slice-kromi.mjs`, sharp) lee `raw-assets/kromi-sheet-raw.png`, ignora la franja de textos (9 %), quita el fondo por flood-fill desde los bordes (los blancos internos —ojos, brillos— se conservan), agrupa gotitas con su frame, recorta los efectos pintados que el juego ya dibuja (bola del escupitajo, chorro del arcoíris más allá de la boca) y alinea todo con pivote inferior-centro en celdas por estado (más anchas en dash). Salidas: `kromi-atlas.webp`, `kromi-atlas.json` (`x, y, w, h, anchorX, anchorY` + `top` = coronilla y `bw` = ancho del cuerpo) y `raw-assets/debug-slice-check.png`.
  - *Máquina de estados (`animator.js`):* prioridad hurt (12 FPS, una vez) > rainbow (12 FPS: entra con 1–2, mantiene el 3 mientras dura el chorro y cierra con 4–5) > dash (16 FPS; Kromi mira hacia donde embiste) > attack (14 FPS; disparos seguidos vuelven al frame de carga) > move (11 FPS, ×1,35 en Deslizamiento y según la velocidad) > idle (6 FPS con pausa natural de 0,8–2,6 s entre parpadeos). `player.js` solo encola eventos (`hurtQ`, `dashQ`, `atkQ`).
  - *Render (`render/kromi.js`):* escala única (el idle 1 mide R·2,55 como antes), teñido por frame de las 6 gelatinas con caché LRU de 120 canvases (`render/tint.js`) y presupuesto de un teñido nuevo por frame + precalentado; anclaje vivo de accesorios con la coronilla y el ancho del cuerpo de cada frame. Sin atlas → Kromi procedural.
  - *Santuario:* idle sobre el pedestal; al tocarlo, move mientras rebota.
- **v2.4 — Enemigos animados:**
  - *Recorte:* `npm run slice-enemies` (`scripts/slice-enemies.mjs`) con el mismo núcleo que Kromi (`scripts/lib/slice-core.mjs`: flood-fill exterior, componentes por fila, pivote inferior-centro). 4 atlas (160/180/200/280 px por cuadro, ~290 KB en total) y `raw-assets/debug-enemies-check.png`. Se recortan los proyectiles pintados (bola y bocanada del Manchador, chorro y gotas de la ráfaga del jefe): el juego dispara los suyos.
  - *Sincronía (`animator.js` → `animateEnemy`):* los cuadros de ataque salen del temporizador de la IA: aviso = cuadros 1–2, golpe = cuadro 3 en el mismo instante en que sale el proyectil/impulso/impacto, recuperación = cuadro 4. Manchador: se infla 0,4 s y escupe. Gotero: saltito (aviso 0,3 s, impulso 0,2 s). Bruto: baja los cuernos 0,45 s y embiste 0,42 s (también la onda del Bruto Rey). Tintero: aplastón (agachado → salto → impacto al aterrizar → de pie), ráfaga (se infla → escupe los 3 proyectiles → cierre), rugido, embestida (agachado + carrera a 16 FPS) y mareo al chocar con el muro.
  - *Golpe y derrota:* golpe recibido = hurt 1 durante 0,15 s (no interrumpe un aviso); aturdido = hurt 2 (mareo) mientras dure. A 0 PV reproducen salpicadura y charco 0,45 s y se desvanecen (sin colisión ni daño); el Tintero se derrite y deja 1,5 s el charquito triste con corona mientras explota el arcoíris.
  - *Peso:* precaché de la PWA ~1,4 MB.
- **v2.5 — Música dinámica + Beta pública:**
  - *Motor (`src/music.js`, sin archivos de audio):* secuenciador con anticipación (planifica notas 150 ms por delante con un temporizador de 40 ms, así un cuadro lento no corta el ritmo). Sintetizador suave: pulsos triangulares con brillo de campana (marimba/kalimba), bajo redondo (seno + triángulo), colchón de acordes lento y percusión arcade ligera de ruido filtrado. Todo pasa por filtros pasa-bajos: nada chillón.
  - *3 pistas reactivas con fundido cruzado de 0,6 s:* **Santuario/Exploración** 104 BPM en Do mayor (kalimba + eco de corchea con puntillo); **Combate** 128 BPM en La menor (bajo en corcheas, arpegio en semicorcheas, melodía en la segunda mitad), suena en Grietas, Asalto y Abismo; **Jefe** 136 BPM en Re menor (bajo sincopado, acordes cortos, redobles de tom). En la **Fase 2** del Tintero (<50 % PV) acelera un 6 % y suma hi-hats en semicorcheas, bombos extra y un arpegio agudo.
  - *Mezcla (`src/audio.js`):* dos buses independientes, Música y Efectos. En Pausa los efectos se silencian y la música baja al 25 %; al ocultar la pestaña o la app (`visibilitychange`) todo se silencia y el AudioContext se suspende (cero CPU en segundo plano). Con la música apagada el secuenciador se detiene por completo. La música arranca en el primer toque (desbloqueo de iOS/Android).
  - *Ajustes:* interruptores independientes **Música (BGM)**, **Efectos (SFX)** y **Vibración**, guardados en `localStorage` (los guardados viejos con "silencio" se migran). El menú de Pausa también tiene MÚSICA y EFECTOS por separado. Etiqueta discreta de versión (`VERSION_LABEL` en `src/config.js`, hoy "v3.1 Beta").
  - *Despliegue:* `public/_headers` (Netlify) y `public/vercel.json` evitan que el navegador guarde en caché `sw.js`, `manifest.json` e `index.html`, así cada versión nueva llega a los testers.
- **v2.5.1 — Toques de menú más firmes (Beta):** `src/tap.js` activa los botones de menú al levantar el dedo (tolera ~26 px de deslizamiento y descarta el click nativo duplicado); antes un toque con un pequeño deslizamiento se perdía y había que repetirlo. Los controles de juego (sticks, Rayo, Dash) no cambian (`data-hold`). Con Ajustes, Códice o Tienda abiertos, la escena del Santuario se redibuja ~4 veces por segundo en vez de 60.
- **v3 — Roguelite (Beta local, sin publicar):**
  - *Arte (`npm run slice-overhaul`, `scripts/slice-overhaul.mjs`):* recorta la lámina 4×4 `raw-assets/sprites-overhaul.png` por caja de transparencia en 16 WebP (374 KB): 8 cartas (`card_*`), 3 reacciones (`reac_vapor/storm/solar`), `btn_dash`, `prop_barrel`, `prop_barrel_broken`, `item_heart`, `item_essence`. Control visual en `raw-assets/debug-overhaul-check.png`. En el DOM se usan con `imgOr()` (si una imagen falta, aparece el emoji/SVG de respaldo).
  - *Barriles destructibles (`barrels.js`):* 3–6 por sala en Grietas, Asalto y Abismo (y los del mapa). Disparos, explosiones y Dash los dañan; al romperse sueltan astillas y pintura en 0,25 s y dejan manchas. Botín: 25 % Corazón (+25 % PV, destello verde y "+N PV"), 40 % Esencia (+5), 35 % Pintura (rellena al instante un color al azar: "¡ROJO LLENO!").
  - *Runs por salas (`rooms.js`):* **Combate → Combate → 🎁 Tesoro → ☠ Élite → 👑 Jefe**, con un indicador de ruta arriba al centro ("SALA n · TIPO" y enemigos restantes). El Tesoro es un cofre que cura 35 % y ofrece cartas Épica o mejores. En Élite los enemigos son más grandes (×1,22), con ×1,7 de vida, aura morada y 60 % de escudos. El Jefe de Grietas y Asalto es el **Bruto Rey** con escolta y música de jefe; el Tintero Mayor sigue siendo el jefe final del mundo. El Abismo repite el ciclo de 5 salas con dificultad creciente ("CICLO n").
  - *Rareza de cartas (`blessings.js`):* fija por carta, con pesos de oferta 60/30/10. **Común** (azul/verde): Gigantes, Recarga Veloz, Estómago Doble. **Épica** (brillo morado): Triple, Vampiro, Volátiles. **Prismática** (oro animado con chispas): Dash Explosivo, Arcoíris 360°. Elegir una carta que ya tienes la sube de nivel (Nv1→3, con aviso "NV a → b"). **🎲 Cambiar:** 1 reroll gratis por run (cambia las 3 cartas; R en PC).
  - *Alquimia (`alchemy.js`, pestaña del Códice):* Vapor (Cian+Rojo) y el Dash, libres desde el inicio. **Tormenta** (Cian+Oro) se desbloquea al sellar la primera Grieta. **Solar** (Rojo+Oro) y el **Parry "Tragar Tinta"** se desbloquean al vencer al Tintero Mayor. Los desbloqueos se derivan del progreso guardado, así que las partidas viejas los reciben de forma retroactiva. Una reacción bloqueada no detona: la marca nueva reemplaza a la vieja y, la primera vez en la sesión, se muestra "¡BLOQUEADA!" con el aviso "🔒 Se desbloquea al…". Con Esencia se compran mejoras permanentes por reacción: **Daño** +15 % por nivel y **Radio** +10 % por nivel (radio de Vapor y del charco Solar, alcance de los saltos de Tormenta), 5 niveles cada una (30/60/100/160/240).
- **v3.1 — Pulido final del Mundo 1 (Beta local, sin publicar):**
  - *Música dinámica:* se mantiene el motor de v2.5 (`music.js`, 3 pistas a 104/128/136 BPM con crossfade de 0,6 s, Fase 2 del Tintero +6 % y capa rítmica extra, pausa al 25 %, silencio en segundo plano, desbloqueo al primer toque, Ajustes Música/Efectos/Vibración). Novedad: el tema de Jefe arranca justo con la entrada del jefe.
  - *Entrada de jefe:* al llegar al Tintero Mayor (su combate) o al Bruto Rey (Sala 5 de Grietas, Asalto y cada ciclo del Abismo), la simulación y los controles se congelan 1,4 s; entra deslizando una franja caricaturesca a rayas del color del jefe con su sprite (el Bruto Rey con corona), el título "¡EL TINTERO MAYOR!" / "¡EL BRUTO REY!", sacudida de cámara, rugido y vibración (`hud.js → showBossIntro`, estado `bossIntro` en `dungeon.js`).
  - *Combo / Flujo (`combo.js`):* medidor bajo la barra de vida que sube con cada baja, Reacción Cromática o Parry con Dash. Se corta al recibir daño ("¡ROTO!", tachado y con temblor) o tras 6 s sin acción ("¡SE ENFRIÓ!"); una barrita muestra el tiempo que queda. Niveles: x2 COMBO · x5 ¡FLUJO! (texto arcoíris, +50 % de Esencia y XP en las bajas, aura arcoíris bajo Kromi) · x10 ¡PRISMÁTICO! (late y celebra con fanfarria).
  - *Sala 3 — Descanso (`events.js`):* reemplaza al cofre del Tesoro. Aparecen dos altares a la altura de Kromi, cada uno con orbe, ícono, nombre y efecto; caminar hasta uno lo elige y el otro se apaga (un altar solo se arma cuando Kromi sale de su círculo, para no elegir sin querer). Pares al azar: **Fuente Arcoíris** (cura 60 %) vs **Yunque Prisma** (+1 nivel a una carta equipada al azar; sin cartas mejorables regala una nueva), o **Recarga Total** (Rayo Arcoíris listo) vs **Cofre Maldito** (carta Prismática garantizada y luego despiertan 2 Brutos; al vencerlos, "¡MALDICIÓN ROTA!"). En la ruta el nodo es ✨ Descanso.
  - *Datos listos para el Mundo 2 (`src/data/`):*
    - `biomes.js`: el bioma Pradera Prisma (paleta del suelo, flores, texturas, props, mapa del mundo con caminos/zonas/decorado, plantilla de arena con muros/arbustos/charcos, estadísticas de Gotero/Manchador/Bruto, jefe del mundo, jefe de sala y pistas de música). `setBiome(id)` cambia el bioma activo.
    - `rooms.js`: ruta, tipos de sala, oleadas, Élite, escudos, crecimiento del Abismo, barriles por sala y los eventos de Descanso.
    - `bosses.js`: Tintero Mayor (estadísticas, patrones de ataque y presentación) y Bruto Rey (escalas, onda de tinta, escolta y presentación).
    - `config.js`, `world.js`, `assets.js`, `enemies.js`, `rooms.js` y `dungeon.js` leen de ahí sin cambiar cómo se juega.
- **v3.2 — Entrega A: arte final, cámara y controles (Beta local, sin publicar):**
  - *Arte (`npm run slice-world2` → `scripts/slice-world2-and-final.mjs`):* atlas de **Prismato** (move · attack · hurt · defeat) y de **La Reina de Cristal** (move · beam · nova · hurt · defeat) recortados por flood-fill exterior sin perforar blancos internos (rayos pintados recortados cerca de la mano: el juego dibuja los suyos); 12 sprites del pack final con "color a alfa" solo en el fondo exterior (halos suaves conservados): `crystal_violet`, `crystal_emerald`, `btn_shoot`, `btn_rainbow`, `reac_crystal`, `reac_nova`, `reac_acid`, `reac_eclipse`, `portal_luz`, `portal_alquimia`, `portal_tinta`, `prop_fountain`; y `tile-crystal.webp` / `prop-crystal.webp` para el Jardín de Cristal. Los originales pesados (~7 MB) quedan en `raw-assets/`.
  - *HUD:* Disparo (`btn_shoot`) y Arcoíris (`btn_rainbow`) ilustrados junto al Dash; la Fuente Arcoíris del Descanso usa `prop_fountain`.
  - *Mundo ×1,5 por lado* (2400×3600, ≈2,25× de área): caminos, zonas, puzles, tótems y props se escalan desde el lienzo de diseño (`map.design` + `mapPt` en `data/biomes.js`).
  - *Controles:* botones instantáneos, retardo de puntería de 110 ms, Joystick/Cruceta, textos solo móviles (ver §3).
- **v3.2 — Entrega B: MEJORAS unificadas, progresión de Alquimia, pasivas y Rutas (Beta local, sin publicar):**
  - *MEJORAS con 3 sub-pestañas (`shop.js`):* **ESTADÍSTICAS** (las 5 mejoras de §8), **ALQUIMIA** (fórmulas ilustradas de Vapor/Tormenta/Solar + Dash/Parry, con mejora permanente de Daño y Radio pagada con Esencia; sale del Códice) y **PALETA (3/3)**.
  - *Desbloqueo progresivo (`alchemy.js`, `unlocks.js`):* una partida nueva empieza solo con **¡VAPOR!** (Cian+Rojo). **¡TORMENTA!** (Cian+Oro) al sellar la Grieta 1 *o* superar por primera vez una Sala 4 (Élite) en cualquier modo. **¡SOLAR!** (Rojo+Oro) y el Parry «Tragar Tinta» al vencer al Tintero Mayor. Cada desbloqueo muestra una tarjeta celebratoria (imagen, receta y explicación) que pausa el juego; los guardados viejos conservan lo que ya tenían sin recibir tarjetas repetidas (`seenUnlocks`).
  - *Mini-tutorial de Alquimia:* la primera vez que entras a combate (o abres ALQUIMIA) aparece una banda inferior de 2 pasos animados — «1) Marca a un enemigo con un color → 2) Cambia rápido arriba del disparo y pégale con otro color para detonar Alquimia» — con botón **ENTENDIDO** (`alchTut`; quien ya había combatido no lo ve).
  - *PALETA (3/3) (`palette.js`):* de los colores desbloqueados se equipan 3 antes de jugar (solo en el Santuario). Muestra los 3 huecos, la lista de colores (Violeta y Esmeralda aparecen con candado hasta ganarlos en el Jardín de Cristal) y un recuadro de **Reacciones activas** según los 3 elegidos. En partida, cristales del mapa, los 3 botones en arco sobre el disparo y los Escudos de Color enemigos usan exactamente esos 3 (`PIGMENT_KEYS` se ajusta en el sitio).
  - *Pasivas de las 6 gelatinas (`passives.js`, visibles en el Vestidor):* Menta +10 % carga Arcoíris · Fresa Coral +15 % daño y radio del Rojo · Cian Glacial +15 % velocidad en pintura y Dash −0,25 s · Oro Solar +25 % Esencia y +1 rebote del Oro · Lavanda Cósmica +25 % daño de Reacciones · Prisma Iridiscente +1 Cambio de cartas gratis y +10 % de probabilidad de Carta Prismática.
  - *Rutas de portal (`routes.js`, `data/routes.js`):* en Grietas y Asalto Rápido, tras la Sala 1 y la Sala 2 aparecen 2 de 3 portales ilustrados; Kromi entra caminando al que prefiera. **Ruta Luz:** cura 30 % y ×2 corazones de barril. **Ruta Alquimia:** cartas Épicas o mejores y +25 % daño de Reacciones. **Ruta Tinta:** 50 % de enemigos Élite, más charcos de tinta, ×1,5 Esencia y +15 puntos de Prismática. El efecto dura hasta la siguiente elección.
  - *Epílogos (Códice › Epílogos 1/3 · 2/3 · 3/3):* el portal elegido tras la Sala 2 decide el final; al completar la run se desbloquea su epílogo (Luz, Alquimista o Tinta) con tarjeta «EPÍLOGO DESBLOQUEADO (n/3)».
- **v3.2 — Entrega C: Mundo 2 «Jardín de Cristal» (Beta local, sin publicar):**
  - *Modo JARDÍN DE CRISTAL (Santuario, tarjeta ancha bajo los otros 4):* incursión de 5 salas (Combate → Combate → Descanso → Élite → Reina). Se desbloquea al vencer al Tintero Mayor o con **Ajustes › Probar Mundo 2** (`tryW2`). Sin Rutas de portal (son propias de la Pradera).
  - *Piel de arena (`world.js` → `setArenaSkin`):* la misma arena se viste con `tile-crystal.webp` de suelo (también fuera de los muros) y `prop-crystal.webp` como cobertura en lugar de arbustos; al salir vuelve a la Pradera. Datos del bioma en `data/biomes.js` (`JARDIN`: oleadas, enemigos, colores por sala).
  - *Prismato (`prismato-atlas`):* tinta cristalizada que guarda distancia (190–290) como el Manchador, se infla 0,45 s y dispara una **ráfaga de 2 esquirlas** de cristal (re-apunta entre ambas; se pueden tragar con el Parry). 85 PV, 3 de Esencia, 5 XP. Bestiario.
  - *La Reina de Cristal (`queen.js`, `boss-reina-atlas`), jefa de la Sala 5:* entrada cinemática, 2100 PV y barra de jefe. **Fase 1:** flota a media distancia, abanico de 3 esquirlas y **Rayo Prisma** (carril lila de aviso 1 s con dirección fija → rayo de 0,6 s). **Fase 2 (<50 %):** más rápida, **Nova** (círculo de aviso → estallido cercano + anillo de 14 esquirlas) e invoca Prismatos (máx. 3). Escolta: 2 Prismatos. Recompensa: **220 de Esencia** la primera vez (80 en revancha), 240 XP y la Alquimia **¡ECLIPSE!**.
  - *Pigmentos nuevos (se ganan al superar la Sala 2 y la Sala 4 del Jardín, con tarjeta «¡NUEVO COLOR!»; se equipan en MEJORAS › PALETA):* **Violeta** (perforante: atraviesa hasta 3 enemigos) y **Esmeralda** (disparo lento que deja un charco ácido que corroe y **derrite Escudos de Color**). Cristales, orbes del arco, icono de disparo, anillo del Rayo y escudos usan los 3 colores equipados.
  - *Reacciones nuevas (`reactions-w2.js`, `acid.js`, mejorables en ALQUIMIA):* **Cristalización** (Cian+Violeta: congela 2 s al objetivo y a sus vecinos; jefes solo se frenan) · **Supernova** (Rojo+Violeta: vórtice 0,9 s que atrae y luego explota) · **Ácido** (Oro+Esmeralda: nube tóxica 4 s que corroe y derrite escudos) · **Eclipse** (Violeta+Esmeralda: daño masivo al objetivo y su entorno y cura 18 PV a Kromi). Las combinaciones que no forman reacción reemplazan la marca anterior.
- **v3.3 — Disfraces integrados (Beta local, sin publicar):**
  - *Arte (`npm run slice-costumes`, `scripts/slice-costumes.mjs`):* 2 hojas sobre blanco en `raw-assets/` → 6 retratos (`portrait_*`) y 12 piezas curvas (`hat_*`, `body_*`) en `public/assets/sprites/costumes/` (WebP, ~276 KB). El fondo se quita con flood-fill desde los bordes de cada celda (los blancos interiores no se perforan; el halo y las alas conservan su brillo). Hoja de control: `raw-assets/debug-costumes-check.png`. Los accesorios sueltos de v2 se retiran (`hat-crown.webp` queda para el Bruto Rey y la entrada del Jefe).
  - *6 Sets Completos + «Sin disfraz» (`data/costumes.js`):* Pintor Maestro (boina + bufanda con pincel) · Cyber Arcade (visor + audífonos) · Mago Prisma (sombrero + capa) · Rey de Cromalia (corona + capa real) · Caballero Cristal (tiara + hombreras) · Serafín Prisma (halo + alas).
  - *Render en 3 capas (`render/costume.js`):* 1) **trasera** (capas, alas, hombreras, manto del mago) con retraso de muelle de ~2,6 px opuesto al movimiento (más en el Dash) y aleteo de las alas; 2) **cuerpo** de Kromi; 3) **sombra de contacto** curva `rgba(20,35,65,0.28)` bajo boina, sombrero, corona, tiara, bufanda y cuello del mago; 4) **delantera/cabeza**. Las piezas se anclan al **perfil real de cada frame** del atlas (centro y ancho del cuerpo en 11 alturas, calculado una vez al cargar), así siguen la cabeza en los 34 frames, el squash & stretch, el volteo y el parpadeo de daño. El color de gelatina no tiñe las piezas. Sin sprite → respaldo procedural de la pieza de cabeza.
  - *Vestidor Pro (pestaña DISFRACES):* tarjetas en 2 columnas con retrato, nombre, ventaja en píldora de 1 línea y estado: EQUIPADO · TUYO · precio para COMPRAR · candado con progreso del Logro y barra (p. ej. «14/25 Reacciones»). Al tocar, Kromi se lo prueba en el pedestal.
  - *Ventajas (`customization.cosPerk`):* Pintor Maestro (60 Esencia) +10 % radio de los charcos de pintura · Cyber Arcade (110) +8 % velocidad de los proyectiles · Mago Prisma (Logro: 25 Reacciones de Alquimia) +10 % radio de Reacción · Rey de Cromalia (Logro: vencer al Tintero Mayor) +15 % Esencia de cofres, barriles y Cofre Diario · Caballero Cristal (Logro: vencer a la Reina de Cristal) +15 de vida máxima al iniciar la incursión · Serafín Prisma (Logro: Oleada 10 del Abismo) +10 % velocidad de recarga del Dash.
  - *Logros:* contador de por vida `save.reacts`. La primera vez que se cumple uno: aviso festivo arriba «¡LOGRO DESBLOQUEADO! Nuevo disfraz disponible en el Vestidor» con el retrato (en cola si hay varios) y punto rojo en VESTIDOR; al abrirlo va directo a DISFRACES con la insignia ¡NUEVO!.
  - *Migración (`storage.js`):* `cos.sets`/`cos.set` nuevos; los accesorios comprados o ganados pasan a su set (Boina→Pintor, Lentes→Cyber, Sombrero→Mago, Corona→Rey, Halo→Serafín) y el equipado se respeta. Los Logros ya cumplidos antes no lanzan aviso pero sí encienden el punto rojo si el set es nuevo. `cos.hats` se conserva intacto.
- **Sprint futuro (Empaquetado):** configuración de Capacitor para Android/iOS.

## 7. Historia Ligera y Biomas
- **Premisa:** El Reino de Cromalia perdió sus colores cuando la **Gran Mancha** se derramó sobre los patios antiguos y abrió Grietas de Tinta. **Kromi**, la última gota viva del Prisma Original, despierta para absorber los pigmentos dispersos, sellar las grietas y devolverle la vida al mundo.
- **Narrativa sin texto pesado (Fragmentos de Memoria):** Al purificar tótems o sellar una Grieta, aparece un banner flotante caricaturesco de 1–2 líneas (3.5 s, sin pausar el ritmo) revelando pistas del mundo. Ejemplo: *"Aquí los artesanos mezclaban el rocío solar... antes de que el gris lo apagara todo."*
- **Progresión de 3 Biomas:**
  1. **Pradera Prisma (Mundo 1 — Completo en Sprint 4):** Pasto verde, caminos de adoquines lavanda, barriles, arbustos, 2 Grietas de Tinta, 3 puzles de color y el jefe *El Tintero Mayor*. Enseña recolección, colores, oleadas base y el uso de cada color.
  2. **Jardín de Cristal (Mundo 2 — Entrega C):** incursión de 5 salas desde el Santuario con suelo y cristales propios, el Prismato, los colores Violeta y Esmeralda, 4 Alquimias nuevas y la jefa *La Reina de Cristal* (ver §6, v3.2 Entrega C).
  3. **Patio de Obsidiana (Mundo 3 — Futuro):** Ruinas de piedra antigua, calabozos de 5 oleadas y un jefe propio (El Tintero Mayor pasó a ser el jefe del Mundo 1).

## 8. Tienda de Mejoras Permanentes (Esencia Cromática)
Guardado automático en `localStorage` (`kromi_save_v1`). Botón de tienda accesible desde el mundo principal (cuando no hay combate activo) y tras completar un calabozo.

| Mejora | Efecto por nivel | Niveles | Costo en Esencia |
| :--- | :--- | :---: | :--- |
| **Estómago Prisma** | +20% capacidad de pigmento (disparas más antes de recargar) | 1 → 5 | 25 / 50 / 90 / 150 / 230 |
| **Imán Cromático** | +25% radio de absorción de cristales y esencia | 1 → 5 | 20 / 45 / 80 / 130 / 200 |
| **Chorro Arcoíris** | +0.6 s de duración y +15% daño del Rayo Arcoíris | 1 → 5 | 35 / 70 / 120 / 190 / 280 |
| **Corazón Gelatina** | +25 HP máximo y curación completa al mejorar | 1 → 5 | 25 / 55 / 95 / 150 / 220 |
| **Rebote Veloz** | +8% velocidad de movimiento de Kromi | 1 → 5 | 30 / 60 / 100 / 160 / 240 |
