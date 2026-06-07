// Per-user Rye connection: stores each user's Rye API key (encrypted) + chosen
// environment, so users connect Rye from the UI instead of editing .env.
// Falls back to the global RYE_API_KEY from .env if a user hasn't set one.

import { readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { config } from '../config.js';
import { seal, open } from '../secretbox.js';

const FILE = join(config.root, 'data', 'rye.enc.json');

function read() { try { return JSON.parse(readFileSync(FILE, 'utf8')); } catch { return {}; } }
function write(db) {
  try { mkdirSync(join(config.root, 'data'), { recursive: true }); } catch {}
  const tmp = FILE + '.tmp';
  writeFileSync(tmp, JSON.stringify(db, null, 2));
  renameSync(tmp, FILE);
}

export const ryeAccount = {
  connect(userId, { apiKey, env }) {
    const db = read();
    db[userId] = {
      key: seal(apiKey),
      env: env === 'production' ? 'production' : 'staging',
      connectedAt: Date.now(),
    };
    write(db);
    return this.status(userId);
  },

  disconnect(userId) { const db = read(); delete db[userId]; write(db); },

  // Public status — never returns the key itself.
  status(userId) {
    const u = read()[userId];
    if (u?.key) return { connected: true, env: u.env, connectedAt: u.connectedAt, source: 'user' };
    if (config.rye.apiKey) return { connected: true, env: config.rye.env, source: 'env' };
    return { connected: false };
  },

  // Internal: resolve the effective { apiKey, env } for API calls (user, else env).
  resolve(userId) {
    const u = read()[userId];
    if (u?.key) return { apiKey: open(u.key), env: u.env };
    if (config.rye.apiKey) return { apiKey: config.rye.apiKey, env: config.rye.env };
    return { apiKey: null, env: 'staging' };
  },
};
