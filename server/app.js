'use strict';
const path = require('node:path');
const express = require('express');
const { tx } = require('./db');
const { verifyPassword, hashPassword, randomToken } = require('./security');
const C = require('./constants');
const U = require('./util');
const S = require('./services');

const SESSION_DAYS = 7;
const COOKIE = 'sfn_session';

function parseCookies(header) {
  const out = {};
  for (const part of String(header || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

/** Petit limiteur de débit en mémoire (anti-abus formulaire public / connexion). */
function rateLimit({ windowMs, max }) {
  const hits = new Map();
  return (req, _res, next) => {
    const key = req.ip;
    const now = Date.now();
    const arr = (hits.get(key) || []).filter((t) => now - t < windowMs);
    arr.push(now);
    hits.set(key, arr);
    if (arr.length > max) return next(new U.HttpError(429, 'Trop de tentatives. Réessayez dans quelques minutes.'));
    next();
  };
}

function createApp(db, { secureCookies = false, disableRateLimit = false } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '100kb' }));
  app.use((_req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'same-origin',
    });
    next();
  });

  const limiter = (opts) => (disableRateLimit ? (_q, _s, n) => n() : rateLimit(opts));
  const wrap = (fn) => (req, res, next) => {
    try { const r = fn(req, res, next); if (r && r.catch) r.catch(next); } catch (e) { next(e); }
  };

  // ---------- Session ----------
  app.use((req, _res, next) => {
    const token = parseCookies(req.headers.cookie)[COOKIE];
    if (token) {
      const row = db.prepare(`
        SELECT u.id, u.username, u.full_name, u.role, u.active, s.expires_at
        FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?`).get(token);
      if (row && row.active && row.expires_at > new Date().toISOString()) {
        req.user = { id: row.id, username: row.username, full_name: row.full_name, role: row.role };
        req.sessionToken = token;
      }
    }
    next();
  });

  const auth = (...roles) => (req, _res, next) => {
    if (!req.user) return next(new U.HttpError(401, 'Veuillez vous connecter.'));
    if (roles.length && !roles.includes(req.user.role)) {
      return next(new U.HttpError(403, "Vous n'avez pas les droits pour cette opération."));
    }
    next();
  };
  const STAFF = ['admin', 'gestionnaire', 'lecteur'];
  const WRITERS = ['admin', 'gestionnaire'];

  // =====================================================================
  // PUBLIC
  // =====================================================================
  app.get('/api/health', (_req, res) => res.json({ ok: true }));

  app.get('/api/public/info', wrap((_req, res) => {
    res.json({
      stadium_name: S.getSetting(db, 'stadium_name'),
      contact_phone: S.getSetting(db, 'contact_phone'),
      public_transparency: S.getSetting(db, 'public_transparency') === '1',
      slots: db.prepare('SELECT id, label, start_time, end_time, price_weekday, price_weekend FROM slots WHERE active = 1 ORDER BY start_time').all(),
      activities: C.ACTIVITIES,
      today: U.today(),
    });
  }));

  app.get('/api/public/availability', wrap((req, res) => {
    const date = U.requireDate(req.query.date);
    res.json({ date, weekend: U.isWeekend(date), slots: S.availability(db, date) });
  }));

  app.get('/api/public/calendar', wrap((req, res) => {
    const month = U.requireMonth(req.query.month);
    const { from, to } = U.monthRange(month);
    const total = db.prepare('SELECT COUNT(*) AS n FROM slots WHERE active = 1').get().n;
    const rows = db.prepare(`SELECT date, COUNT(*) AS n FROM bookings
      WHERE date BETWEEN ? AND ? AND status <> 'annulee' GROUP BY date`).all(from, to);
    const map = Object.fromEntries(rows.map((r) => [r.date, r.n]));
    const days = [];
    for (let i = 1; i <= U.daysInMonth(month); i++) {
      const date = `${month}-${String(i).padStart(2, '0')}`;
      days.push({ date, booked: map[date] || 0, total });
    }
    res.json({ month, days });
  }));

  app.post('/api/public/bookings', limiter({ windowMs: 10 * 60e3, max: 10 }), wrap((req, res) => {
    const b = req.body || {};
    const date = U.requireDate(b.date);
    const t = U.today();
    if (date < t) throw new U.HttpError(400, 'Impossible de réserver une date passée.');
    if (date > U.addDays(t, 90)) throw new U.HttpError(400, "Les réservations sont ouvertes jusqu'à 90 jours à l'avance.");
    const slotId = Number(b.slot_id);
    const slotState = S.availability(db, date).find((s) => s.id === slotId);
    if (slotState && slotState.state === 'passe') throw new U.HttpError(400, 'Cette tranche horaire est déjà passée.');
    const booking = S.createBooking(db, {
      date, slot_id: slotId,
      client_name: U.requireText(b.client_name, 'nom', { max: 100 }),
      phone: U.requirePhone(b.phone),
      team: U.requireText(b.team, 'équipe', { max: 100, optional: true }),
      activity: U.requireEnum(b.activity || 'match', 'activité', C.ACTIVITIES),
      notes: U.requireText(b.notes, 'remarques', { max: 500, optional: true }),
    }, null);
    res.status(201).json(publicBooking(booking));
  }));

  app.get('/api/public/bookings/:reference', limiter({ windowMs: 10 * 60e3, max: 30 }), wrap((req, res) => {
    const row = db.prepare('SELECT id, phone FROM bookings WHERE reference = ?').get(String(req.params.reference).toUpperCase());
    if (!row || U.normalizePhone(row.phone) !== U.normalizePhone(req.query.phone)) {
      throw new U.HttpError(404, 'Aucune réservation ne correspond à cette référence et ce numéro.');
    }
    res.json(publicBooking(S.getBooking(db, row.id)));
  }));

  app.get('/api/public/transparency', wrap((req, res) => {
    if (S.getSetting(db, 'public_transparency') !== '1') throw new U.HttpError(403, 'La publication des comptes est désactivée.');
    const year = /^\d{4}$/.test(req.query.year || '') ? req.query.year : U.today().slice(0, 4);
    const rep = S.yearlyReport(db, year);
    const { from, to } = { from: `${year}-01-01`, to: `${year}-12-31` };
    const cats = db.prepare(`SELECT type, category, SUM(amount) AS total FROM transactions
      WHERE date BETWEEN ? AND ? GROUP BY type, category ORDER BY total DESC`).all(from, to);
    res.json({ ...rep, categories: cats });
  }));

  function publicBooking(b) {
    return {
      reference: b.reference, date: b.date, slot_label: b.slot_label, start_time: b.start_time,
      end_time: b.end_time, client_name: b.client_name, team: b.team, activity: b.activity,
      amount: b.amount, status: b.status, payment_status: b.payment_status,
    };
  }

  // =====================================================================
  // AUTHENTIFICATION
  // =====================================================================
  app.post('/api/auth/login', limiter({ windowMs: 15 * 60e3, max: 20 }), wrap((req, res) => {
    const { username, password } = req.body || {};
    const u = db.prepare('SELECT * FROM users WHERE username = ?').get(String(username || '').trim().toLowerCase());
    if (!u || !u.active || !verifyPassword(String(password || ''), u.password_hash)) {
      throw new U.HttpError(401, 'Identifiant ou mot de passe incorrect.');
    }
    const token = randomToken();
    const expires = new Date(Date.now() + SESSION_DAYS * 864e5);
    db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(new Date().toISOString());
    db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?,?,?)').run(token, u.id, expires.toISOString());
    S.audit(db, u.id, 'connexion', null);
    res.set('Set-Cookie', `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_DAYS * 86400}${secureCookies ? '; Secure' : ''}`);
    res.json({ id: u.id, username: u.username, full_name: u.full_name, role: u.role });
  }));

  app.post('/api/auth/logout', wrap((req, res) => {
    if (req.sessionToken) db.prepare('DELETE FROM sessions WHERE token = ?').run(req.sessionToken);
    res.set('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`);
    res.json({ ok: true });
  }));

  app.get('/api/auth/me', auth(), (req, res) => res.json(req.user));

  app.post('/api/auth/password', auth(), wrap((req, res) => {
    const { current, next: nextPwd } = req.body || {};
    const u = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user.id);
    if (!verifyPassword(String(current || ''), u.password_hash)) throw new U.HttpError(400, 'Mot de passe actuel incorrect.');
    if (String(nextPwd || '').length < 8) throw new U.HttpError(400, 'Le nouveau mot de passe doit contenir au moins 8 caractères.');
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(nextPwd), req.user.id);
    db.prepare('DELETE FROM sessions WHERE user_id = ? AND token <> ?').run(req.user.id, req.sessionToken);
    S.audit(db, req.user.id, 'mot_de_passe.modification', null);
    res.json({ ok: true });
  }));

  // =====================================================================
  // TABLEAU DE BORD
  // =====================================================================
  app.get('/api/dashboard', auth(...STAFF), wrap((_req, res) => {
    const t = U.today();
    const month = t.slice(0, 7);
    const rep = S.monthlyReport(db, month);
    const todayBookings = db.prepare(`
      SELECT b.*, s.label AS slot_label, s.start_time, s.end_time FROM bookings b JOIN slots s ON s.id = b.slot_id
      WHERE b.date = ? AND b.status <> 'annulee' ORDER BY s.start_time`).all(t);
    const upcoming = db.prepare(`
      SELECT b.*, s.label AS slot_label, s.start_time, s.end_time FROM bookings b JOIN slots s ON s.id = b.slot_id
      WHERE b.status = 'en_attente' AND b.date >= ? ORDER BY b.date, s.start_time LIMIT 10`).all(t);
    res.json({
      today: t, month,
      total_recettes: rep.total_recettes, total_depenses: rep.total_depenses, solde: rep.solde,
      reservations: rep.reservations, today_bookings: todayBookings, pending: upcoming,
      daily: rep.daily,
    });
  }));

  // =====================================================================
  // RÉSERVATIONS (personnel)
  // =====================================================================
  app.get('/api/bookings', auth(...STAFF), wrap((req, res) => {
    const where = [];
    const params = [];
    if (req.query.from) { where.push('b.date >= ?'); params.push(U.requireDate(req.query.from, 'du')); }
    if (req.query.to) { where.push('b.date <= ?'); params.push(U.requireDate(req.query.to, 'au')); }
    if (req.query.status) { where.push('b.status = ?'); params.push(U.requireEnum(req.query.status, 'statut', C.BOOKING_STATUSES)); }
    if (req.query.payment) { where.push('b.payment_status = ?'); params.push(U.requireEnum(req.query.payment, 'paiement', ['paye', 'non_paye'])); }
    if (req.query.q) {
      where.push('(b.client_name LIKE ? OR b.phone LIKE ? OR b.reference LIKE ? OR b.team LIKE ?)');
      const q = `%${String(req.query.q).slice(0, 50)}%`;
      params.push(q, q, q, q);
    }
    const rows = db.prepare(`
      SELECT b.*, s.label AS slot_label, s.start_time, s.end_time
      FROM bookings b JOIN slots s ON s.id = b.slot_id
      ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
      ORDER BY b.date DESC, s.start_time DESC LIMIT 500`).all(...params);
    res.json(rows);
  }));

  app.get('/api/bookings/:id', auth(...STAFF), wrap((req, res) => {
    const b = S.getBooking(db, Number(req.params.id));
    if (!b) throw new U.HttpError(404, 'Réservation introuvable.');
    res.json(b);
  }));

  app.post('/api/bookings', auth(...WRITERS), wrap((req, res) => {
    const b = req.body || {};
    const booking = S.createBooking(db, {
      date: U.requireDate(b.date),
      slot_id: Number(b.slot_id),
      client_name: U.requireText(b.client_name, 'nom', { max: 100 }),
      phone: U.requirePhone(b.phone),
      team: U.requireText(b.team, 'équipe', { max: 100, optional: true }),
      activity: U.requireEnum(b.activity || 'match', 'activité', C.ACTIVITIES),
      notes: U.requireText(b.notes, 'remarques', { max: 500, optional: true }),
      amount: b.amount === undefined || b.amount === '' ? undefined : U.requireAmount(b.amount, 'montant', { allowZero: true }),
      status: b.confirm === false ? 'en_attente' : 'confirmee',
    }, req.user.id);
    let result = booking;
    if (b.payment_method && booking.amount > 0) {
      result = S.payBooking(db, booking.id, {
        payment_method: U.requireEnum(b.payment_method, 'mode de paiement', C.PAYMENT_METHODS), date: U.today(),
      }, req.user.id);
    }
    res.status(201).json(result);
  }));

  app.patch('/api/bookings/:id/status', auth(...WRITERS), wrap((req, res) => {
    const status = U.requireEnum(req.body?.status, 'statut', C.BOOKING_STATUSES);
    res.json(S.setBookingStatus(db, Number(req.params.id), status, { refund: !!req.body?.refund }, req.user.id));
  }));

  app.post('/api/bookings/:id/pay', auth(...WRITERS), wrap((req, res) => {
    const payment_method = U.requireEnum(req.body?.payment_method, 'mode de paiement', C.PAYMENT_METHODS);
    const date = req.body?.date ? U.requireDate(req.body.date) : U.today();
    res.json(S.payBooking(db, Number(req.params.id), { payment_method, date }, req.user.id));
  }));

  // =====================================================================
  // COMPTABILITÉ
  // =====================================================================
  app.get('/api/accounting/meta', auth(...STAFF), (_req, res) => {
    res.json({
      recette_categories: C.RECETTE_CATEGORIES, depense_categories: C.DEPENSE_CATEGORIES,
      payment_methods: C.PAYMENT_METHODS,
    });
  });

  app.get('/api/transactions', auth(...STAFF), wrap((req, res) => {
    const month = U.requireMonth(req.query.month);
    const { from, to } = U.monthRange(month);
    res.json(db.prepare(`SELECT t.*, u.full_name AS created_by_name FROM transactions t
      LEFT JOIN users u ON u.id = t.created_by WHERE t.date BETWEEN ? AND ? ORDER BY t.date DESC, t.id DESC`).all(from, to));
  }));

  app.post('/api/transactions', auth(...WRITERS), wrap((req, res) => {
    const b = req.body || {};
    const type = U.requireEnum(b.type, 'type', ['recette', 'depense']);
    const cats = type === 'recette' ? C.RECETTE_CATEGORIES : C.DEPENSE_CATEGORIES;
    const date = U.requireDate(b.date);
    if (date > U.today()) throw new U.HttpError(400, 'Une opération ne peut pas être datée dans le futur.');
    const data = {
      category: U.requireEnum(b.category, 'catégorie', cats),
      label: U.requireText(b.label, 'libellé', { max: 200 }),
      amount: U.requireAmount(b.amount),
      payment_method: b.payment_method ? U.requireEnum(b.payment_method, 'mode de paiement', C.PAYMENT_METHODS) : null,
    };
    const row = tx(db, () => {
      S.assertMonthOpen(db, date);
      const r = db.prepare(`INSERT INTO transactions (date, type, category, label, amount, payment_method, created_by)
        VALUES (?,?,?,?,?,?,?)`).run(date, type, data.category, data.label, data.amount, data.payment_method, req.user.id);
      S.audit(db, req.user.id, `comptabilite.${type}`, { id: Number(r.lastInsertRowid), date, ...data });
      return db.prepare('SELECT * FROM transactions WHERE id = ?').get(r.lastInsertRowid);
    });
    res.status(201).json(row);
  }));

  app.delete('/api/transactions/:id', auth('admin'), wrap((req, res) => {
    tx(db, () => {
      const t = db.prepare('SELECT * FROM transactions WHERE id = ?').get(Number(req.params.id));
      if (!t) throw new U.HttpError(404, 'Opération introuvable.');
      if (t.booking_id) throw new U.HttpError(409, "Cette opération est liée à une réservation : annulez la réservation (avec remboursement) plutôt que de supprimer l'écriture.");
      S.assertMonthOpen(db, t.date);
      db.prepare('DELETE FROM transactions WHERE id = ?').run(t.id);
      S.audit(db, req.user.id, 'comptabilite.suppression', t);
    });
    res.json({ ok: true });
  }));

  app.get('/api/reports/monthly', auth(...STAFF), wrap((req, res) => {
    res.json(S.monthlyReport(db, U.requireMonth(req.query.month)));
  }));

  app.get('/api/reports/yearly', auth(...STAFF), wrap((req, res) => {
    const year = String(req.query.year || '');
    if (!/^\d{4}$/.test(year)) throw new U.HttpError(400, 'Année invalide.');
    res.json(S.yearlyReport(db, year));
  }));

  app.get('/api/reports/monthly.csv', auth(...STAFF), wrap((req, res) => {
    const month = U.requireMonth(req.query.month);
    const rep = S.monthlyReport(db, month);
    const lines = [['Date', 'Type', 'Catégorie', 'Libellé', 'Mode de paiement', 'Montant (FCFA)'].join(';')];
    for (const t of rep.transactions) {
      lines.push([t.date, t.type, t.category, t.label, t.payment_method || '', t.type === 'depense' ? -t.amount : t.amount]
        .map(U.csvEscape).join(';'));
    }
    lines.push('', `Total recettes;;;;;${rep.total_recettes}`, `Total dépenses;;;;;${rep.total_depenses}`, `Solde;;;;;${rep.solde}`);
    res.set('Content-Type', 'text/csv; charset=utf-8');
    res.set('Content-Disposition', `attachment; filename="comptabilite-${month}.csv"`);
    res.send(`﻿${lines.join('\r\n')}`);
  }));

  app.post('/api/closures', auth('admin'), wrap((req, res) => {
    const month = U.requireMonth(req.body?.month);
    if (month >= U.today().slice(0, 7)) throw new U.HttpError(400, 'Seul un mois terminé peut être clôturé.');
    if (S.isMonthClosed(db, month)) throw new U.HttpError(409, 'Ce mois est déjà clôturé.');
    const rep = S.monthlyReport(db, month);
    db.prepare('INSERT INTO closures (month, total_recettes, total_depenses, closed_by) VALUES (?,?,?,?)')
      .run(month, rep.total_recettes, rep.total_depenses, req.user.id);
    S.audit(db, req.user.id, 'comptabilite.cloture', { month, recettes: rep.total_recettes, depenses: rep.total_depenses });
    res.status(201).json({ ok: true });
  }));

  app.delete('/api/closures/:month', auth('admin'), wrap((req, res) => {
    const month = U.requireMonth(req.params.month);
    const r = db.prepare('DELETE FROM closures WHERE month = ?').run(month);
    if (!r.changes) throw new U.HttpError(404, "Ce mois n'est pas clôturé.");
    S.audit(db, req.user.id, 'comptabilite.reouverture', { month });
    res.json({ ok: true });
  }));

  // =====================================================================
  // ADMINISTRATION
  // =====================================================================
  app.get('/api/slots', auth(...STAFF), (_req, res) => {
    res.json(db.prepare('SELECT * FROM slots ORDER BY active DESC, start_time').all());
  });

  function readSlot(b) {
    const s = {
      label: U.requireText(b.label, 'libellé', { max: 50 }),
      start_time: String(b.start_time || ''),
      end_time: String(b.end_time || ''),
      price_weekday: U.requireAmount(b.price_weekday, 'tarif semaine', { allowZero: true }),
      price_weekend: U.requireAmount(b.price_weekend, 'tarif week-end', { allowZero: true }),
      active: b.active === false || b.active === 0 ? 0 : 1,
    };
    if (!U.TIME_RE.test(s.start_time) || !U.TIME_RE.test(s.end_time)) throw new U.HttpError(400, 'Heures invalides (format HH:MM).');
    if (s.end_time <= s.start_time) throw new U.HttpError(400, "L'heure de fin doit être après l'heure de début.");
    return s;
  }

  function assertNoOverlap(s, exceptId) {
    if (!s.active) return;
    const clash = db.prepare(`SELECT label FROM slots WHERE active = 1 AND id <> ?
      AND start_time < ? AND end_time > ?`).get(exceptId ?? 0, s.end_time, s.start_time);
    if (clash) throw new U.HttpError(409, `Chevauchement avec la tranche « ${clash.label} ».`);
  }

  app.post('/api/slots', auth('admin'), wrap((req, res) => {
    const s = readSlot(req.body || {});
    assertNoOverlap(s);
    const r = db.prepare(`INSERT INTO slots (label, start_time, end_time, price_weekday, price_weekend, active)
      VALUES (?,?,?,?,?,?)`).run(s.label, s.start_time, s.end_time, s.price_weekday, s.price_weekend, s.active);
    S.audit(db, req.user.id, 'tranche.creation', s);
    res.status(201).json(db.prepare('SELECT * FROM slots WHERE id = ?').get(r.lastInsertRowid));
  }));

  app.put('/api/slots/:id', auth('admin'), wrap((req, res) => {
    const id = Number(req.params.id);
    if (!db.prepare('SELECT 1 FROM slots WHERE id = ?').get(id)) throw new U.HttpError(404, 'Tranche introuvable.');
    const s = readSlot(req.body || {});
    assertNoOverlap(s, id);
    db.prepare(`UPDATE slots SET label=?, start_time=?, end_time=?, price_weekday=?, price_weekend=?, active=? WHERE id=?`)
      .run(s.label, s.start_time, s.end_time, s.price_weekday, s.price_weekend, s.active, id);
    S.audit(db, req.user.id, 'tranche.modification', { id, ...s });
    res.json(db.prepare('SELECT * FROM slots WHERE id = ?').get(id));
  }));

  app.get('/api/users', auth('admin'), (_req, res) => {
    res.json(db.prepare('SELECT id, username, full_name, role, active, created_at FROM users ORDER BY id').all());
  });

  app.post('/api/users', auth('admin'), wrap((req, res) => {
    const b = req.body || {};
    const username = U.requireText(b.username, 'identifiant', { max: 40 }).toLowerCase();
    if (!/^[a-z0-9._-]{3,40}$/.test(username)) throw new U.HttpError(400, 'Identifiant : 3 à 40 caractères (lettres, chiffres, . _ -).');
    if (String(b.password || '').length < 8) throw new U.HttpError(400, 'Le mot de passe doit contenir au moins 8 caractères.');
    const role = U.requireEnum(b.role, 'rôle', C.ROLES);
    const full_name = U.requireText(b.full_name, 'nom complet', { max: 100 });
    if (db.prepare('SELECT 1 FROM users WHERE username = ?').get(username)) throw new U.HttpError(409, 'Cet identifiant existe déjà.');
    const r = db.prepare('INSERT INTO users (username, full_name, password_hash, role) VALUES (?,?,?,?)')
      .run(username, full_name, hashPassword(b.password), role);
    S.audit(db, req.user.id, 'utilisateur.creation', { username, role });
    res.status(201).json({ id: Number(r.lastInsertRowid), username, full_name, role, active: 1 });
  }));

  app.patch('/api/users/:id', auth('admin'), wrap((req, res) => {
    const id = Number(req.params.id);
    const u = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    if (!u) throw new U.HttpError(404, 'Utilisateur introuvable.');
    const b = req.body || {};
    const role = b.role !== undefined ? U.requireEnum(b.role, 'rôle', C.ROLES) : u.role;
    const active = b.active !== undefined ? (b.active ? 1 : 0) : u.active;
    if (id === req.user.id && (role !== 'admin' || !active)) {
      throw new U.HttpError(400, 'Vous ne pouvez pas retirer vos propres droits administrateur.');
    }
    const full_name = b.full_name !== undefined ? U.requireText(b.full_name, 'nom complet', { max: 100 }) : u.full_name;
    if (b.password && String(b.password).length < 8) {
      throw new U.HttpError(400, 'Le mot de passe doit contenir au moins 8 caractères.');
    }
    db.prepare('UPDATE users SET role=?, active=?, full_name=? WHERE id=?').run(role, active, full_name, id);
    if (b.password) db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(hashPassword(b.password), id);
    if (!active || b.password) db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
    S.audit(db, req.user.id, 'utilisateur.modification', { id, role, active, password_reset: !!b.password });
    res.json({ ok: true });
  }));

  app.get('/api/settings', auth(...STAFF), (_req, res) => {
    res.json(Object.fromEntries(db.prepare('SELECT key, value FROM settings').all().map((r) => [r.key, r.value])));
  });

  app.put('/api/settings', auth('admin'), wrap((req, res) => {
    const b = req.body || {};
    const up = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
    if (b.stadium_name !== undefined) up.run('stadium_name', U.requireText(b.stadium_name, 'nom du stade', { max: 100 }));
    if (b.contact_phone !== undefined) up.run('contact_phone', U.requireText(b.contact_phone, 'téléphone', { max: 30, optional: true }) || '');
    if (b.public_transparency !== undefined) up.run('public_transparency', b.public_transparency ? '1' : '0');
    S.audit(db, req.user.id, 'parametres.modification', b);
    res.json({ ok: true });
  }));

  app.get('/api/audit', auth('admin', 'lecteur'), wrap((req, res) => {
    const limit = Math.min(Number(req.query.limit) || 200, 1000);
    res.json(db.prepare(`SELECT a.*, u.full_name FROM audit_log a LEFT JOIN users u ON u.id = a.user_id
      ORDER BY a.id DESC LIMIT ?`).all(limit));
  }));

  // ---------- Fichiers statiques ----------
  app.use('/api', (_req, _res, next) => next(new U.HttpError(404, 'Ressource introuvable.')));
  app.use(express.static(path.join(__dirname, '..', 'public'), { index: 'index.html' }));
  app.get('*', (_req, res) => res.sendFile(path.join(__dirname, '..', 'public', 'index.html')));

  // ---------- Erreurs ----------
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err instanceof U.HttpError) return res.status(err.status).json({ error: err.message });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Requête JSON invalide.' });
    if (/UNIQUE constraint failed: bookings/.test(err.message)) {
      return res.status(409).json({ error: 'Ce créneau est déjà réservé.' });
    }
    console.error(err);
    res.status(500).json({ error: 'Erreur interne du serveur.' });
  });

  return app;
}

module.exports = { createApp };
