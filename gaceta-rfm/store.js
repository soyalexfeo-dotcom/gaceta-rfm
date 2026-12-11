'use strict';
/* Capa de persistencia. Controladores: json (predeterminado). Para PostgreSQL véase docs/MIGRACION_POSTGRESQL.md.
   Contrato: load(seedFn) -> objeto db en memoria; save(db) -> escritura atómica. */
const fs = require('fs'), path = require('path');
const DATA = process.env.DATA_DIR || path.join(__dirname, 'data');
fs.mkdirSync(DATA, { recursive: true });
const FILE = path.join(DATA, 'db.json');
module.exports = {
  DATA,
  load(seed) { return fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : seed(); },
  save(db) { const tmp = FILE + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(db)); fs.renameSync(tmp, FILE); }
};
