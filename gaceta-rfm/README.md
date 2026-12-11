# Gaceta Escolar · Secundaria Estatal Mixta "Ricardo Flores Magón"

## Puesta en marcha
1. `npm install`
2. `cp .env.example .env` y completar `JWT_SECRET`, `GEMINI_API_KEY`, `EDITOR_KEY`, `ADMIN_KEY` (`GEMINI_MODEL=gemini-3.5-flash-lite`).
3. `npm start` → http://localhost:3000

## Estructura
- `server.js` API, seguridad, roles, foro, noticias, reportes, usuarios, auditoría, IA · `store.js` persistencia
- `public/` interfaz: `app.js`, `admin.js`, `legal.js`, `styles.css`, `assets/logo.png` (escudo armonizado) y `logo-original.jpg`
- `docs/` esquema PostgreSQL y guía de migración · `scripts/json-to-pg.js`
- `data/` (se crea al iniciar): `db.json`, `audit.log` (cadena SHA-256), `uploads/`

## Cómo probar cada función
1. **Registro con consentimiento:** Registrarse exige dos casillas (términos y consentimiento de tutor/mayoría de edad). Sin ellas el servidor responde 400.
2. **Acceso editorial/administrador:** iniciar sesión → "Acceso editorial" → `EDITOR_KEY` (editor) o `ADMIN_KEY` (administrador).
3. **Administración → Usuarios:** listar cuentas, ver historial, suspender/reactivar (la sesión cae de inmediato; el inicio de sesión devuelve 403) y eliminar (anonimizando o purgando publicaciones). No se puede actuar sobre la propia cuenta.
4. **Resoluciones oficiales:** como editor, abrir un hilo y cambiar el estado a "Desmentido Oficialmente" o "Reporte Atendido"; el texto de resolución es obligatorio y aparece destacado en el hilo, en el listado y en la portada.
5. **Reportes:** botón "Reportar" en hilos y respuestas (motivo estructurado, máx. 5 por hora, sin duplicados). El usuario ve su seguimiento en "Mis reportes"; el administrador lo gestiona en Administración → Reportes (estado, nota y retiro opcional de la publicación).
6. **Filtros:** en Noticias y Foro, combinar tema, subtema, estado, orden y palabra clave; "Limpiar filtros" restablece.
7. **Lectura enfocada:** en una noticia, "Lectura enfocada" oculta la interfaz; "Copiar cita formal" copia la referencia.
8. **Redacción:** proporción (16:9, 4:3, 1:1, 3:4), acercamiento, encuadre, giro, filtros, formato ampliado (negrita, cursiva, listas numeradas, cita con fuente, separador, etiquetas de verificación) y contador de lectura.
9. **Legal:** `#/legal` (accesible antes de iniciar sesión).
