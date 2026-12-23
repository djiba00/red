'use strict';
// Équivalent de node:sqlite (DatabaseSync) au-dessus de sql.js.
class StatementSync {
  constructor(db, sql) { this.db = db; this.sql = sql; }
  _rows(params, limit) {
    const st = this.db.prepare(this.sql);
    try {
      st.bind(params.map((p) => (p === undefined ? null : p)));
      const rows = [];
      while (st.step()) { rows.push(st.getAsObject()); if (rows.length === limit) break; }
      return rows;
    } finally { st.free(); }
  }
  get(...p) { return this._rows(p, 1)[0]; }
  all(...p) { return this._rows(p); }
  run(...p) {
    this.db.run(this.sql, p.map((x) => (x === undefined ? null : x)));
    const changes = this.db.getRowsModified();
    const lastInsertRowid = this.db.exec('SELECT last_insert_rowid()')[0].values[0][0];
    globalThis.__demoDirty = true;
    return { changes, lastInsertRowid };
  }
}
class DatabaseSync {
  constructor() { this.db = new globalThis.__SQL.Database(globalThis.__demoBytes || undefined); }
  exec(sql) { this.db.exec(sql); }
  prepare(sql) { return new StatementSync(this.db, sql); }
  close() { this.db.close(); }
  export() { return this.db.export(); }
}
module.exports = { DatabaseSync };
