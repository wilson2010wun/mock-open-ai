// Per-user Anthropic (Claude) API key. Each user connects their OWN key, so
// they pay for their own AI usage — the host never foots everyone's bill.
// Model is fixed to Claude Opus 4.8. Falls back to a server-set ANTHROPIC_API_KEY
// only if a user hasn't connected their own (useful for the owner / local dev).

import { readFileSync, writeFileSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { config } from '../config.js';
import { seal, open } from '../secretbox.js';

const FILE = join(config.root, 'data', 'ai.enc.json');

function read() { try { return JSON.parse(readFileSync(FILE, 'utf8')); } catch { return {}; } }
function write(db) {
  try { mkdirSync(join(config.root, 'data'), { recursive: true }); } catch {}
  const tmp = FILE + '.tmp'; writeFileSync(tmp, JSON.stringify(db, null, 2)); renameSync(tmp, FILE);
}

export const aiAccount = {
  connect(userId, { apiKey }) {
    const db = read();
    db[userId] = { key: seal(apiKey), at: Date.now() };
    write(db);
    return this.status(userId);
  },
  disconnect(userId) { const db = read(); delete db[userId]; write(db); try { if (!Object.keys(read()).length) rmSync(FILE); } catch {} },

  // Public status — never returns the key.
  status(userId) {
    const u = read()[userId];
    const connected = !!u?.key || !!config.anthropic.apiKey;
    return { connected, model: config.anthropic.model, source: u?.key ? 'user' : (config.anthropic.apiKey ? 'env' : null) };
  },

  // Internal: effective key for this user (their own, else server fallback).
  resolve(userId) {
    const u = read()[userId];
    if (u?.key) return open(u.key);
    return config.anthropic.apiKey || null;
  },
};
