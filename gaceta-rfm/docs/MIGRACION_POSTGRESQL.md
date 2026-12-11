# Migración de JSON a PostgreSQL

**Estado actual.** Toda la lógica de negocio opera sobre un objeto `db` en memoria que `store.js` carga y guarda (`data/db.json`, escritura atómica). Es adecuado para un plantel con tráfico bajo y una sola instancia del servidor.

**Esquema.** `docs/schema.sql` define las tablas equivalentes (usuarios, noticias, reacciones, hilos, respuestas, votos, reportes, ajustes).

**Pasos recomendados**
1. Crear la base y aplicar el esquema: `psql "$DATABASE_URL" -f docs/schema.sql`
2. Instalar el cliente: `npm i pg`
3. Importar los datos existentes: `DATABASE_URL=postgres://... node scripts/json-to-pg.js`
4. Sustituir el controlador de `store.js` por uno que lea/escriba PostgreSQL. Dos rutas:
   - *Rápida:* mantener el objeto en memoria y persistir con `INSERT ... ON CONFLICT` por colección en `save()`.
   - *Completa:* convertir cada acceso a `db.*` de `server.js` en funciones de repositorio asíncronas (los accesos están concentrados en las rutas `/api/*`). Es la opción necesaria si se ejecutan varias instancias.
5. Mantener `audit.log` como archivo de solo anexado (o tabla sin permisos de `UPDATE`/`DELETE`) para conservar la cadena de hashes.

`scripts/json-to-pg.js` no fue ejecutado contra un servidor real; pruébelo primero en una base de desarrollo.
