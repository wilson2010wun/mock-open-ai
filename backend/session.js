// Cookie-based sessions. The cookie holds an HMAC-signed user id so it can't be
// forged. No external session store needed for friends-scale.

import { createHmac, timingSafeEqual } from 'node:crypto';
import { config } from './config.js';
import { store } from './store.js';

const COOKIE = 'oc_sid';

function sign(value) {
  const mac = createHmac('sha256', config.sessionSecret).update(value).digest('base64url');
  return `${value}.${mac}`;
}

function unsign(signed) {
  if (!signed || !signed.includes('.')) return null;
  const idx = signed.lastIndexOf('.');
  const value = signed.slice(0, idx);
  const mac = signed.slice(idx + 1);
  const expected = createHmac('sha256', config.sessionSecret).update(value).digest('base64url');
  try {
    if (mac.length === expected.length && timingSafeEqual(Buffer.from(mac), Buffer.from(expected))) {
      return value;
    }
  } catch {}
  return null;
}

function parseCookies(header = '') {
  const out = {};
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > -1) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

// Express middleware: attaches req.userId (creating a user on first visit) and
// res.locals helpers. Sets the cookie if new.
export function sessionMiddleware(req, res, next) {
  const cookies = parseCookies(req.headers.cookie);
  let userId = unsign(cookies[COOKIE]);
  let user = userId ? store.getUser(userId) : null;

  if (!user) {
    user = store.createUser();
    userId = user.id;
    const secure = config.publicUrl.startsWith('https');
    res.setHeader('Set-Cookie',
      `${COOKIE}=${encodeURIComponent(sign(userId))}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 180}${secure ? '; Secure' : ''}`);
  }

  req.userId = userId;
  req.user = user;
  next();
}
