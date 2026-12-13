'use strict';

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Le Sénégal est en UTC+0 toute l'année : la date UTC est la date locale. */
function today() {
  return new Date().toISOString().slice(0, 10);
}

function isValidDate(s) {
  if (typeof s !== 'string' || !DATE_RE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return d.toISOString().slice(0, 10) === s;
}

function isWeekend(dateStr) {
  const day = new Date(`${dateStr}T00:00:00Z`).getUTCDay();
  return day === 0 || day === 6;
}

function addDays(dateStr, n) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function daysInMonth(month) {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

function monthRange(month) {
  return { from: `${month}-01`, to: `${month}-${String(daysInMonth(month)).padStart(2, '0')}` };
}

function requireDate(v, name = 'date') {
  if (!isValidDate(v)) throw new HttpError(400, `Le champ « ${name} » doit être une date valide (AAAA-MM-JJ).`);
  return v;
}

function requireMonth(v) {
  if (typeof v !== 'string' || !MONTH_RE.test(v)) throw new HttpError(400, 'Mois invalide (format AAAA-MM).');
  return v;
}

function requireText(v, name, { max = 200, optional = false } = {}) {
  if (v === undefined || v === null || String(v).trim() === '') {
    if (optional) return null;
    throw new HttpError(400, `Le champ « ${name} » est obligatoire.`);
  }
  const s = String(v).trim();
  if (s.length > max) throw new HttpError(400, `Le champ « ${name} » est trop long (max ${max} caractères).`);
  return s;
}

function requireAmount(v, name = 'montant', { allowZero = false } = {}) {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0 || (!allowZero && n === 0) || n > 1e10) {
    throw new HttpError(400, `Le champ « ${name} » doit être un montant entier en FCFA.`);
  }
  return n;
}

function requireEnum(v, name, values) {
  if (!values.includes(v)) throw new HttpError(400, `Valeur invalide pour « ${name} ».`);
  return v;
}

function requirePhone(v) {
  const s = requireText(v, 'téléphone', { max: 30 });
  const digits = s.replace(/[^\d]/g, '');
  if (digits.length < 7 || digits.length > 15) throw new HttpError(400, 'Numéro de téléphone invalide.');
  return s;
}

function normalizePhone(s) {
  const d = String(s || '').replace(/[^\d]/g, '');
  return d.startsWith('221') && d.length > 9 ? d.slice(3) : d;
}

function csvEscape(v) {
  const s = v === null || v === undefined ? '' : String(v);
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

module.exports = {
  HttpError, TIME_RE, today, isValidDate, isWeekend, addDays, daysInMonth, monthRange,
  requireDate, requireMonth, requireText, requireAmount, requireEnum, requirePhone,
  normalizePhone, csvEscape,
};
