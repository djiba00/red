'use strict';
// Remplit la base avec des données fictives pour découvrir l'application.
// Usage : npm run demo   (utilise DB_FILE ou data/stade.db)
const path = require('node:path');
const { openDatabase } = require('../server/db');
const { seedDemo } = require('./demo-data');

const db = openDatabase(process.env.DB_FILE || path.join(__dirname, '..', 'data', 'stade.db'));
console.log(`Données de démonstration ajoutées : ${seedDemo(db)} réservations.`);
