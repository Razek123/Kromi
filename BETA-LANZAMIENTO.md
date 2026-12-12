# KROMI · Lanzamiento de la Beta Cerrada (Firebase)

Guía paso a paso para publicar la Beta Cerrada en Firebase Hosting. Pensada para seguirla en tu PC
(a mano o pidiéndosela a una sesión de Claude Code abierta en esta carpeta).

> **Nunca subas `main` para esto**: cada push a `main` publica la Beta pública en GitHub Pages,
> que se compila sin claves y mostraría «Configuración pendiente». La Beta Cerrada vive en Firebase Hosting.

## 0. Requisitos
- Node.js LTS (https://nodejs.org) y esta carpeta con el código de la rama `beta-local`.
- `npm install` dentro de la carpeta.

## 1. Proyecto de Firebase (consola web, una sola vez)
1. https://console.firebase.google.com → **Crear proyecto** (p. ej. `kromi-beta`). Anota el **ID del proyecto**.
2. **Authentication** → Comenzar → activa **Correo electrónico/contraseña** (sin registro público: las cuentas las crea el script).
3. **Firestore Database** → Crear base de datos → **modo producción** → región cercana.
   Las reglas (`firestore.rules`) las sube el deploy.
4. **Configuración del proyecto ⚙️ › General › Tus apps › `</>`** → registra una app web y copia `firebaseConfig`.

## 2. Archivos locales (NUNCA van a Git; ya están en `.gitignore`)
- **`.env.local`** en la raíz, con los valores del paso 1.4:
  ```
  VITE_FIREBASE_API_KEY=...
  VITE_FIREBASE_AUTH_DOMAIN=...
  VITE_FIREBASE_PROJECT_ID=...
  VITE_FIREBASE_STORAGE_BUCKET=...
  VITE_FIREBASE_MESSAGING_SENDER_ID=...
  VITE_FIREBASE_APP_ID=...
  ```
- **`scripts/serviceAccountKey.json`**: Configuración del proyecto › Cuentas de servicio › **Generar nueva clave privada**.
- **`scripts/testers-private.json`**: arreglo JSON con los correos reales de los testers, p. ej.
  `["tester@correo.com", "otro@correo.com"]`. Se pueden añadir más después y volver a correr el alta.

## 3. Alta de testers
```
npm run seed-beta -- --dry-run     # revisa la lista sin tocar nada
npm run seed-beta                  # crea cuentas + whitelist + recompensas de Fundador
```
- Genera `scripts/beta-credentials-private.csv` (correo, contraseña temporal `KROMI-XXXX-XXXX`, uid). **Privado.**
- Volver a correrlo es seguro: no cambia contraseñas existentes, no pisa el @usuario elegido y el CSV
  conserva las contraseñas ya generadas.
- Envía a cada tester **solo su** correo + contraseña por un canal privado.

## 4. Deploy (reglas de Firestore + Hosting)
```
npx firebase-tools login                              # abre el navegador: entra con tu cuenta de Google
npm run deploy:beta -- --project <ID-del-proyecto>    # build + firestore:rules + hosting
```
La Beta queda en **`https://<ID-del-proyecto>.web.app`**.

## 5. Verificar
1. Abre la URL en el celular → entra con una cuenta del CSV → elige @usuario → recibes las recompensas de Fundador.
2. Cierra la app/pestaña y vuelve a abrir: **la sesión sigue activa** (solo se cierra con «Salir»).
3. Juega una partida y revisa en Firestore › `player_progress/{uid}` que se guardó el progreso.
4. Un correo que no esté en la lista debe ver «Este correo no está autorizado en la beta cerrada de Kromi».

## Desactivar a un tester
Firestore › `beta_testers/{correo}` → `activo: false`. Su sesión se cierra en la siguiente apertura.
