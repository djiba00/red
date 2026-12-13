'use strict';
const path = require('node:path');
const { openDatabase } = require('./db');
const { createApp } = require('./app');

const PORT = Number(process.env.PORT) || 3000;
const DB_FILE = process.env.DB_FILE || path.join(__dirname, '..', 'data', 'stade.db');

const db = openDatabase(DB_FILE);
const app = createApp(db, { secureCookies: process.env.COOKIE_SECURE === '1' });

app.listen(PORT, () => {
  console.log(`Stade Municipal de Fadiouf Ndiaye – application démarrée sur http://localhost:${PORT}`);
  if (!process.env.ADMIN_PASSWORD) {
    console.log('Compte initial : admin / admin123 (changez ce mot de passe dès la première connexion).');
  }
});
