'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { hashPassword } = require('./security');

const SCHEMA = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin','gestionnaire','lecteur')),
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);

-- Tranches horaires du stade
CREATE TABLE IF NOT EXISTS slots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  label TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  price_weekday INTEGER NOT NULL CHECK (price_weekday >= 0),
  price_weekend INTEGER NOT NULL CHECK (price_weekend >= 0),
  active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reference TEXT NOT NULL UNIQUE,
  date TEXT NOT NULL,
  slot_id INTEGER NOT NULL REFERENCES slots(id),
  client_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  team TEXT,
  activity TEXT NOT NULL DEFAULT 'match',
  amount INTEGER NOT NULL CHECK (amount >= 0),
  status TEXT NOT NULL DEFAULT 'en_attente'
    CHECK (status IN ('en_attente','confirmee','annulee')),
  payment_status TEXT NOT NULL DEFAULT 'non_paye'
    CHECK (payment_status IN ('non_paye','paye')),
  payment_method TEXT,
  notes TEXT,
  source TEXT NOT NULL DEFAULT 'en_ligne',
  created_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  paid_at TEXT
);
-- Un seul créneau actif par date/tranche
CREATE UNIQUE INDEX IF NOT EXISTS ux_booking_slot
  ON bookings(date, slot_id) WHERE status <> 'annulee';
CREATE INDEX IF NOT EXISTS ix_booking_date ON bookings(date);

-- Journal comptable : recettes & dépenses
CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('recette','depense')),
  category TEXT NOT NULL,
  label TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount > 0),
  payment_method TEXT,
  booking_id INTEGER REFERENCES bookings(id),
  created_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS ix_tx_date ON transactions(date);

-- Clôtures mensuelles (verrouillage de la comptabilité)
CREATE TABLE IF NOT EXISTS closures (
  month TEXT PRIMARY KEY,
  total_recettes INTEGER NOT NULL,
  total_depenses INTEGER NOT NULL,
  closed_by INTEGER REFERENCES users(id),
  closed_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Journal d'audit (traçabilité des opérations)
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id),
  action TEXT NOT NULL,
  details TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;

const DEFAULT_SLOTS = [
  ['Matinée 1', '08:00', '10:00', 10000, 15000],
  ['Matinée 2', '10:00', '12:00', 10000, 15000],
  ['Après-midi 1', '15:00', '17:00', 15000, 20000],
  ['Après-midi 2', '17:00', '19:00', 20000, 25000],
  ['Nocturne 1', '19:00', '21:00', 30000, 35000],
  ['Nocturne 2', '21:00', '23:00', 30000, 35000],
];

const DEFAULT_SETTINGS = {
  stadium_name: 'Stade Municipal de Fadiouf Ndiaye',
  public_transparency: '1',
  contact_phone: '',
};

function openDatabase(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(SCHEMA);
  seed(db);
  return db;
}

function seed(db) {
  const { n: slotCount } = db.prepare('SELECT COUNT(*) AS n FROM slots').get();
  if (slotCount === 0) {
    const ins = db.prepare(
      'INSERT INTO slots (label, start_time, end_time, price_weekday, price_weekend, sort_order) VALUES (?,?,?,?,?,?)'
    );
    DEFAULT_SLOTS.forEach((s, i) => ins.run(...s, i));
  }
  const setS = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) setS.run(k, v);

  const { n: userCount } = db.prepare('SELECT COUNT(*) AS n FROM users').get();
  if (userCount === 0) {
    const pwd = process.env.ADMIN_PASSWORD || 'admin123';
    db.prepare(
      'INSERT INTO users (username, full_name, password_hash, role) VALUES (?,?,?,?)'
    ).run('admin', 'Administrateur', hashPassword(pwd), 'admin');
  }
}

/** Exécute fn dans une transaction SQL. */
function tx(db, fn) {
  db.exec('BEGIN');
  try {
    const r = fn();
    db.exec('COMMIT');
    return r;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

module.exports = { openDatabase, tx };
