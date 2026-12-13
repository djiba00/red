'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { openDatabase } = require('../server/db');
const { createApp } = require('../server/app');
const { addDays, today } = require('../server/util');

let server;
let base;
let db;

before(async () => {
  db = openDatabase(':memory:');
  const app = createApp(db, { disableRateLimit: true });
  await new Promise((r) => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

async function call(method, url, body, cookie) {
  const res = await fetch(base + url, {
    method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const type = res.headers.get('content-type') || '';
  return { status: res.status, body: type.includes('json') ? await res.json() : await res.text(), headers: res.headers };
}

async function login(username, password) {
  const r = await call('POST', '/api/auth/login', { username, password });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return r.headers.get('set-cookie').split(';')[0];
}

const tomorrow = () => addDays(today(), 1);

test('infos publiques et tranches par défaut', async () => {
  const r = await call('GET', '/api/public/info');
  assert.equal(r.status, 200);
  assert.equal(r.body.slots.length, 6);
  assert.match(r.body.stadium_name, /Fadiouf Ndiaye/);
});

test('réservation en ligne, double réservation refusée, suivi par référence', async () => {
  const date = tomorrow();
  const av = await call('GET', `/api/public/availability?date=${date}`);
  const slot = av.body.slots[0];
  assert.equal(slot.state, 'libre');

  const r = await call('POST', '/api/public/bookings', {
    date, slot_id: slot.id, client_name: 'Moussa Diouf', phone: '77 123 45 67', team: 'ASC Fadiouf',
  });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.match(r.body.reference, /^FN-[A-Z0-9]{6}$/);
  assert.equal(r.body.status, 'en_attente');
  assert.equal(r.body.amount, slot.price);

  const dup = await call('POST', '/api/public/bookings', {
    date, slot_id: slot.id, client_name: 'Autre', phone: '770000000',
  });
  assert.equal(dup.status, 409);

  const av2 = await call('GET', `/api/public/availability?date=${date}`);
  assert.equal(av2.body.slots[0].state, 'en_attente');

  const bad = await call('GET', `/api/public/bookings/${r.body.reference}?phone=700000000`);
  assert.equal(bad.status, 404);
  const ok = await call('GET', `/api/public/bookings/${r.body.reference}?phone=%2B221771234567`);
  assert.equal(ok.status, 200);
  assert.equal(ok.body.client_name, 'Moussa Diouf');
  assert.equal(ok.body.phone, undefined, 'le téléphone ne doit pas être renvoyé au public');
});

test('date passée refusée', async () => {
  const r = await call('POST', '/api/public/bookings', {
    date: addDays(today(), -1), slot_id: 1, client_name: 'X', phone: '771112233',
  });
  assert.equal(r.status, 400);
});

test('espace gestion protégé', async () => {
  assert.equal((await call('GET', '/api/dashboard')).status, 401);
  assert.equal((await call('POST', '/api/auth/login', { username: 'admin', password: 'faux' })).status, 401);
});

test('encaissement → recette, annulation avec remboursement → dépense, rapport mensuel', async () => {
  const cookie = await login('admin', 'admin123');
  const date = addDays(today(), 2);
  const created = await call('POST', '/api/bookings', {
    date, slot_id: 2, client_name: 'Fatou Ndiaye', phone: '781234567', activity: 'entrainement',
  }, cookie);
  assert.equal(created.status, 201, JSON.stringify(created.body));
  assert.equal(created.body.status, 'confirmee');

  const paid = await call('POST', `/api/bookings/${created.body.id}/pay`, { payment_method: 'wave' }, cookie);
  assert.equal(paid.status, 200, JSON.stringify(paid.body));
  assert.equal(paid.body.payment_status, 'paye');
  const again = await call('POST', `/api/bookings/${created.body.id}/pay`, { payment_method: 'wave' }, cookie);
  assert.equal(again.status, 409);

  const dep = await call('POST', '/api/transactions', {
    type: 'depense', date: today(), category: 'Eau', label: 'Facture SDE', amount: 5000,
  }, cookie);
  assert.equal(dep.status, 201, JSON.stringify(dep.body));

  const month = today().slice(0, 7);
  let rep = await call('GET', `/api/reports/monthly?month=${month}`, null, cookie);
  assert.equal(rep.body.total_recettes, created.body.amount);
  assert.equal(rep.body.total_depenses, 5000);
  assert.equal(rep.body.solde, created.body.amount - 5000);

  const cancel = await call('PATCH', `/api/bookings/${created.body.id}/status`, { status: 'annulee', refund: true }, cookie);
  assert.equal(cancel.status, 200);
  rep = await call('GET', `/api/reports/monthly?month=${month}`, null, cookie);
  assert.equal(rep.body.total_depenses, 5000 + created.body.amount);

  const csv = await call('GET', `/api/reports/monthly.csv?month=${month}`, null, cookie);
  assert.equal(csv.status, 200);
  assert.match(csv.body, /Facture SDE/);

  // créneau libéré après annulation
  const av = await call('GET', `/api/public/availability?date=${date}`);
  assert.equal(av.body.slots.find((s) => s.id === 2).state, 'libre');
});

test('rôles : un lecteur consulte mais ne modifie pas', async () => {
  const admin = await login('admin', 'admin123');
  const u = await call('POST', '/api/users', {
    username: 'maire', full_name: 'Le Maire', password: 'controle2026', role: 'lecteur',
  }, admin);
  assert.equal(u.status, 201, JSON.stringify(u.body));
  const lecteur = await login('maire', 'controle2026');
  assert.equal((await call('GET', `/api/reports/monthly?month=${today().slice(0, 7)}`, null, lecteur)).status, 200);
  assert.equal((await call('GET', '/api/audit', null, lecteur)).status, 200);
  const w = await call('POST', '/api/transactions', {
    type: 'depense', date: today(), category: 'Eau', label: 'x', amount: 10,
  }, lecteur);
  assert.equal(w.status, 403);
});

test('clôture mensuelle verrouille les écritures', async () => {
  const admin = await login('admin', 'admin123');
  const prev = new Date(`${today().slice(0, 7)}-01T00:00:00Z`);
  prev.setUTCMonth(prev.getUTCMonth() - 1);
  const month = prev.toISOString().slice(0, 7);
  const date = `${month}-10`;
  assert.equal((await call('POST', '/api/transactions', {
    type: 'recette', date, category: 'Subvention', label: 'Subvention mairie', amount: 100000,
  }, admin)).status, 201);
  assert.equal((await call('POST', '/api/closures', { month }, admin)).status, 201);
  const locked = await call('POST', '/api/transactions', {
    type: 'depense', date, category: 'Eau', label: 'x', amount: 10,
  }, admin);
  assert.equal(locked.status, 409);
  assert.equal((await call('DELETE', `/api/closures/${month}`, null, admin)).status, 200);

  const year = month.slice(0, 4);
  const pub = await call('GET', `/api/public/transparency?year=${year}`);
  assert.equal(pub.status, 200);
  assert.ok(pub.body.total.recettes >= 100000);
});

test('tranches qui se chevauchent refusées', async () => {
  const admin = await login('admin', 'admin123');
  const r = await call('POST', '/api/slots', {
    label: 'Test', start_time: '09:00', end_time: '11:00', price_weekday: 1000, price_weekend: 1000,
  }, admin);
  assert.equal(r.status, 409);
});
