// Per-user checkout profile for Rye: shipping/buyer info + the BasisTheory card
// token. The card token is encrypted at rest; raw card numbers never exist here
// (BasisTheory holds the card; we store only its vault token).

import { readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { config } from '../config.js';
import { seal, open } from '../secretbox.js';

const FILE = join(config.root, 'data', 'checkout.enc.json');
const BUYER_FIELDS = ['firstName', 'lastName', 'email', 'phone', 'address1', 'city', 'province', 'postalCode', 'country'];

function read() { try { return JSON.parse(readFileSync(FILE, 'utf8')); } catch { return {}; } }
function write(db) {
  try { mkdirSync(join(config.root, 'data'), { recursive: true }); } catch {}
  const tmp = FILE + '.tmp';
  writeFileSync(tmp, JSON.stringify(db, null, 2));
  renameSync(tmp, FILE);
}

export const checkout = {
  // Save buyer fields and/or a new card token (blank token keeps the existing one).
  save(userId, { buyer = {}, cardToken } = {}) {
    const db = read();
    const cur = db[userId] || { buyer: {}, card: null };
    const nextBuyer = { ...cur.buyer };
    for (const f of BUYER_FIELDS) if (buyer[f] != null) nextBuyer[f] = String(buyer[f]).trim();
    db[userId] = {
      buyer: nextBuyer,
      card: cardToken ? seal(cardToken) : cur.card,
      updatedAt: Date.now(),
    };
    write(db);
    return this.profile(userId);
  },

  // Public profile — buyer fields + whether a card is on file (never the token).
  profile(userId) {
    const p = read()[userId] || { buyer: {}, card: null };
    const buyer = {};
    for (const f of BUYER_FIELDS) buyer[f] = p.buyer?.[f] || '';
    return { buyer, hasCard: !!p.card, ready: this.ready(userId) };
  },

  // Internal: full checkout payload for Rye (decrypts the card token).
  forOrder(userId) {
    const p = read()[userId];
    if (!p) return null;
    const buyer = {};
    for (const f of BUYER_FIELDS) buyer[f] = p.buyer?.[f] || '';
    return { buyer, basisTheoryToken: open(p.card) };
  },

  // Ready to buy via your Rye account = shipping address present. (No card
  // needed — purchases are paid from your Rye account balance.)
  ready(userId) {
    const p = read()[userId];
    if (!p) return false;
    return ['firstName', 'lastName', 'address1', 'city', 'postalCode', 'country'].every(f => p.buyer?.[f]);
  },

  clear(userId) { const db = read(); delete db[userId]; write(db); },
};

export { BUYER_FIELDS };
