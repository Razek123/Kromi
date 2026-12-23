# Kromi · servidor de avisos

Cloudflare Worker (plan gratis) que avisa al celular del estudio, con el Panel Maestro cerrado, de cada **usuario
nuevo** y cada **compra**. Mismo diseño que el de Flux (`FLUX/push`).

- **Cuándo avisa:** al guardar el progreso, el juego llama a `/event` con la sesión del jugador
  (`src/firebase/studioPing.js`). El servidor lee los documentos de ese jugador y avisa una sola vez de lo nuevo.
- **Quién lo recibe:** solo dispositivos suscritos con la cuenta del estudio (`ADMIN_UID`, la misma de `isAdmin()`).
- **Qué guarda:** suscripciones push, los últimos 50 avisos (@usuario y paquete) y qué recibos ya se avisaron.
- **Llaves VAPID:** se generan solas la primera vez y viven en el Durable Object; no hay secretos que configurar.
- **Publicar:** `npx wrangler deploy` desde esta carpeta. Después, `GET /health` debe responder `ok`.
- **iPhone:** requiere el panel instalado en la pantalla de inicio (iOS 16.4 o posterior).
