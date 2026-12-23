/* Stade Municipal de Fadiouf Ndiaye – application de réservation et de comptabilité */
'use strict';

(() => {
  // =================================================================
  // Utilitaires
  // =================================================================
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const app = $('#app');

  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
  const money = (n) => `${new Intl.NumberFormat('fr-FR').format(n || 0)} FCFA`;
  const fmtDate = (s, opts = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) =>
    new Date(`${s}T12:00:00Z`).toLocaleDateString('fr-FR', { ...opts, timeZone: 'UTC' });
  const shortDate = (s) => fmtDate(s, { day: '2-digit', month: '2-digit', year: 'numeric' });
  const monthLabel = (m) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const addDays = (s, n) => { const d = new Date(`${s}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const addMonths = (m, n) => { const d = new Date(`${m}-01T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 7); };
  const todayStr = () => new Date().toISOString().slice(0, 10);

  const LABELS = {
    status: { en_attente: ['En attente', 'orange'], confirmee: ['Confirmée', 'green'], annulee: ['Annulée', 'grey'] },
    payment: { paye: ['Payé', 'green'], non_paye: ['Non payé', 'red'] },
    activity: { match: 'Match', entrainement: 'Entraînement', tournoi: 'Tournoi', evenement: 'Événement', autre: 'Autre' },
    method: { especes: 'Espèces', wave: 'Wave', orange_money: 'Orange Money', free_money: 'Free Money', virement: 'Virement', cheque: 'Chèque' },
    role: { admin: 'Administrateur', gestionnaire: 'Gestionnaire', lecteur: 'Lecteur (contrôle)' },
    slotState: { libre: ['Disponible', 'green'], reserve: ['Réservé', 'red'], en_attente: ['En attente', 'orange'], passe: ['Passé', 'grey'] },
  };
  const badge = (map, key) => { const [t, c] = map[key] || [key, 'grey']; return `<span class="badge ${c}">${esc(t)}</span>`; };

  async function api(method, url, body) {
    const res = await fetch(url, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
      credentials: 'same-origin',
    });
    const isJson = (res.headers.get('content-type') || '').includes('json');
    const data = isJson ? await res.json() : await res.text();
    if (!res.ok) {
      if (res.status === 401 && state.user && !url.startsWith('/api/auth')) {
        state.user = null; renderNav(); go('/connexion');
      }
      throw new Error((data && data.error) || `Erreur ${res.status}`);
    }
    return data;
  }

  let toastTimer;
  function toast(msg, error = false) {
    const t = $('#toast');
    t.textContent = msg;
    t.className = `toast show${error ? ' error' : ''}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.className = 'toast'; }, 3500);
  }

  function openModal(html) {
    $('#modal-content').innerHTML = html;
    $('#modal').hidden = false;
    const f = $('#modal-content input, #modal-content select, #modal-content button');
    if (f) f.focus();
    return $('#modal-content');
  }
  function closeModal() { $('#modal').hidden = true; $('#modal-content').innerHTML = ''; }
  $('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal' || e.target.closest('.modal-close')) closeModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

  /** Boîte de confirmation intégrée (remplace window.confirm). Résout true/false. */
  function ask(message, { ok = 'Confirmer', cancel = 'Annuler', danger = false } = {}) {
    return new Promise((resolve) => {
      const el = document.createElement('div');
      el.className = 'modal confirm';
      el.innerHTML = `<div class="modal-box" role="alertdialog" aria-modal="true">
        <p class="confirm-text"></p>
        <div class="btn-group" style="justify-content:flex-end">
          <button type="button" class="btn ghost" data-r="0"></button>
          <button type="button" class="btn ${danger ? '' : 'ok'}" data-r="1"></button>
        </div></div>`;
      el.querySelector('.confirm-text').textContent = message;
      el.querySelector('[data-r="0"]').textContent = cancel;
      el.querySelector('[data-r="1"]').textContent = ok;
      const done = (v) => { el.remove(); document.removeEventListener('keydown', key, true); resolve(v); };
      const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); done(false); } };
      el.addEventListener('click', (e) => {
        if (e.target === el) done(false);
        const b = e.target.closest('[data-r]');
        if (b) done(b.dataset.r === '1');
      });
      document.addEventListener('keydown', key, true);
      document.body.appendChild(el);
      el.querySelector('[data-r="1"]').focus();
    });
  }

  const formData = (form) => Object.fromEntries(new FormData(form).entries());
  const spinner = () => { app.innerHTML = '<div class="spinner" aria-label="Chargement"></div>'; };

  /** Exécute une action asynchrone sur un bouton en le désactivant pendant l'appel. */
  async function busy(btn, fn) {
    if (btn) btn.disabled = true;
    try { return await fn(); } catch (e) { toast(e.message, true); return undefined; } finally { if (btn) btn.disabled = false; }
  }

  // =================================================================
  // État & navigation
  // =================================================================
  const state = { user: null, info: null, meta: null };
  const canWrite = () => state.user && ['admin', 'gestionnaire'].includes(state.user.role);
  const isAdmin = () => state.user && state.user.role === 'admin';

  const go = (path) => { location.hash = `#${path}`; };
  const currentPath = () => (location.hash.replace(/^#/, '') || '/').split('?')[0];
  const query = () => new URLSearchParams(location.hash.split('?')[1] || '');

  function renderNav() {
    const p = currentPath();
    const link = (href, text) => `<a href="#${href}" class="${p === href ? 'active' : ''}">${text}</a>`;
    let html;
    if (state.user) {
      html = link('/admin', 'Accueil') + link('/admin/planning', 'Planning')
        + link('/admin/reservations', 'Réservations') + link('/admin/comptabilite', 'Comptabilité')
        + link('/admin/bilan', 'Bilan');
      if (isAdmin() || state.user.role === 'lecteur') html += link('/admin/journal', 'Journal');
      html += link('/admin/parametres', 'Paramètres') + '<span class="sep"></span>' + link('/', 'Site public')
        + `<button class="linklike" id="logout" title="${esc(state.user.full_name)}">Déconnexion</button>`;
    } else {
      html = link('/', 'Réserver') + link('/suivi', 'Ma réservation');
      if (state.info?.public_transparency) html += link('/transparence', 'Transparence');
      html += link('/connexion', 'Espace gestion');
    }
    $('#nav').innerHTML = html;
    $('#nav').classList.remove('open');
    const lo = $('#logout');
    if (lo) lo.onclick = async () => { await api('POST', '/api/auth/logout').catch(() => {}); state.user = null; renderNav(); go('/'); };
  }
  $('.menu-toggle').onclick = () => $('#nav').classList.toggle('open');

  const routes = {
    '/': viewBooking,
    '/suivi': viewTrack,
    '/transparence': viewTransparency,
    '/connexion': viewLogin,
    '/admin': staff(viewDashboard),
    '/admin/planning': staff(viewPlanning),
    '/admin/reservations': staff(viewBookings),
    '/admin/comptabilite': staff(viewAccounting),
    '/admin/bilan': staff(viewYear),
    '/admin/journal': staff(viewAudit),
    '/admin/parametres': staff(viewSettings),
  };

  function staff(view) {
    return async () => {
      if (!state.user) return go('/connexion');
      if (!state.meta) state.meta = await api('GET', '/api/accounting/meta');
      return view();
    };
  }

  async function router() {
    renderNav();
    closeModal();
    const view = routes[currentPath()] || viewBooking;
    try { await view(); } catch (e) { app.innerHTML = `<div class="alert warn">${esc(e.message)}</div>`; }
    app.focus({ preventScroll: true });
  }
  window.addEventListener('hashchange', router);

  // =================================================================
  // Calendrier réutilisable
  // =================================================================
  function calendar(container, { month, selected, minDate, maxDate, onSelect, onMonth, counts }) {
    const first = new Date(`${month}-01T00:00:00Z`);
    const offset = (first.getUTCDay() + 6) % 7; // lundi = 0
    const days = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
    const t = todayStr();
    let cells = ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d) => `<div class="dow">${d}</div>`).join('');
    cells += '<div></div>'.repeat(offset);
    for (let i = 1; i <= days; i++) {
      const date = `${month}-${String(i).padStart(2, '0')}`;
      const disabled = (minDate && date < minDate) || (maxDate && date > maxDate);
      const c = counts?.[date];
      let dot = '';
      if (c && !disabled) {
        const cls = c.booked >= c.total ? 'full' : c.booked > 0 ? 'mid' : '';
        dot = `<span class="dot ${cls}"></span>`;
      }
      cells += `<button type="button" data-date="${date}" class="${date === selected ? 'selected' : ''} ${date === t ? 'today' : ''}" ${disabled ? 'disabled' : ''}>${i}${dot}</button>`;
    }
    container.innerHTML = `
      <div class="cal-head">
        <button type="button" class="btn ghost sm" data-m="-1" aria-label="Mois précédent">‹</button>
        <strong>${esc(monthLabel(month))}</strong>
        <button type="button" class="btn ghost sm" data-m="1" aria-label="Mois suivant">›</button>
      </div>
      <div class="cal">${cells}</div>
      ${counts ? `<div class="legend"><span><i class="dot" style="display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--ok)"></i>Libre</span>
        <span><i style="display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--warn)"></i>Partiellement réservé</span>
        <span><i style="display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--red)"></i>Complet</span></div>` : ''}`;
    $$('[data-m]', container).forEach((b) => { b.onclick = () => onMonth(addMonths(month, Number(b.dataset.m))); });
    $$('[data-date]', container).forEach((b) => { b.onclick = () => onSelect(b.dataset.date); });
  }

  // =================================================================
  // PUBLIC – Réservation
  // =================================================================
  async function viewBooking() {
    const info = state.info;
    const t = info.today;
    const maxDate = addDays(t, 90);
    const s = { date: query().get('date') || t, month: (query().get('date') || t).slice(0, 7), slot: null };

    app.innerHTML = `
      <section class="hero">
        <h1>Réservez le terrain en ligne</h1>
        <p>Choisissez une date et une tranche horaire disponible au ${esc(info.stadium_name)}.
        Votre demande est enregistrée immédiatement et confirmée par le gestionnaire du stade au moment du paiement.</p>
      </section>
      <div class="split">
        <div class="card"><h2>1. Choisir une date</h2><div id="cal"></div></div>
        <div>
          <div class="card">
            <div class="card-head"><h2 id="slots-title">2. Choisir une tranche horaire</h2><span id="day-type"></span></div>
            <div id="slots" class="slots"></div>
          </div>
          <div class="card" id="form-card" hidden></div>
        </div>
      </div>
      <div class="card mt">
        <h2>Tarifs</h2>
        <div class="table-wrap"><table>
          <thead><tr><th>Tranche</th><th>Horaire</th><th class="num">Lundi – vendredi</th><th class="num">Samedi – dimanche</th></tr></thead>
          <tbody>${info.slots.map((sl) => `<tr><td>${esc(sl.label)}</td><td>${esc(sl.start_time)} – ${esc(sl.end_time)}</td>
            <td class="num">${money(sl.price_weekday)}</td><td class="num">${money(sl.price_weekend)}</td></tr>`).join('')}</tbody>
        </table></div>
        ${info.contact_phone ? `<p class="muted small">Renseignements : ${esc(info.contact_phone)}</p>` : ''}
      </div>`;

    async function drawCal() {
      const cal = await api('GET', `/api/public/calendar?month=${s.month}`).catch(() => null);
      const counts = cal ? Object.fromEntries(cal.days.map((d) => [d.date, d])) : null;
      calendar($('#cal'), {
        month: s.month, selected: s.date, minDate: t, maxDate, counts,
        onSelect: (d) => { s.date = d; s.slot = null; drawCal(); drawSlots(); },
        onMonth: (m) => { s.month = m; drawCal(); },
      });
    }

    async function drawSlots() {
      $('#slots').innerHTML = '<div class="spinner"></div>';
      $('#form-card').hidden = true;
      const av = await api('GET', `/api/public/availability?date=${s.date}`);
      $('#slots-title').textContent = `2. Tranches du ${fmtDate(s.date)}`;
      $('#day-type').innerHTML = av.weekend ? '<span class="badge red">Tarif week-end</span>' : '<span class="badge grey">Tarif semaine</span>';
      if (!av.slots.length) { $('#slots').innerHTML = '<div class="empty">Aucune tranche horaire configurée.</div>'; return; }
      $('#slots').innerHTML = av.slots.map((sl) => `
        <button type="button" class="slot" data-id="${sl.id}" ${sl.state !== 'libre' ? 'disabled' : ''}>
          <div class="time">${esc(sl.start_time)} – ${esc(sl.end_time)}</div>
          <div class="name">${esc(sl.label)}</div>
          <div class="price">${money(sl.price)}</div>
          <div class="state">${badge(LABELS.slotState, sl.state)}</div>
        </button>`).join('');
      $$('.slot', $('#slots')).forEach((b) => {
        b.onclick = () => {
          $$('.slot').forEach((x) => x.classList.remove('selected'));
          b.classList.add('selected');
          s.slot = av.slots.find((x) => x.id === Number(b.dataset.id));
          drawForm();
        };
      });
    }

    function drawForm() {
      const fc = $('#form-card');
      fc.hidden = false;
      fc.innerHTML = `
        <h2>3. Vos informations</h2>
        <div class="alert info">${esc(fmtDate(s.date))} · <strong>${esc(s.slot.start_time)} – ${esc(s.slot.end_time)}</strong> (${esc(s.slot.label)}) · <strong>${money(s.slot.price)}</strong></div>
        <form id="bk-form">
          <div class="row">
            <div class="field"><label for="f-name">Nom et prénom *</label><input id="f-name" name="client_name" required maxlength="100" autocomplete="name"></div>
            <div class="field"><label for="f-phone">Téléphone *</label><input id="f-phone" name="phone" required type="tel" placeholder="77 123 45 67" autocomplete="tel"></div>
          </div>
          <div class="row">
            <div class="field"><label for="f-team">Équipe / association</label><input id="f-team" name="team" maxlength="100"></div>
            <div class="field"><label for="f-act">Activité</label><select id="f-act" name="activity">
              ${info.activities.map((a) => `<option value="${a}">${esc(LABELS.activity[a])}</option>`).join('')}</select></div>
          </div>
          <div class="field"><label for="f-notes">Remarques</label><textarea id="f-notes" name="notes" maxlength="500"></textarea></div>
          <button class="btn block" type="submit">Envoyer ma demande de réservation</button>
          <p class="muted small">Le paiement s'effectue au guichet du stade (espèces) ou par mobile money auprès du gestionnaire. Conservez votre référence.</p>
        </form>`;
      fc.scrollIntoView({ behavior: 'smooth', block: 'start' });
      $('#bk-form').onsubmit = (e) => {
        e.preventDefault();
        busy(e.submitter, async () => {
          const b = await api('POST', '/api/public/bookings', { ...formData(e.target), date: s.date, slot_id: s.slot.id });
          fc.innerHTML = ticketHtml(b, true);
          drawCal();
          $$('.slot').forEach((x) => { if (Number(x.dataset.id) === s.slot.id) { x.disabled = true; x.querySelector('.state').innerHTML = badge(LABELS.slotState, 'en_attente'); } });
          toast('Demande de réservation enregistrée.');
        });
      };
    }

    drawCal();
    drawSlots();
  }

  function ticketHtml(b, fresh) {
    return `
      ${fresh ? '<div class="alert ok">Votre demande a bien été enregistrée. Notez votre référence pour suivre la réservation.</div>' : ''}
      <div class="ticket">
        <div class="muted small">Référence de réservation</div>
        <div class="ref">${esc(b.reference)}</div>
        <dl class="kv mt">
          <dt>Date</dt><dd>${esc(fmtDate(b.date))}</dd>
          <dt>Horaire</dt><dd>${esc(b.start_time)} – ${esc(b.end_time)} (${esc(b.slot_label)})</dd>
          <dt>Nom</dt><dd>${esc(b.client_name)}</dd>
          ${b.team ? `<dt>Équipe</dt><dd>${esc(b.team)}</dd>` : ''}
          <dt>Activité</dt><dd>${esc(LABELS.activity[b.activity] || b.activity)}</dd>
          <dt>Montant</dt><dd>${money(b.amount)}</dd>
          <dt>Statut</dt><dd>${badge(LABELS.status, b.status)} ${badge(LABELS.payment, b.payment_status)}</dd>
        </dl>
      </div>
      <div class="mt no-print"><button class="btn outline print-btn" onclick="window.print()">Imprimer</button></div>`;
  }

  // =================================================================
  // PUBLIC – Suivi
  // =================================================================
  async function viewTrack() {
    app.innerHTML = `
      <div class="page-head"><h1>Suivre ma réservation</h1></div>
      <div class="split">
        <form class="card" id="track">
          <div class="field"><label for="t-ref">Référence</label><input id="t-ref" name="ref" required placeholder="FN-XXXXXX" value="${esc(query().get('ref') || '')}"></div>
          <div class="field"><label for="t-phone">Téléphone utilisé</label><input id="t-phone" name="phone" type="tel" required></div>
          <button class="btn block">Rechercher</button>
        </form>
        <div id="track-result"><div class="card empty">Saisissez votre référence et votre numéro de téléphone.</div></div>
      </div>`;
    $('#track').onsubmit = (e) => {
      e.preventDefault();
      const { ref, phone } = formData(e.target);
      busy(e.submitter, async () => {
        const b = await api('GET', `/api/public/bookings/${encodeURIComponent(ref.trim())}?phone=${encodeURIComponent(phone)}`);
        $('#track-result').innerHTML = `<div class="card">${ticketHtml(b)}</div>`;
      });
    };
  }

  // =================================================================
  // PUBLIC – Transparence des comptes
  // =================================================================
  async function viewTransparency() {
    const year = query().get('annee') || todayStr().slice(0, 4);
    spinner();
    const r = await api('GET', `/api/public/transparency?year=${year}`);
    const rec = r.categories.filter((c) => c.type === 'recette');
    const dep = r.categories.filter((c) => c.type === 'depense');
    app.innerHTML = `
      <section class="hero">
        <h1>Transparence des comptes – ${esc(year)}</h1>
        <p>La commune publie les recettes et les dépenses du stade municipal, mois par mois. Les données personnelles des usagers ne sont jamais publiées.</p>
      </section>
      <div class="page-head">
        <div class="btn-group">
          <a class="btn ghost sm" href="#/transparence?annee=${Number(year) - 1}">‹ ${Number(year) - 1}</a>
          <a class="btn ghost sm" href="#/transparence?annee=${Number(year) + 1}">${Number(year) + 1} ›</a>
        </div>
      </div>
      ${statsRow([
        ['Recettes', money(r.total.recettes), '', 'pos'],
        ['Dépenses', money(r.total.depenses), '', 'neg'],
        ['Solde', money(r.total.solde), '', r.total.solde >= 0 ? 'pos' : 'neg'],
        ['Réservations', r.total.reservations, 'créneaux confirmés'],
      ])}
      <div class="card mt"><h2>Évolution mensuelle</h2>${monthBars(r.months)}</div>
      <div class="grid grid-2 mt">
        <div class="card"><h2>Recettes par catégorie</h2>${hbars(rec, false)}</div>
        <div class="card"><h2>Dépenses par catégorie</h2>${hbars(dep, true)}</div>
      </div>
      <div class="card mt">${yearTable(r)}</div>`;
  }

  // =================================================================
  // Connexion
  // =================================================================
  async function viewLogin() {
    if (state.user) return go('/admin');
    app.innerHTML = `
      <form class="card login-box" id="login">
        <h1>Espace gestion</h1>
        <p class="muted small">Réservé au personnel du stade et aux élus chargés du contrôle des comptes.</p>
        <div class="field"><label for="l-u">Identifiant</label><input id="l-u" name="username" required autocomplete="username"></div>
        <div class="field"><label for="l-p">Mot de passe</label><input id="l-p" name="password" type="password" required autocomplete="current-password"></div>
        <button class="btn block">Se connecter</button>
      </form>`;
    $('#login').onsubmit = (e) => {
      e.preventDefault();
      busy(e.submitter, async () => {
        state.user = await api('POST', '/api/auth/login', formData(e.target));
        toast(`Bienvenue, ${state.user.full_name}`);
        go('/admin');
      });
    };
  }

  // =================================================================
  // Composants de rapport
  // =================================================================
  function statsRow(items) {
    return `<div class="grid grid-4">${items.map(([label, value, sub, cls]) => `
      <div class="stat ${cls || ''}"><div class="label">${esc(label)}</div><div class="value">${esc(value)}</div>${sub ? `<div class="sub">${esc(sub)}</div>` : ''}</div>`).join('')}</div>`;
  }

  function barChart(series, { labelOf, height = 180 }) {
    const W = 760; const H = height; const pad = { l: 46, r: 6, t: 8, b: 22 };
    const max = Math.max(1, ...series.flatMap((s) => [s.r, s.d]));
    const n = series.length;
    const bw = (W - pad.l - pad.r) / n;
    const y = (v) => pad.t + (H - pad.t - pad.b) * (1 - v / max);
    const ticks = [0, 0.5, 1].map((f) => Math.round(max * f));
    const fmtK = (v) => (v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${Math.round(v / 1e3)}k` : v);
    let g = ticks.map((v) => `<line class="grid-line" x1="${pad.l}" x2="${W - pad.r}" y1="${y(v)}" y2="${y(v)}"/><text x="${pad.l - 6}" y="${y(v) + 3}" text-anchor="end">${fmtK(v)}</text>`).join('');
    series.forEach((s, i) => {
      const x = pad.l + i * bw;
      const w = Math.max(1, bw / 2 - 1.5);
      g += `<rect class="bar-r" x="${x + 1}" y="${y(s.r)}" width="${w}" height="${y(0) - y(s.r)}"><title>${esc(s.title)} – recettes : ${money(s.r)}</title></rect>`;
      g += `<rect class="bar-d" x="${x + 1 + w + 1}" y="${y(s.d)}" width="${w}" height="${y(0) - y(s.d)}"><title>${esc(s.title)} – dépenses : ${money(s.d)}</title></rect>`;
      const lbl = labelOf(s, i);
      if (lbl) g += `<text x="${x + bw / 2}" y="${H - 6}" text-anchor="middle">${esc(lbl)}</text>`;
    });
    return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Recettes et dépenses">${g}</svg>
      <div class="legend"><span><i style="display:inline-block;width:10px;height:10px;background:var(--red)"></i>Recettes</span>
      <span><i style="display:inline-block;width:10px;height:10px;background:#e7a3ae"></i>Dépenses</span></div></div>`;
  }

  const monthBars = (months) => barChart(
    months.map((m) => ({ r: m.recettes, d: m.depenses, title: monthLabel(m.month) })),
    { labelOf: (s) => s.title.slice(0, 4) },
  );
  const dailyBars = (daily) => barChart(
    daily.map((d) => ({ r: d.recettes, d: d.depenses, title: shortDate(d.date) })),
    { labelOf: (_s, i) => ((i + 1) % 5 === 0 || i === 0 ? String(i + 1) : '') },
  );

  function hbars(rows, alt) {
    if (!rows.length) return '<div class="empty">Aucune donnée.</div>';
    const max = Math.max(...rows.map((r) => r.total));
    return rows.map((r) => `<div class="hbar"><span>${esc(r.category)}</span>
      <div class="track"><div class="fill ${alt ? 'alt' : ''}" style="width:${(r.total / max) * 100}%"></div></div>
      <span class="num nowrap">${money(r.total)}</span></div>`).join('');
  }

  function yearTable(r, linkable = false) {
    return `<div class="table-wrap"><table>
      <thead><tr><th>Mois</th><th class="num">Réservations</th><th class="num">Recettes</th><th class="num">Dépenses</th><th class="num">Solde</th><th>Statut</th></tr></thead>
      <tbody>${r.months.map((m) => `<tr>
        <td>${linkable ? `<a href="#/admin/comptabilite?mois=${m.month}">${esc(monthLabel(m.month))}</a>` : esc(monthLabel(m.month))}</td>
        <td class="num">${m.reservations}</td><td class="num amount-pos">${money(m.recettes)}</td>
        <td class="num amount-neg">${money(m.depenses)}</td><td class="num"><strong>${money(m.solde)}</strong></td>
        <td>${m.cloture ? '<span class="badge green">Clôturé</span>' : '<span class="badge grey">Ouvert</span>'}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td>Total ${esc(r.year)}</td><td class="num">${r.total.reservations}</td><td class="num">${money(r.total.recettes)}</td>
        <td class="num">${money(r.total.depenses)}</td><td class="num">${money(r.total.solde)}</td><td></td></tr></tfoot>
    </table></div>`;
  }

  function bookingRows(list, { withDate = true, compact = false } = {}) {
    if (!list.length) return '<div class="empty">Aucune réservation.</div>';
    if (compact) {
      return `<div class="table-wrap"><table>
        <thead><tr>${withDate ? '<th>Date</th>' : ''}<th>Horaire</th><th>Client</th><th>État</th><th></th></tr></thead>
        <tbody>${list.map((b) => `<tr>
          ${withDate ? `<td class="nowrap">${esc(fmtDate(b.date, { weekday: 'short', day: 'numeric', month: 'short' }))}</td>` : ''}
          <td class="nowrap"><strong>${esc(b.start_time)}–${esc(b.end_time)}</strong></td>
          <td>${esc(b.team || b.client_name)}<div class="muted small">${esc(b.reference)} · ${money(b.amount)}</div></td>
          <td>${b.status === 'confirmee' ? badge(LABELS.payment, b.payment_status) : badge(LABELS.status, b.status)}</td>
          <td><button class="btn ghost sm" data-open="${b.id}">Gérer</button></td></tr>`).join('')}</tbody></table></div>`;
    }
    return `<div class="table-wrap"><table>
      <thead><tr><th>Réf.</th>${withDate ? '<th>Date</th>' : ''}<th>Horaire</th><th>Client</th><th>Téléphone</th><th class="num">Montant</th><th>Statut</th><th>Paiement</th><th></th></tr></thead>
      <tbody>${list.map((b) => `<tr>
        <td class="nowrap"><strong>${esc(b.reference)}</strong></td>
        ${withDate ? `<td class="nowrap">${esc(shortDate(b.date))}</td>` : ''}
        <td class="nowrap">${esc(b.start_time)}–${esc(b.end_time)}</td>
        <td>${esc(b.client_name)}${b.team ? `<div class="muted small">${esc(b.team)}</div>` : ''}</td>
        <td class="nowrap">${esc(b.phone)}</td>
        <td class="num">${money(b.amount)}</td>
        <td>${badge(LABELS.status, b.status)}</td>
        <td>${badge(LABELS.payment, b.payment_status)}</td>
        <td><button class="btn ghost sm" data-open="${b.id}">Gérer</button></td></tr>`).join('')}</tbody></table></div>`;
  }

  function bindBookingOpen(root, refresh) {
    $$('[data-open]', root).forEach((b) => { b.onclick = () => bookingModal(Number(b.dataset.open), refresh); });
  }

  // =================================================================
  // Fiche réservation (modale)
  // =================================================================
  async function bookingModal(id, refresh) {
    const b = await api('GET', `/api/bookings/${id}`);
    const methods = state.meta.payment_methods.map((m) => `<option value="${m}">${esc(LABELS.method[m])}</option>`).join('');
    const box = openModal(`
      <h2>Réservation ${esc(b.reference)}</h2>
      <dl class="kv">
        <dt>Date</dt><dd>${esc(fmtDate(b.date))}</dd>
        <dt>Horaire</dt><dd>${esc(b.start_time)} – ${esc(b.end_time)} (${esc(b.slot_label)})</dd>
        <dt>Client</dt><dd>${esc(b.client_name)} · ${esc(b.phone)}</dd>
        ${b.team ? `<dt>Équipe</dt><dd>${esc(b.team)}</dd>` : ''}
        <dt>Activité</dt><dd>${esc(LABELS.activity[b.activity] || b.activity)}</dd>
        <dt>Montant</dt><dd>${money(b.amount)}</dd>
        <dt>Statut</dt><dd>${badge(LABELS.status, b.status)} ${badge(LABELS.payment, b.payment_status)}
          ${b.payment_method ? `<span class="muted small">(${esc(LABELS.method[b.payment_method])}, le ${esc(shortDate(b.paid_at))})</span>` : ''}</dd>
        <dt>Origine</dt><dd>${b.source === 'en_ligne' ? 'Réservation en ligne' : `Guichet${b.created_by_name ? ` – ${esc(b.created_by_name)}` : ''}`}</dd>
        ${b.notes ? `<dt>Remarques</dt><dd>${esc(b.notes)}</dd>` : ''}
      </dl>
      ${canWrite() && b.status !== 'annulee' ? `
        <hr style="border:0;border-top:1px solid var(--line);margin:1rem 0">
        ${b.payment_status === 'non_paye' && b.amount > 0 ? `
          <form id="pay-form" class="row">
            <div><label for="pm">Encaisser le paiement</label><select id="pm" name="payment_method">${methods}</select></div>
            <div class="shrink"><button class="btn ok">Encaisser ${money(b.amount)}</button></div>
          </form>` : ''}
        <div class="btn-group mt">
          ${b.status === 'en_attente' ? '<button class="btn" id="b-confirm">Confirmer sans paiement</button>' : ''}
          <button class="btn outline" id="b-cancel">Annuler la réservation</button>
        </div>` : ''}`);

    const done = (msg) => { toast(msg); closeModal(); refresh && refresh(); };
    const pf = $('#pay-form', box);
    if (pf) pf.onsubmit = (e) => { e.preventDefault(); busy(e.submitter, async () => { await api('POST', `/api/bookings/${id}/pay`, formData(pf)); done('Paiement encaissé et enregistré en recette.'); }); };
    const bc = $('#b-confirm', box);
    if (bc) bc.onclick = () => busy(bc, async () => { await api('PATCH', `/api/bookings/${id}/status`, { status: 'confirmee' }); done('Réservation confirmée.'); });
    const bx = $('#b-cancel', box);
    if (bx) {
      bx.onclick = async () => {
        let refund = false;
        if (b.payment_status === 'paye') {
          refund = await ask(`Cette réservation a été payée (${money(b.amount)}). L'annuler enregistrera un remboursement de ce montant en dépense.`, { ok: 'Annuler et rembourser', cancel: 'Garder la réservation', danger: true });
          if (!refund) return;
        } else if (!(await ask('Annuler cette réservation ? Le créneau sera libéré.', { ok: 'Annuler la réservation', cancel: 'Garder', danger: true }))) return;
        busy(bx, async () => { await api('PATCH', `/api/bookings/${id}/status`, { status: 'annulee', refund }); done('Réservation annulée.'); });
      };
    }
  }

  function newBookingModal(preset = {}, refresh) {
    const slots = state.info.slots;
    const methods = state.meta.payment_methods.map((m) => `<option value="${m}">${esc(LABELS.method[m])}</option>`).join('');
    const box = openModal(`
      <h2>Nouvelle réservation (guichet)</h2>
      <form id="nb">
        <div class="row">
          <div class="field"><label>Date</label><input type="date" name="date" required value="${esc(preset.date || todayStr())}"></div>
          <div class="field"><label>Tranche</label><select name="slot_id">${slots.map((s) => `<option value="${s.id}" ${preset.slot_id === s.id ? 'selected' : ''}>${esc(s.start_time)}–${esc(s.end_time)} · ${esc(s.label)}</option>`).join('')}</select></div>
        </div>
        <div class="row">
          <div class="field"><label>Nom du client</label><input name="client_name" required></div>
          <div class="field"><label>Téléphone</label><input name="phone" type="tel" required></div>
        </div>
        <div class="row">
          <div class="field"><label>Équipe</label><input name="team"></div>
          <div class="field"><label>Activité</label><select name="activity">${state.info.activities.map((a) => `<option value="${a}">${esc(LABELS.activity[a])}</option>`).join('')}</select></div>
        </div>
        <div class="row">
          <div class="field"><label>Montant (vide = tarif)</label><input name="amount" type="number" min="0" step="500" placeholder="Tarif automatique"></div>
          <div class="field"><label>Paiement immédiat</label><select name="payment_method"><option value="">Non – à encaisser plus tard</option>${methods}</select></div>
        </div>
        <div class="field"><label>Remarques</label><textarea name="notes"></textarea></div>
        <button class="btn block">Enregistrer la réservation</button>
      </form>`);
    $('#nb', box).onsubmit = (e) => {
      e.preventDefault();
      const d = formData(e.target);
      d.slot_id = Number(d.slot_id);
      if (d.amount === '') delete d.amount; else d.amount = Number(d.amount);
      if (!d.payment_method) delete d.payment_method;
      busy(e.submitter, async () => {
        const b = await api('POST', '/api/bookings', d);
        toast(`Réservation ${b.reference} enregistrée.`);
        closeModal();
        refresh && refresh();
      });
    };
  }

  // =================================================================
  // ESPACE GESTION – Tableau de bord
  // =================================================================
  async function viewDashboard() {
    spinner();
    const d = await api('GET', '/api/dashboard');
    app.innerHTML = `
      <div class="page-head">
        <div><h1>Tableau de bord</h1><div class="muted">${esc(fmtDate(d.today))} · Connecté : ${esc(state.user.full_name)} (${esc(LABELS.role[state.user.role])})</div></div>
        ${canWrite() ? '<button class="btn" id="new-bk">+ Nouvelle réservation</button>' : ''}
      </div>
      ${statsRow([
        [`Recettes ${monthLabel(d.month)}`, money(d.total_recettes), '', 'pos'],
        ['Dépenses du mois', money(d.total_depenses), '', 'neg'],
        ['Solde du mois', money(d.solde), '', d.solde >= 0 ? 'pos' : 'neg'],
        ["Taux d'occupation", `${d.reservations.taux_occupation} %`, `${d.reservations.confirmees} créneaux confirmés`],
      ])}
      ${d.reservations.impayees ? `<div class="alert warn mt">${d.reservations.impayees} réservation(s) confirmée(s) non payée(s) ce mois-ci, pour ${money(d.reservations.montant_impaye)}.</div>` : ''}
      <div class="grid grid-2 mt">
        <div class="card"><div class="card-head"><h2>Aujourd'hui</h2><a href="#/admin/planning" class="small">Voir le planning</a></div><div id="today-list">${bookingRows(d.today_bookings, { withDate: false, compact: true })}</div></div>
        <div class="card"><div class="card-head"><h2>Demandes en attente</h2><span class="badge orange">${d.pending.length}</span></div><div id="pending-list">${bookingRows(d.pending, { compact: true })}</div></div>
      </div>
      <div class="card mt"><h2>Recettes et dépenses du mois, jour par jour</h2>${dailyBars(d.daily)}</div>`;
    bindBookingOpen(app, viewDashboard);
    const nb = $('#new-bk');
    if (nb) nb.onclick = () => newBookingModal({}, viewDashboard);
  }

  // =================================================================
  // Planning hebdomadaire
  // =================================================================
  async function viewPlanning() {
    const t = todayStr();
    const ref = query().get('semaine') || t;
    const dow = (new Date(`${ref}T00:00:00Z`).getUTCDay() + 6) % 7;
    const monday = addDays(ref, -dow);
    const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
    spinner();
    const [list, slots] = await Promise.all([
      api('GET', `/api/bookings?from=${days[0]}&to=${days[6]}`),
      api('GET', '/api/slots'),
    ]);
    const active = slots.filter((s) => s.active);
    const map = new Map(list.filter((b) => b.status !== 'annulee').map((b) => [`${b.date}|${b.slot_id}`, b]));
    let grid = '<div class="ph"></div>' + days.map((d) => `<div class="ph ${d === t ? 'today' : ''}">${esc(fmtDate(d, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }))}</div>`).join('');
    for (const s of active) {
      grid += `<div class="pt">${esc(s.start_time)}–${esc(s.end_time)}<div class="muted small">${esc(s.label)}</div></div>`;
      for (const d of days) {
        const b = map.get(`${d}|${s.id}`);
        grid += b
          ? `<div class="cell ${b.status}" data-open="${b.id}" title="${esc(b.client_name)}"><div class="who">${esc(b.team || b.client_name)}</div><div class="small">${b.payment_status === 'paye' ? 'Payé' : 'Non payé'}</div></div>`
          : `<div class="cell" ${canWrite() && d >= t ? `data-new="${d}|${s.id}"` : ''}><span class="free">${d >= t ? 'Libre' : '—'}</span></div>`;
      }
    }
    app.innerHTML = `
      <div class="page-head">
        <h1>Planning de la semaine</h1>
        <div class="btn-group">
          <a class="btn ghost sm" href="#/admin/planning?semaine=${addDays(monday, -7)}">‹ Semaine précédente</a>
          <a class="btn ghost sm" href="#/admin/planning?semaine=${t}">Aujourd'hui</a>
          <a class="btn ghost sm" href="#/admin/planning?semaine=${addDays(monday, 7)}">Semaine suivante ›</a>
        </div>
      </div>
      <p class="muted">Du ${esc(fmtDate(days[0]))} au ${esc(fmtDate(days[6]))}. ${canWrite() ? 'Cliquez sur une case libre pour réserver au guichet.' : ''}</p>
      <div class="table-wrap"><div class="planning" style="grid-template-columns: 120px repeat(7, minmax(110px, 1fr)); min-width: 900px">${grid}</div></div>
      <div class="legend"><span><i style="display:inline-block;width:12px;height:12px;background:var(--red)"></i>Confirmée</span>
        <span><i style="display:inline-block;width:12px;height:12px;background:var(--warn-soft);border:1px solid var(--warn)"></i>En attente</span></div>`;
    bindBookingOpen(app, viewPlanning);
    $$('[data-new]').forEach((c) => {
      c.onclick = () => { const [date, sid] = c.dataset.new.split('|'); newBookingModal({ date, slot_id: Number(sid) }, viewPlanning); };
    });
  }

  // =================================================================
  // Liste des réservations
  // =================================================================
  async function viewBookings() {
    const q = query();
    const t = todayStr();
    const f = {
      from: q.get('du') || t.slice(0, 7) + '-01', to: q.get('au') || '', status: q.get('statut') || '',
      payment: q.get('paiement') || '', q: q.get('q') || '',
    };
    app.innerHTML = `
      <div class="page-head"><h1>Réservations</h1>${canWrite() ? '<button class="btn" id="new-bk">+ Nouvelle réservation</button>' : ''}</div>
      <form class="card" id="filters">
        <div class="row">
          <div><label>Du</label><input type="date" name="du" value="${esc(f.from)}"></div>
          <div><label>Au</label><input type="date" name="au" value="${esc(f.to)}"></div>
          <div><label>Statut</label><select name="statut"><option value="">Tous</option>
            ${Object.entries(LABELS.status).map(([k, [v]]) => `<option value="${k}" ${f.status === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
          <div><label>Paiement</label><select name="paiement"><option value="">Tous</option>
            ${Object.entries(LABELS.payment).map(([k, [v]]) => `<option value="${k}" ${f.payment === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
          <div><label>Recherche</label><input name="q" value="${esc(f.q)}" placeholder="Nom, téléphone, réf."></div>
          <div class="shrink"><button class="btn">Filtrer</button></div>
        </div>
      </form>
      <div class="card" id="bk-list"><div class="spinner"></div></div>`;
    $('#filters').onsubmit = (e) => {
      e.preventDefault();
      const p = new URLSearchParams(Object.entries(formData(e.target)).filter(([, v]) => v));
      go(`/admin/reservations?${p}`);
    };
    const nb = $('#new-bk');
    if (nb) nb.onclick = () => newBookingModal({}, viewBookings);
    const p = new URLSearchParams();
    if (f.from) p.set('from', f.from);
    if (f.to) p.set('to', f.to);
    if (f.status) p.set('status', f.status);
    if (f.payment) p.set('payment', f.payment);
    if (f.q) p.set('q', f.q);
    const list = await api('GET', `/api/bookings?${p}`);
    const total = list.filter((b) => b.status !== 'annulee').reduce((a, b) => a + b.amount, 0);
    const paid = list.filter((b) => b.payment_status === 'paye' && b.status !== 'annulee').reduce((a, b) => a + b.amount, 0);
    $('#bk-list').innerHTML = `<div class="card-head"><h2>${list.length} réservation(s)</h2>
      <span class="muted small">Montant total : <strong>${money(total)}</strong> · encaissé : <strong>${money(paid)}</strong></span></div>${bookingRows(list)}`;
    bindBookingOpen($('#bk-list'), viewBookings);
  }

  // =================================================================
  // Comptabilité mensuelle
  // =================================================================
  async function viewAccounting() {
    const month = query().get('mois') || todayStr().slice(0, 7);
    spinner();
    const r = await api('GET', `/api/reports/monthly?month=${month}`);
    const closed = !!r.closure;
    const tab = query().get('onglet') || 'synthese';
    app.innerHTML = `
      <div class="page-head">
        <div><h1>Comptabilité – <span style="text-transform:capitalize">${esc(monthLabel(month))}</span></h1>
          ${closed ? `<span class="badge green">Mois clôturé le ${esc(shortDate(r.closure.closed_at.slice(0, 10)))}${r.closure.closed_by_name ? ` par ${esc(r.closure.closed_by_name)}` : ''}</span>` : '<span class="badge grey">Mois ouvert</span>'}
        </div>
        <div class="btn-group no-print">
          <a class="btn ghost sm" href="#/admin/comptabilite?mois=${addMonths(month, -1)}&onglet=${tab}">‹ Mois précédent</a>
          <a class="btn ghost sm" href="#/admin/comptabilite?mois=${addMonths(month, 1)}&onglet=${tab}">Mois suivant ›</a>
          <a class="btn outline sm csv-link" href="/api/reports/monthly.csv?month=${month}">Exporter (CSV / Excel)</a>
          <button class="btn outline sm print-btn" onclick="window.print()">Imprimer</button>
          ${isAdmin() ? (closed ? '<button class="btn ghost sm" id="reopen">Rouvrir le mois</button>' : '<button class="btn sm" id="close">Clôturer le mois</button>') : ''}
        </div>
      </div>
      ${statsRow([
        ['Recettes', money(r.total_recettes), `${r.transactions.filter((x) => x.type === 'recette').length} opération(s)`, 'pos'],
        ['Dépenses', money(r.total_depenses), `${r.transactions.filter((x) => x.type === 'depense').length} opération(s)`, 'neg'],
        ['Solde', money(r.solde), '', r.solde >= 0 ? 'pos' : 'neg'],
        ['Impayés', money(r.reservations.montant_impaye), `${r.reservations.impayees} réservation(s) confirmée(s)`],
      ])}
      <div class="tabs mt no-print">
        <button data-tab="synthese" class="${tab === 'synthese' ? 'active' : ''}">Synthèse</button>
        <button data-tab="journal" class="${tab === 'journal' ? 'active' : ''}">Journal des opérations</button>
        <button data-tab="reservations" class="${tab === 'reservations' ? 'active' : ''}">Activité du terrain</button>
      </div>
      <div id="tab-body"></div>`;

    $$('[data-tab]').forEach((b) => { b.onclick = () => go(`/admin/comptabilite?mois=${month}&onglet=${b.dataset.tab}`); });
    const cl = $('#close');
    if (cl) {
      cl.onclick = async () => {
        if (!(await ask(`Clôturer ${monthLabel(month)} ? Aucune opération ne pourra plus être ajoutée ou supprimée sur ce mois.`, { ok: 'Clôturer le mois' }))) return;
        busy(cl, async () => { await api('POST', '/api/closures', { month }); toast('Mois clôturé.'); viewAccounting(); });
      };
    }
    const ro = $('#reopen');
    if (ro) {
      ro.onclick = async () => {
        if (!(await ask('Rouvrir ce mois ? Cette opération est tracée dans le journal.', { ok: 'Rouvrir', danger: true }))) return;
        busy(ro, async () => { await api('DELETE', `/api/closures/${month}`); toast('Mois rouvert.'); viewAccounting(); });
      };
    }

    const body = $('#tab-body');
    if (tab === 'synthese') {
      body.innerHTML = `
        <div class="card"><h2>Évolution quotidienne</h2>${dailyBars(r.daily)}</div>
        <div class="grid grid-2 mt">
          <div class="card"><h2>Recettes par catégorie</h2>${hbars(r.recettes_par_categorie, false)}</div>
          <div class="card"><h2>Dépenses par catégorie</h2>${hbars(r.depenses_par_categorie, true)}</div>
        </div>`;
    } else if (tab === 'journal') {
      const opts = (arr) => arr.map((c) => `<option>${esc(c)}</option>`).join('');
      const methods = state.meta.payment_methods.map((m) => `<option value="${m}">${esc(LABELS.method[m])}</option>`).join('');
      const defaultDate = month === todayStr().slice(0, 7) ? todayStr() : `${month}-01`;
      body.innerHTML = `
        ${canWrite() && !closed ? `
        <form class="card no-print" id="tx-form">
          <h2>Nouvelle opération</h2>
          <div class="row">
            <div><label>Type</label><select name="type" id="tx-type"><option value="depense">Dépense</option><option value="recette">Recette</option></select></div>
            <div><label>Date</label><input type="date" name="date" required value="${defaultDate}" max="${todayStr()}"></div>
            <div><label>Catégorie</label><select name="category" id="tx-cat">${opts(state.meta.depense_categories)}</select></div>
          </div>
          <div class="row mt">
            <div style="flex:2"><label>Libellé</label><input name="label" required maxlength="200" placeholder="Ex. : Facture Senelec novembre"></div>
            <div><label>Montant (FCFA)</label><input name="amount" type="number" min="1" step="1" required></div>
            <div><label>Mode</label><select name="payment_method"><option value="">—</option>${methods}</select></div>
            <div class="shrink"><button class="btn">Ajouter</button></div>
          </div>
        </form>` : ''}
        <div class="card"><div class="card-head"><h2>Journal du mois</h2></div>
          ${r.transactions.length ? `<div class="table-wrap"><table>
            <thead><tr><th>Date</th><th>Type</th><th>Catégorie</th><th>Libellé</th><th>Mode</th><th class="num">Montant</th>${isAdmin() && !closed ? '<th class="no-print"></th>' : ''}</tr></thead>
            <tbody>${[...r.transactions].reverse().map((t) => `<tr>
              <td class="nowrap">${esc(shortDate(t.date))}</td>
              <td>${t.type === 'recette' ? '<span class="badge green">Recette</span>' : '<span class="badge red">Dépense</span>'}</td>
              <td>${esc(t.category)}</td><td>${esc(t.label)}</td><td>${esc(LABELS.method[t.payment_method] || '')}</td>
              <td class="num ${t.type === 'recette' ? 'amount-pos' : 'amount-neg'}">${t.type === 'recette' ? '+' : '−'} ${money(t.amount)}</td>
              ${isAdmin() && !closed ? `<td class="no-print">${t.booking_id ? '' : `<button class="btn ghost sm" data-del="${t.id}">Supprimer</button>`}</td>` : ''}
            </tr>`).join('')}</tbody>
            <tfoot><tr><td colspan="5">Solde du mois</td><td class="num">${money(r.solde)}</td>${isAdmin() && !closed ? '<td></td>' : ''}</tr></tfoot>
          </table></div>` : '<div class="empty">Aucune opération ce mois-ci.</div>'}
        </div>`;
      const tf = $('#tx-form');
      if (tf) {
        $('#tx-type').onchange = (e) => {
          $('#tx-cat').innerHTML = opts(e.target.value === 'recette' ? state.meta.recette_categories : state.meta.depense_categories);
        };
        tf.onsubmit = (e) => {
          e.preventDefault();
          const d = formData(tf);
          d.amount = Number(d.amount);
          if (!d.payment_method) delete d.payment_method;
          busy(e.submitter, async () => {
            await api('POST', '/api/transactions', d);
            toast('Opération enregistrée.');
            if (d.date.slice(0, 7) !== month) go(`/admin/comptabilite?mois=${d.date.slice(0, 7)}&onglet=journal`); else viewAccounting();
          });
        };
      }
      $$('[data-del]').forEach((b) => {
        b.onclick = async () => {
          if (!(await ask('Supprimer définitivement cette opération ? La suppression est tracée dans le journal.', { ok: 'Supprimer', danger: true }))) return;
          busy(b, async () => { await api('DELETE', `/api/transactions/${b.dataset.del}`); toast('Opération supprimée.'); viewAccounting(); });
        };
      });
    } else {
      const rs = r.reservations;
      const maxN = Math.max(1, ...rs.par_tranche.map((x) => x.n));
      body.innerHTML = `
        <div class="grid grid-2">
          <div class="card"><h2>Réservations du mois</h2>
            <dl class="kv"><dt>Confirmées</dt><dd>${rs.confirmees}</dd><dt>En attente</dt><dd>${rs.en_attente}</dd>
            <dt>Annulées</dt><dd>${rs.annulees}</dd><dt>Taux d'occupation</dt><dd>${rs.taux_occupation} %</dd>
            <dt>Impayés</dt><dd>${rs.impayees} · ${money(rs.montant_impaye)}</dd></dl>
            <p class="mt"><a href="#/admin/reservations?du=${month}-01&au=${addDays(`${addMonths(month, 1)}-01`, -1)}">Voir la liste détaillée →</a></p>
          </div>
          <div class="card"><h2>Fréquentation par tranche horaire</h2>
            ${rs.par_tranche.map((x) => `<div class="hbar"><span>${esc(x.start_time)}–${esc(x.end_time)}</span>
              <div class="track"><div class="fill" style="width:${(x.n / maxN) * 100}%"></div></div><span>${x.n}</span></div>`).join('')}
          </div>
        </div>`;
    }
  }

  // =================================================================
  // Bilan annuel
  // =================================================================
  async function viewYear() {
    const year = query().get('annee') || todayStr().slice(0, 4);
    spinner();
    const r = await api('GET', `/api/reports/yearly?year=${year}`);
    app.innerHTML = `
      <div class="page-head"><h1>Bilan annuel ${esc(year)}</h1>
        <div class="btn-group no-print">
          <a class="btn ghost sm" href="#/admin/bilan?annee=${Number(year) - 1}">‹ ${Number(year) - 1}</a>
          <a class="btn ghost sm" href="#/admin/bilan?annee=${Number(year) + 1}">${Number(year) + 1} ›</a>
          <button class="btn outline sm print-btn" onclick="window.print()">Imprimer</button>
        </div></div>
      ${statsRow([
        ['Recettes', money(r.total.recettes), '', 'pos'],
        ['Dépenses', money(r.total.depenses), '', 'neg'],
        ['Solde', money(r.total.solde), '', r.total.solde >= 0 ? 'pos' : 'neg'],
        ['Réservations', r.total.reservations, 'créneaux confirmés'],
      ])}
      <div class="card mt"><h2>Recettes et dépenses par mois</h2>${monthBars(r.months)}</div>
      <div class="card mt">${yearTable(r, true)}</div>`;
  }

  // =================================================================
  // Journal d'audit
  // =================================================================
  async function viewAudit() {
    spinner();
    const rows = await api('GET', '/api/audit?limit=300');
    const nice = {
      'reservation.creation': 'Réservation créée', 'reservation.paiement': 'Paiement encaissé',
      'reservation.confirmee': 'Réservation confirmée', 'reservation.annulee': 'Réservation annulée',
      'comptabilite.recette': 'Recette saisie', 'comptabilite.depense': 'Dépense saisie',
      'comptabilite.suppression': 'Opération supprimée', 'comptabilite.cloture': 'Mois clôturé',
      'comptabilite.reouverture': 'Mois rouvert', connexion: 'Connexion',
      'tranche.creation': 'Tranche créée', 'tranche.modification': 'Tranche modifiée',
      'utilisateur.creation': 'Utilisateur créé', 'utilisateur.modification': 'Utilisateur modifié',
      'parametres.modification': 'Paramètres modifiés', 'mot_de_passe.modification': 'Mot de passe modifié',
    };
    const describe = (a) => {
      if (!a.details) return '';
      try {
        const d = JSON.parse(a.details);
        const parts = [];
        if (d.reference) parts.push(d.reference);
        if (d.label) parts.push(d.label);
        if (d.amount) parts.push(money(d.amount));
        if (d.month) parts.push(d.month);
        if (d.username) parts.push(d.username);
        return parts.join(' · ');
      } catch { return ''; }
    };
    app.innerHTML = `
      <div class="page-head"><h1>Journal des opérations</h1></div>
      <p class="muted">Chaque action effectuée dans l'espace de gestion est tracée et ne peut pas être effacée.</p>
      <div class="card"><div class="table-wrap"><table>
        <thead><tr><th>Date (UTC)</th><th>Utilisateur</th><th>Action</th><th>Détails</th></tr></thead>
        <tbody>${rows.map((a) => `<tr><td class="nowrap">${esc(a.created_at)}</td><td>${esc(a.full_name || 'Public (en ligne)')}</td>
          <td>${esc(nice[a.action] || a.action)}</td><td class="small">${esc(describe(a))}</td></tr>`).join('')}</tbody>
      </table></div></div>`;
  }

  // =================================================================
  // Paramètres
  // =================================================================
  async function viewSettings() {
    const tab = query().get('onglet') || 'tranches';
    const tabs = [['tranches', 'Tranches horaires & tarifs'], ['compte', 'Mon compte']];
    if (isAdmin()) tabs.splice(1, 0, ['utilisateurs', 'Utilisateurs'], ['general', 'Général']);
    app.innerHTML = `
      <div class="page-head"><h1>Paramètres</h1></div>
      <div class="tabs">${tabs.map(([k, v]) => `<button data-tab="${k}" class="${tab === k ? 'active' : ''}">${v}</button>`).join('')}</div>
      <div id="tab-body"><div class="spinner"></div></div>`;
    $$('[data-tab]').forEach((b) => { b.onclick = () => go(`/admin/parametres?onglet=${b.dataset.tab}`); });
    const body = $('#tab-body');

    if (tab === 'tranches') {
      const slots = await api('GET', '/api/slots');
      body.innerHTML = `<div class="card">
        <div class="card-head"><h2>Tranches horaires</h2>${isAdmin() ? '<button class="btn sm" id="add-slot">+ Ajouter une tranche</button>' : ''}</div>
        <div class="table-wrap"><table>
          <thead><tr><th>Libellé</th><th>Horaire</th><th class="num">Semaine</th><th class="num">Week-end</th><th>État</th>${isAdmin() ? '<th></th>' : ''}</tr></thead>
          <tbody>${slots.map((s) => `<tr><td>${esc(s.label)}</td><td>${esc(s.start_time)} – ${esc(s.end_time)}</td>
            <td class="num">${money(s.price_weekday)}</td><td class="num">${money(s.price_weekend)}</td>
            <td>${s.active ? '<span class="badge green">Active</span>' : '<span class="badge grey">Inactive</span>'}</td>
            ${isAdmin() ? `<td><button class="btn ghost sm" data-edit="${s.id}">Modifier</button></td>` : ''}</tr>`).join('')}</tbody>
        </table></div>
        <p class="muted small">Le tarif week-end s'applique le samedi et le dimanche. Une modification de tarif ne change pas les réservations déjà enregistrées.</p>
      </div>`;
      const slotForm = (s = {}) => {
        const box = openModal(`<h2>${s.id ? 'Modifier' : 'Nouvelle'} tranche horaire</h2>
          <form id="sf">
            <div class="field"><label>Libellé</label><input name="label" required value="${esc(s.label || '')}"></div>
            <div class="row"><div class="field"><label>Début</label><input type="time" name="start_time" required value="${esc(s.start_time || '')}"></div>
              <div class="field"><label>Fin</label><input type="time" name="end_time" required value="${esc(s.end_time || '')}"></div></div>
            <div class="row"><div class="field"><label>Tarif semaine (FCFA)</label><input type="number" min="0" name="price_weekday" required value="${s.price_weekday ?? ''}"></div>
              <div class="field"><label>Tarif week-end (FCFA)</label><input type="number" min="0" name="price_weekend" required value="${s.price_weekend ?? ''}"></div></div>
            <label class="check"><input type="checkbox" name="active" ${s.active === 0 ? '' : 'checked'}> Tranche active (réservable)</label>
            <button class="btn block mt">Enregistrer</button>
          </form>`);
        $('#sf', box).onsubmit = (e) => {
          e.preventDefault();
          const d = formData(e.target);
          const payload = { ...d, price_weekday: Number(d.price_weekday), price_weekend: Number(d.price_weekend), active: !!d.active };
          busy(e.submitter, async () => {
            await api(s.id ? 'PUT' : 'POST', s.id ? `/api/slots/${s.id}` : '/api/slots', payload);
            state.info = await api('GET', '/api/public/info');
            toast('Tranche enregistrée.'); closeModal(); viewSettings();
          });
        };
      };
      const add = $('#add-slot');
      if (add) add.onclick = () => slotForm();
      $$('[data-edit]').forEach((b) => { b.onclick = () => slotForm(slots.find((s) => s.id === Number(b.dataset.edit))); });
    } else if (tab === 'utilisateurs' && isAdmin()) {
      const users = await api('GET', '/api/users');
      const roleOpts = (sel) => Object.entries(LABELS.role).map(([k, v]) => `<option value="${k}" ${sel === k ? 'selected' : ''}>${v}</option>`).join('');
      body.innerHTML = `<div class="card">
        <div class="card-head"><h2>Utilisateurs</h2><button class="btn sm" id="add-user">+ Ajouter</button></div>
        <div class="alert info small"><strong>Administrateur</strong> : tous les droits (tarifs, utilisateurs, clôtures).
          <strong>Gestionnaire</strong> : réservations, encaissements et saisie des dépenses.
          <strong>Lecteur</strong> : consultation seule des réservations, de la comptabilité et du journal (ex. : maire, conseillers, contrôleur).</div>
        <div class="table-wrap"><table>
          <thead><tr><th>Nom</th><th>Identifiant</th><th>Rôle</th><th>État</th><th></th></tr></thead>
          <tbody>${users.map((u) => `<tr><td>${esc(u.full_name)}</td><td>${esc(u.username)}</td><td>${esc(LABELS.role[u.role])}</td>
            <td>${u.active ? '<span class="badge green">Actif</span>' : '<span class="badge grey">Désactivé</span>'}</td>
            <td><button class="btn ghost sm" data-edit="${u.id}">Modifier</button></td></tr>`).join('')}</tbody>
        </table></div></div>`;
      $('#add-user').onclick = () => {
        const box = openModal(`<h2>Nouvel utilisateur</h2><form id="uf">
          <div class="field"><label>Nom complet</label><input name="full_name" required></div>
          <div class="field"><label>Identifiant</label><input name="username" required pattern="[a-zA-Z0-9._\\-]{3,40}"></div>
          <div class="field"><label>Mot de passe (8 caractères min.)</label><input name="password" type="password" minlength="8" required autocomplete="new-password"></div>
          <div class="field"><label>Rôle</label><select name="role">${roleOpts('gestionnaire')}</select></div>
          <button class="btn block">Créer</button></form>`);
        $('#uf', box).onsubmit = (e) => {
          e.preventDefault();
          busy(e.submitter, async () => { await api('POST', '/api/users', formData(e.target)); toast('Utilisateur créé.'); closeModal(); viewSettings(); });
        };
      };
      $$('[data-edit]').forEach((b) => {
        b.onclick = () => {
          const u = users.find((x) => x.id === Number(b.dataset.edit));
          const box = openModal(`<h2>${esc(u.full_name)}</h2><form id="ue">
            <div class="field"><label>Nom complet</label><input name="full_name" required value="${esc(u.full_name)}"></div>
            <div class="field"><label>Rôle</label><select name="role">${roleOpts(u.role)}</select></div>
            <div class="field"><label>Nouveau mot de passe (laisser vide pour ne pas changer)</label><input name="password" type="password" minlength="8" autocomplete="new-password"></div>
            <label class="check"><input type="checkbox" name="active" ${u.active ? 'checked' : ''}> Compte actif</label>
            <button class="btn block mt">Enregistrer</button></form>`);
          $('#ue', box).onsubmit = (e) => {
            e.preventDefault();
            const d = formData(e.target);
            d.active = !!d.active;
            if (!d.password) delete d.password;
            busy(e.submitter, async () => { await api('PATCH', `/api/users/${u.id}`, d); toast('Utilisateur mis à jour.'); closeModal(); viewSettings(); });
          };
        };
      });
    } else if (tab === 'general' && isAdmin()) {
      const s = await api('GET', '/api/settings');
      body.innerHTML = `<form class="card" id="gf" style="max-width:640px">
        <div class="field"><label>Nom du stade</label><input name="stadium_name" required value="${esc(s.stadium_name)}"></div>
        <div class="field"><label>Téléphone de contact (affiché au public)</label><input name="contact_phone" value="${esc(s.contact_phone)}"></div>
        <label class="check"><input type="checkbox" name="public_transparency" ${s.public_transparency === '1' ? 'checked' : ''}>
          Publier les comptes du stade sur la page « Transparence » (totaux mensuels, sans données personnelles)</label>
        <button class="btn mt">Enregistrer</button></form>`;
      $('#gf').onsubmit = (e) => {
        e.preventDefault();
        const d = formData(e.target);
        d.public_transparency = !!d.public_transparency;
        busy(e.submitter, async () => {
          await api('PUT', '/api/settings', d);
          state.info = await api('GET', '/api/public/info');
          applyInfo(); renderNav(); toast('Paramètres enregistrés.');
        });
      };
    } else {
      body.innerHTML = `<form class="card" id="pf" style="max-width:480px">
        <h2>Changer mon mot de passe</h2>
        <div class="field"><label>Mot de passe actuel</label><input type="password" name="current" required autocomplete="current-password"></div>
        <div class="field"><label>Nouveau mot de passe (8 caractères min.)</label><input type="password" name="next" minlength="8" required autocomplete="new-password"></div>
        <button class="btn">Modifier</button></form>`;
      $('#pf').onsubmit = (e) => {
        e.preventDefault();
        busy(e.submitter, async () => { await api('POST', '/api/auth/password', formData(e.target)); e.target.reset(); toast('Mot de passe modifié.'); });
      };
    }
  }

  // =================================================================
  // Démarrage
  // =================================================================
  function applyInfo() {
    $('#stadium-name').textContent = state.info.stadium_name;
    document.title = `${state.info.stadium_name} – Réservations`;
  }

  (async function init() {
    $('#year').textContent = new Date().getFullYear();
    try { state.info = await api('GET', '/api/public/info'); applyInfo(); } catch (e) {
      app.innerHTML = `<div class="alert warn">Le serveur est injoignable : ${esc(e.message)}</div>`; return;
    }
    try { state.user = await api('GET', '/api/auth/me'); } catch { state.user = null; }
    router();
  }());
})();
