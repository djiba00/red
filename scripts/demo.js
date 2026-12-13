'use strict';
// Remplit la base avec des données fictives pour découvrir l'application.
// Usage : npm run demo   (utilise DB_FILE ou data/stade.db)
const path = require('node:path');
const { openDatabase } = require('../server/db');
const { createBooking, payBooking } = require('../server/services');
const { today, addDays } = require('../server/util');

const db = openDatabase(process.env.DB_FILE || path.join(__dirname, '..', 'data', 'stade.db'));
const teams = ['ASC Fadiouf', 'Navétane Ndiaye FC', 'Jeunesse Sportive', 'Union Ndiayène', 'Les Lions du Saloum', 'Étoile de Fadiouf'];
const names = ['Moussa Diouf', 'Fatou Ndiaye', 'Ibrahima Sarr', 'Awa Faye', 'Cheikh Sène', 'Mariama Diop', 'Ousmane Ba'];
const methods = ['especes', 'wave', 'orange_money'];
const slots = db.prepare('SELECT id FROM slots WHERE active = 1').all().map((s) => s.id);
const admin = db.prepare("SELECT id FROM users WHERE username = 'admin'").get().id;
let seed = 7;
const rnd = (n) => { seed = (seed * 9301 + 49297) % 233280; return Math.floor((seed / 233280) * n); };

const t = today();
let n = 0;
for (let d = -75; d <= 14; d++) {
  const date = addDays(t, d);
  for (const slotId of slots) {
    if (rnd(100) > 45) continue;
    try {
      const b = createBooking(db, {
        date, slot_id: slotId, client_name: names[rnd(names.length)], phone: `77${String(1000000 + rnd(8999999))}`,
        team: teams[rnd(teams.length)], activity: rnd(3) ? 'match' : 'entrainement',
        status: d < 0 || rnd(3) ? 'confirmee' : 'en_attente',
      }, admin);
      if (d <= 0 && rnd(10) > 1) payBooking(db, b.id, { payment_method: methods[rnd(3)], date: d < 0 ? date : t }, admin);
      n++;
    } catch { /* créneau déjà pris */ }
  }
}
const dep = db.prepare(`INSERT INTO transactions (date, type, category, label, amount, payment_method, created_by)
  VALUES (?,?,?,?,?,?,?)`);
for (let m = 0; m < 3; m++) {
  const base = addDays(t, -m * 30);
  const mk = (off, cat, label, amt, type = 'depense') => {
    const date = addDays(base, -off);
    if (date <= t) dep.run(date, type, cat, label, amt, 'virement', admin);
  };
  mk(2, 'Électricité / éclairage', 'Facture Senelec – éclairage nocturne', 85000 + rnd(30000));
  mk(4, 'Eau', 'Facture SDE – arrosage pelouse', 25000 + rnd(10000));
  mk(6, 'Gardiennage / sécurité', 'Indemnités gardiens', 120000);
  mk(8, 'Entretien pelouse', 'Tonte et traçage du terrain', 40000 + rnd(20000));
  mk(10, 'Nettoyage', 'Nettoyage vestiaires et tribunes', 15000);
  mk(12, 'Subvention', 'Subvention communale de fonctionnement', 150000, 'recette');
}
console.log(`Données de démonstration ajoutées : ${n} réservations.`);
