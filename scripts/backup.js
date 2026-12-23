'use strict';
// Sauvegarde cohérente de la base : npm run backup  → backups/stade-AAAA-MM-JJ.db
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const src = process.env.DB_FILE || path.join(__dirname, '..', 'data', 'stade.db');
const dir = process.env.BACKUP_DIR || path.join(path.dirname(src), 'backups');
fs.mkdirSync(dir, { recursive: true });
const dest = path.join(dir, `stade-${new Date().toISOString().slice(0, 10)}.db`);
if (fs.existsSync(dest)) fs.unlinkSync(dest);
const db = new DatabaseSync(src);
db.exec(`VACUUM INTO '${dest.replace(/'/g, "''")}'`);
db.close();
const keep = Number(process.env.BACKUP_KEEP || 30);
const files = fs.readdirSync(dir).filter((f) => /^stade-\d{4}-\d{2}-\d{2}\.db$/.test(f)).sort();
for (const f of files.slice(0, Math.max(0, files.length - keep))) fs.unlinkSync(path.join(dir, f));
console.log(`Sauvegarde créée : ${dest}`);
