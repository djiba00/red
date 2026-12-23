'use strict';
// Version navigateur de server/security.js (démo uniquement : hachage non cryptographique).
const hex = (a) => [...a].map((b) => b.toString(16).padStart(2, '0')).join('');
const rand = (n) => crypto.getRandomValues(new Uint8Array(n));
function h(str) {
  let a = 0x811c9dc5; let b = 0x01000193;
  for (let r = 0; r < 64; r++) for (let i = 0; i < str.length; i++) {
    a = Math.imul(a ^ str.charCodeAt(i), 16777619) >>> 0; b = Math.imul(b ^ (a >>> 7), 2246822519) >>> 0;
  }
  return a.toString(16) + b.toString(16);
}
const hashPassword = (p) => { const s = hex(rand(8)); return `${s}:${h(s + p)}`; };
const verifyPassword = (p, stored) => { const [s, v] = String(stored).split(':'); return !!s && h(s + p) === v; };
const randomToken = () => hex(rand(32));
function bookingReference() {
  const al = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return `FN-${[...rand(6)].map((b) => al[b % al.length]).join('')}`;
}
module.exports = { hashPassword, verifyPassword, randomToken, bookingReference };
