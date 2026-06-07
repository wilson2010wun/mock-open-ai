// Encrypted credential vault for site logins the agent uses to auto-sign-in.
//
// Passwords are encrypted at rest with AES-256-GCM. The key is derived from
// SESSION_SECRET via scrypt — so the plaintext is never written to disk.
//
// HONEST LIMITS: the decryption key lives on the same machine, so this protects
// against casual disk/file exposure and accidental commits, NOT against an
// attacker who already has code execution on the server. Treat saved logins as
// sensitive. Prefer "log in once" (persistent browser session) where you can.

import { readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { scryptSync, randomBytes, createCipheriv, createDecipheriv } from 'node:crypto';
import { config } from '../config.js';

const FILE = join(config.root, 'data', 'credentials.enc.json');
const KEY = scryptSync(config.sessionSecret, 'openclaw-credential-vault', 32);

function enc(plain) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', KEY, iv);
  const ct = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return { iv: iv.toString('base64'), tag: tag.toString('base64'), ct: ct.toString('base64') };
}
function dec(blob) {
  try {
    const decipher = createDecipheriv('aes-256-gcm', KEY, Buffer.from(blob.iv, 'base64'));
    decipher.setAuthTag(Buffer.from(blob.tag, 'base64'));
    return Buffer.concat([decipher.update(Buffer.from(blob.ct, 'base64')), decipher.final()]).toString('utf8');
  } catch { return null; }
}

function read() { try { return JSON.parse(readFileSync(FILE, 'utf8')); } catch { return {}; } }
function write(db) {
  try { mkdirSync(join(config.root, 'data'), { recursive: true }); } catch {}
  const tmp = FILE + '.tmp';
  writeFileSync(tmp, JSON.stringify(db, null, 2));
  renameSync(tmp, FILE);
}

const siteKey = s => String(s || '').toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/^www\./, '');

export const credentials = {
  // Save (or update) a login. password is encrypted; loginUrl helps the agent.
  save(userId, { site, username, password, loginUrl }) {
    const db = read();
    db[userId] = db[userId] || {};
    db[userId][siteKey(site)] = {
      site: siteKey(site),
      username,
      loginUrl: loginUrl || '',
      password: enc(password),
      savedAt: Date.now(),
    };
    write(db);
  },

  // List (metadata only — never returns plaintext passwords).
  list(userId) {
    const u = read()[userId] || {};
    return Object.values(u).map(c => ({ site: c.site, username: c.username, loginUrl: c.loginUrl, savedAt: c.savedAt }));
  },

  // Internal: get the decrypted credential for the agent's login tool.
  get(userId, site) {
    const c = (read()[userId] || {})[siteKey(site)];
    if (!c) return null;
    return { site: c.site, username: c.username, loginUrl: c.loginUrl, password: dec(c.password) };
  },

  remove(userId, site) {
    const db = read();
    if (db[userId]) { delete db[userId][siteKey(site)]; write(db); }
  },

  has(userId, site) { return !!(read()[userId] || {})[siteKey(site)]; },
};
