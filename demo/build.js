'use strict';
// Construit la démo autonome dans dist-demo/ : node demo/build.js
const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');

const root = path.join(__dirname, '..');
const out = path.join(root, 'dist-demo');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'js'), { recursive: true });
fs.mkdirSync(path.join(out, 'css'), { recursive: true });

const shim = (f) => path.join(__dirname, 'shims', f);
(async () => {
await esbuild.build({
  entryPoints: [path.join(__dirname, 'entry.js')],
  bundle: true, platform: 'browser', format: 'iife', target: 'es2020',
  outfile: path.join(out, 'js', 'serveur-demo.js'),
  define: { 'process.env': '{}', __dirname: '"/"' },
  alias: {
    express: shim('express.js'), 'node:sqlite': shim('sqlite.js'),
    'node:fs': shim('empty.js'), 'node:path': shim('empty.js'),
  },
  plugins: [{
    name: 'security',
    setup(b) { b.onResolve({ filter: /\/security$/ }, () => ({ path: shim('security.js') })); },
  }],
  logLevel: 'warning',
});


fs.copyFileSync(path.join(root, 'node_modules/sql.js/dist/sql-asm.js'), path.join(out, 'js', 'sql-asm.js'));
fs.copyFileSync(path.join(root, 'public/js/app.js'), path.join(out, 'js', 'app.js'));
fs.copyFileSync(path.join(root, 'public/css/style.css'), path.join(out, 'css', 'style.css'));

let html = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');
html = html.replace('</title>', `</title>
  <meta name="claude:search" content="Démonstration d'une application de réservation en ligne d'un stade municipal, aux couleurs rouge et blanc. On choisit une date et une tranche horaire sur un calendrier, puis on gère les réservations, les encaissements, la comptabilité mensuelle et la transparence des comptes depuis un espace de gestion.">`);
html = html.replace('<header class="topbar">', `<div class="demo-banner">Démonstration avec des données fictives. Espace gestion : identifiant <strong>admin</strong>, mot de passe <strong>admin123</strong>.<button type="button" class="btn ghost sm" onclick="resetDemo()">Réinitialiser</button></div>
  <header class="topbar">`);
html = html.replace('<script src="js/app.js"></script>', '<script src="js/sql-asm.js"></script>\n  <script src="js/serveur-demo.js"></script>\n  <script src="js/app.js"></script>');
fs.writeFileSync(path.join(out, 'index.html'), html);
console.log('Démo construite dans', out);
})();
