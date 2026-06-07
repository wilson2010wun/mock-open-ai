// Small AES-256-GCM helper for encrypting sensitive values at rest.
// Key derived from SESSION_SECRET. Same caveat as the credential vault: the key
// lives on this machine, so it guards against file exposure, not full compromise.

import { scryptSync, randomBytes, createCipheriv, createDecipheriv } from 'node:crypto';
import { config } from './config.js';

const KEY = scryptSync(config.sessionSecret, 'openclaw-secretbox', 32);

export function seal(plain) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', KEY, iv);
  const ct = Buffer.concat([c.update(String(plain), 'utf8'), c.final()]);
  return { iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), ct: ct.toString('base64') };
}

export function open(blob) {
  if (!blob) return null;
  try {
    const d = createDecipheriv('aes-256-gcm', KEY, Buffer.from(blob.iv, 'base64'));
    d.setAuthTag(Buffer.from(blob.tag, 'base64'));
    return Buffer.concat([d.update(Buffer.from(blob.ct, 'base64')), d.final()]).toString('utf8');
  } catch { return null; }
}
