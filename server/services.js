'use strict';
const { tx } = require('./db');
const { bookingReference } = require('./security');
const {
  HttpError, isWeekend, monthRange, daysInMonth, today,
} = require('./util');

function getSetting(db, key) {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? row.value : null;
}

function audit(db, userId, action, details) {
  db.prepare('INSERT INTO audit_log (user_id, action, details) VALUES (?,?,?)')
    .run(userId ?? null, action, details ? JSON.stringify(details) : null);
}

function priceFor(slot, date) {
  return isWeekend(date) ? slot.price_weekend : slot.price_weekday;
}

function isMonthClosed(db, month) {
  return !!db.prepare('SELECT 1 FROM closures WHERE month = ?').get(month);
}

function assertMonthOpen(db, date) {
  const month = date.slice(0, 7);
  if (isMonthClosed(db, month)) {
    throw new HttpError(409, `La comptabilité du mois ${month} est clôturée. Rouvrez-la pour la modifier.`);
  }
}

/** Disponibilité des tranches pour une date donnée. */
function availability(db, date) {
  const slots = db.prepare('SELECT * FROM slots WHERE active = 1 ORDER BY start_time').all();
  const booked = db.prepare(
    "SELECT slot_id, status FROM bookings WHERE date = ? AND status <> 'annulee'"
  ).all(date);
  const bySlot = new Map(booked.map((b) => [b.slot_id, b.status]));
  const isToday = date === today();
  const nowHM = new Date().toISOString().slice(11, 16);
  return slots.map((s) => {
    const st = bySlot.get(s.id);
    let state = 'libre';
    if (st === 'confirmee') state = 'reserve';
    else if (st === 'en_attente') state = 'en_attente';
    else if (isToday && s.start_time <= nowHM) state = 'passe';
    return {
      id: s.id, label: s.label, start_time: s.start_time, end_time: s.end_time,
      price: priceFor(s, date), state,
    };
  });
}

function createBooking(db, data, userId) {
  return tx(db, () => {
    const slot = db.prepare('SELECT * FROM slots WHERE id = ? AND active = 1').get(data.slot_id);
    if (!slot) throw new HttpError(400, 'Tranche horaire inconnue ou inactive.');
    const taken = db.prepare(
      "SELECT 1 FROM bookings WHERE date = ? AND slot_id = ? AND status <> 'annulee'"
    ).get(data.date, slot.id);
    if (taken) throw new HttpError(409, 'Ce créneau est déjà réservé. Choisissez une autre tranche horaire.');

    const amount = data.amount ?? priceFor(slot, data.date);
    let reference;
    do { reference = bookingReference(); }
    while (db.prepare('SELECT 1 FROM bookings WHERE reference = ?').get(reference));

    const r = db.prepare(`
      INSERT INTO bookings (reference, date, slot_id, client_name, phone, team, activity, amount,
                            status, notes, source, created_by)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`).run(
      reference, data.date, slot.id, data.client_name, data.phone, data.team ?? null,
      data.activity, amount, data.status ?? 'en_attente', data.notes ?? null,
      userId ? 'guichet' : 'en_ligne', userId ?? null,
    );
    const id = Number(r.lastInsertRowid);
    audit(db, userId, 'reservation.creation', { id, reference, date: data.date, slot: slot.label, amount });
    return getBooking(db, id);
  });
}

function getBooking(db, id) {
  return db.prepare(`
    SELECT b.*, s.label AS slot_label, s.start_time, s.end_time, u.full_name AS created_by_name
    FROM bookings b JOIN slots s ON s.id = b.slot_id
    LEFT JOIN users u ON u.id = b.created_by
    WHERE b.id = ?`).get(id);
}

function payBooking(db, id, { payment_method, date }, userId) {
  return tx(db, () => {
    const b = getBooking(db, id);
    if (!b) throw new HttpError(404, 'Réservation introuvable.');
    if (b.status === 'annulee') throw new HttpError(409, 'Une réservation annulée ne peut pas être encaissée.');
    if (b.payment_status === 'paye') throw new HttpError(409, 'Cette réservation est déjà payée.');
    if (b.amount <= 0) throw new HttpError(409, 'Montant nul : rien à encaisser.');
    assertMonthOpen(db, date);
    db.prepare(`UPDATE bookings SET payment_status='paye', payment_method=?, paid_at=?,
                status = CASE WHEN status='en_attente' THEN 'confirmee' ELSE status END WHERE id=?`)
      .run(payment_method, date, id);
    db.prepare(`INSERT INTO transactions (date, type, category, label, amount, payment_method, booking_id, created_by)
                VALUES (?, 'recette', 'Location terrain', ?, ?, ?, ?, ?)`)
      .run(date, `Réservation ${b.reference} – ${b.client_name} (${b.date} ${b.start_time}-${b.end_time})`,
        b.amount, payment_method, id, userId);
    audit(db, userId, 'reservation.paiement', { id, reference: b.reference, amount: b.amount, payment_method });
    return getBooking(db, id);
  });
}

function setBookingStatus(db, id, status, { refund = false } = {}, userId) {
  return tx(db, () => {
    const b = getBooking(db, id);
    if (!b) throw new HttpError(404, 'Réservation introuvable.');
    if (b.status === status) return b;
    if (b.status === 'annulee') throw new HttpError(409, 'Une réservation annulée ne peut pas être réactivée. Créez-en une nouvelle.');
    if (status === 'annulee' && b.payment_status === 'paye' && refund) {
      const d = today();
      assertMonthOpen(db, d);
      db.prepare(`INSERT INTO transactions (date, type, category, label, amount, payment_method, booking_id, created_by)
                  VALUES (?, 'depense', 'Remboursement', ?, ?, ?, ?, ?)`)
        .run(d, `Remboursement réservation ${b.reference} – ${b.client_name}`, b.amount, b.payment_method, id, userId);
    }
    db.prepare('UPDATE bookings SET status = ? WHERE id = ?').run(status, id);
    audit(db, userId, `reservation.${status}`, { id, reference: b.reference, refund: !!refund });
    return getBooking(db, id);
  });
}

function sumBy(rows, key) {
  const m = {};
  for (const r of rows) m[r[key]] = (m[r[key]] || 0) + r.amount;
  return Object.entries(m).map(([k, v]) => ({ category: k, total: v })).sort((a, b) => b.total - a.total);
}

function monthlyReport(db, month) {
  const { from, to } = monthRange(month);
  const txs = db.prepare('SELECT * FROM transactions WHERE date BETWEEN ? AND ? ORDER BY date, id').all(from, to);
  const recettes = txs.filter((t) => t.type === 'recette');
  const depenses = txs.filter((t) => t.type === 'depense');
  const totalR = recettes.reduce((a, t) => a + t.amount, 0);
  const totalD = depenses.reduce((a, t) => a + t.amount, 0);

  const nDays = daysInMonth(month);
  const daily = Array.from({ length: nDays }, (_, i) => ({
    date: `${month}-${String(i + 1).padStart(2, '0')}`, recettes: 0, depenses: 0,
  }));
  for (const t of txs) {
    const d = daily[Number(t.date.slice(8, 10)) - 1];
    if (t.type === 'recette') d.recettes += t.amount; else d.depenses += t.amount;
  }

  const bookingStats = db.prepare(`
    SELECT status, payment_status, COUNT(*) AS n, COALESCE(SUM(amount),0) AS total
    FROM bookings WHERE date BETWEEN ? AND ? GROUP BY status, payment_status`).all(from, to);
  const activeSlots = db.prepare('SELECT COUNT(*) AS n FROM slots WHERE active = 1').get().n;
  const confirmed = bookingStats.filter((s) => s.status === 'confirmee').reduce((a, s) => a + s.n, 0);
  const pending = bookingStats.filter((s) => s.status === 'en_attente').reduce((a, s) => a + s.n, 0);
  const cancelled = bookingStats.filter((s) => s.status === 'annulee').reduce((a, s) => a + s.n, 0);
  const unpaid = bookingStats
    .filter((s) => s.status === 'confirmee' && s.payment_status === 'non_paye')
    .reduce((a, s) => ({ n: a.n + s.n, total: a.total + s.total }), { n: 0, total: 0 });

  const bySlot = db.prepare(`
    SELECT s.label, s.start_time, s.end_time, COUNT(b.id) AS n
    FROM slots s LEFT JOIN bookings b ON b.slot_id = s.id AND b.status = 'confirmee' AND b.date BETWEEN ? AND ?
    WHERE s.active = 1 GROUP BY s.id ORDER BY s.start_time`).all(from, to);

  const closure = db.prepare(`SELECT c.*, u.full_name AS closed_by_name FROM closures c
                              LEFT JOIN users u ON u.id = c.closed_by WHERE month = ?`).get(month) || null;

  return {
    month,
    total_recettes: totalR,
    total_depenses: totalD,
    solde: totalR - totalD,
    recettes_par_categorie: sumBy(recettes, 'category'),
    depenses_par_categorie: sumBy(depenses, 'category'),
    daily,
    reservations: {
      confirmees: confirmed, en_attente: pending, annulees: cancelled,
      impayees: unpaid.n, montant_impaye: unpaid.total,
      taux_occupation: activeSlots ? Math.round((confirmed / (activeSlots * nDays)) * 1000) / 10 : 0,
      par_tranche: bySlot,
    },
    transactions: txs,
    closure,
  };
}

function yearlyReport(db, year) {
  const rows = db.prepare(`
    SELECT substr(date,1,7) AS month, type, SUM(amount) AS total, COUNT(*) AS n
    FROM transactions WHERE substr(date,1,4) = ? GROUP BY month, type`).all(String(year));
  const bk = db.prepare(`
    SELECT substr(date,1,7) AS month, COUNT(*) AS n FROM bookings
    WHERE substr(date,1,4) = ? AND status = 'confirmee' GROUP BY month`).all(String(year));
  const closed = new Set(db.prepare('SELECT month FROM closures WHERE substr(month,1,4) = ?').all(String(year)).map((r) => r.month));
  const months = Array.from({ length: 12 }, (_, i) => {
    const month = `${year}-${String(i + 1).padStart(2, '0')}`;
    const r = rows.find((x) => x.month === month && x.type === 'recette')?.total || 0;
    const d = rows.find((x) => x.month === month && x.type === 'depense')?.total || 0;
    return {
      month, recettes: r, depenses: d, solde: r - d,
      reservations: bk.find((x) => x.month === month)?.n || 0,
      cloture: closed.has(month),
    };
  });
  const total = months.reduce((a, m) => ({
    recettes: a.recettes + m.recettes, depenses: a.depenses + m.depenses, reservations: a.reservations + m.reservations,
  }), { recettes: 0, depenses: 0, reservations: 0 });
  total.solde = total.recettes - total.depenses;
  return { year: Number(year), months, total };
}

module.exports = {
  getSetting, audit, priceFor, isMonthClosed, assertMonthOpen, availability,
  createBooking, getBooking, payBooking, setBookingStatus, monthlyReport, yearlyReport,
};
