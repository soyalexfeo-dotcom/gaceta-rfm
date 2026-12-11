# Gaceta Escolar · Secundaria Estatal Mixta "Ricardo Flores Magón"

## Puesta en marcha
1. `npm install`
2. `cp .env.example .env` y completar `JWT_SECRET`, `GEMINI_API_KEY`, `EDITOR_KEY`, `ADMIN_KEY` (`GEMINI_MODEL=gemini-3.5-flash-lite`).
3. `npm start` → http://localhost:3000
4. Colocar el escudo oficial en `public/assets/logo.svg` (o cambiar la constante `LOGO` en `public/app.js`).

## Estructura
- `server.js`: API, seguridad, roles, foro, noticias, moderación, auditoría, IA (`/api/chat`, `/api/editor/assist`)
- `public/`: interfaz (`index.html`, `styles.css`, `app.js`)
- `data/`: se crea al iniciar (`db.json`, `audit.log` con cadena SHA-256, `uploads/`)

## Acceso editorial
Iniciar sesión como usuario registrado, abrir "Acceso editorial" e ingresar `EDITOR_KEY` (editor) o `ADMIN_KEY` (administrador y panel de contingencia).
