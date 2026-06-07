// Tiny JSON-file persistence for users + OAuth tokens.
// Friends-scale and dependency-free. The whole DB is one object behind this
// module — swap the read/write for Postgres/SQLite later without touching callers.
//
// SECURITY NOTE: this stores OAuth refresh tokens in plaintext on disk. Fine for
// a local/personal deployment; if you host this for others, encrypt at rest and
// move to a real database.

import { readFileSync, writeFileSync, mkdirSync, renameSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { config } from './config.js';

const DATA_DIR = join(config.root, 'data');
const DB_PATH = join(DATA_DIR, 'db.json');

function ensureDir() { try { mkdirSync(DATA_DIR, { recursive: true }); } catch {} }

function readDb() {
  try { return JSON.parse(readFileSync(DB_PATH, 'utf8')); }
  catch { return { users: {} }; }
}

function writeDb(db) {
  ensureDir();
  const tmp = DB_PATH + '.tmp';
  writeFileSync(tmp, JSON.stringify(db, null, 2));
  renameSync(tmp, DB_PATH); // atomic-ish replace
}

export const store = {
  createUser() {
    const db = readDb();
    const id = randomUUID();
    db.users[id] = { id, createdAt: Date.now(), providers: {} };
    writeDb(db);
    return db.users[id];
  },

  getUser(id) {
    if (!id) return null;
    return readDb().users[id] || null;
  },

  // upsert: ensures a user row exists for this id
  ensureUser(id) {
    const db = readDb();
    if (!id || !db.users[id]) {
      const u = this.createUser();
      return u;
    }
    return db.users[id];
  },

  // Save a provider connection (e.g. 'google') for a user.
  setProvider(userId, provider, data) {
    const db = readDb();
    const u = db.users[userId];
    if (!u) return null;
    u.providers[provider] = { ...(u.providers[provider] || {}), ...data };
    writeDb(db);
    return u.providers[provider];
  },

  getProvider(userId, provider) {
    const u = this.getUser(userId);
    return u?.providers?.[provider] || null;
  },

  removeProvider(userId, provider) {
    const db = readDb();
    const u = db.users[userId];
    if (u?.providers?.[provider]) { delete u.providers[provider]; writeDb(db); }
  },

  // Per-user agent settings (autonomy + spending cap).
  getSettings(userId) {
    const u = this.getUser(userId);
    return { autonomous: false, autoBuyCap: 50, ...(u?.settings || {}) };
  },
  setSettings(userId, patch) {
    const db = readDb();
    const u = db.users[userId];
    if (!u) return null;
    u.settings = { autonomous: false, autoBuyCap: 50, ...(u.settings || {}), ...patch };
    writeDb(db);
    return u.settings;
  },
};

export { existsSync, DB_PATH };
