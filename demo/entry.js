'use strict';
// Démo autonome : le vrai code serveur tourne dans le navigateur, sur une base SQLite (sql.js).
const { openDatabase } = require('../server/db');
const { createApp } = require('../server/app');
const { seedDemo } = require('../scripts/demo-data');

const KEY = 'stade-fadiouf-demo-v1';
const b64 = {
  enc: (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s); },
  dec: (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)),
};

const ready = (async () => {
  globalThis.__SQL = await globalThis.initSqlJs();
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch { /* stockage indisponible */ }
  if (saved) { try { globalThis.__demoBytes = b64.dec(saved); } catch { globalThis.__demoBytes = null; } }
  const db = openDatabase(':memory:');
  if (!saved) seedDemo(db);
  globalThis.__demoBytes = null;
  const app = createApp(db, { disableRateLimit: true });
  const save = () => { try { localStorage.setItem(KEY, b64.enc(db.export())); } catch { /* quota */ } };
  if (!saved) save();
  return { app, save };
})();

let cookie = '';
try { cookie = sessionStorage.getItem(`${KEY}-session`) || ''; } catch { /* rien */ }
const realFetch = globalThis.fetch.bind(globalThis);
globalThis.fetch = async (input, init = {}) => {
  const url = typeof input === 'string' ? input : input.url;
  if (!url.startsWith('/api/')) return realFetch(input, init);
  const { app, save } = await ready;
  const method = (init.method || 'GET').toUpperCase();
  const out = await app.handle({
    method, url, headers: { cookie },
    body: init.body ? JSON.parse(init.body) : undefined,
  });
  const sc = out.headers['set-cookie'] || out.headers['Set-Cookie'];
  if (sc) {
    cookie = /Max-Age=0/.test(sc) ? '' : sc.split(';')[0];
    try { sessionStorage.setItem(`${KEY}-session`, cookie); } catch { /* rien */ }
  }
  if (globalThis.__demoDirty) { globalThis.__demoDirty = false; save(); }
  const headers = { ...out.headers };
  delete headers['set-cookie']; delete headers['Set-Cookie'];
  return new Response(out.status === 204 ? null : out.body, { status: out.status, headers });
};

globalThis.resetDemo = () => { try { localStorage.removeItem(KEY); } catch { /* rien */ } location.hash = '#/'; location.reload(); };
document.documentElement.classList.add('demo');
