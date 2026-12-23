'use strict';
// Mini-Express pour navigateur : exécute les routes de server/app.js sans réseau.
function compile(path) {
  if (path === '*') return /^.*$/;
  const keys = [];
  const src = path.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; });
  const re = new RegExp(`^${src}$`);
  re.keys = keys;
  return re;
}

function express() {
  const stack = [];
  const add = (method) => (path, ...fns) => {
    const re = compile(path);
    for (const fn of fns) stack.push({ method, re, fn });
  };
  const app = {
    disable() {}, set() {},
    use(a, ...fns) {
      if (typeof a === 'function') { stack.push({ method: null, prefix: '', fn: a }); fns.forEach((f) => stack.push({ method: null, prefix: '', fn: f })); }
      else fns.forEach((f) => stack.push({ method: null, prefix: a, fn: f }));
    },
    get: add('GET'), post: add('POST'), put: add('PUT'), patch: add('PATCH'), delete: add('DELETE'),
    /** Traite une requête et renvoie { status, headers, body }. */
    handle({ method, url, headers = {}, body }) {
      return new Promise((resolve) => {
        const u = new URL(url, 'http://demo.local');
        const req = {
          method, url, path: u.pathname, headers, body: body ?? {}, ip: 'demo', params: {},
          query: Object.fromEntries(u.searchParams.entries()),
        };
        const out = { status: 200, headers: {}, body: '' };
        let finished = false;
        const end = () => { if (!finished) { finished = true; resolve(out); } };
        const res = {
          status(n) { out.status = n; return res; },
          set(k, v) { if (typeof k === 'object') Object.assign(out.headers, k); else out.headers[k.toLowerCase()] = v; return res; },
          json(o) { out.headers['content-type'] = 'application/json'; out.body = JSON.stringify(o); end(); return res; },
          send(s) { out.body = String(s); end(); return res; },
          sendFile() { out.status = 404; out.body = ''; end(); },
        };
        let i = 0;
        const next = (err) => {
          if (finished) return;
          while (i < stack.length) {
            const layer = stack[i++];
            if (layer.method && layer.method !== method) continue;
            if (layer.re) {
              const m = layer.re.exec(req.path);
              if (!m) continue;
              (layer.re.keys || []).forEach((k, j) => { req.params[k] = decodeURIComponent(m[j + 1]); });
            } else if (layer.prefix && !(req.path === layer.prefix || req.path.startsWith(`${layer.prefix}/`))) continue;
            const isErr = layer.fn.length === 4;
            if (err ? !isErr : isErr) continue;
            try {
              const r = err ? layer.fn(err, req, res, next) : layer.fn(req, res, next);
              if (r && r.catch) r.catch(next);
            } catch (e) { next(e); }
            return;
          }
          if (err) { console.error(err); out.status = 500; out.body = JSON.stringify({ error: String(err.message || err) }); }
          else out.status = 404;
          end();
        };
        next();
      });
    },
  };
  return app;
}
express.json = () => (_req, _res, next) => next();
express.static = () => (_req, _res, next) => next();
module.exports = express;
