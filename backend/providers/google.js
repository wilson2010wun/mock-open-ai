// Real Google OAuth 2.0 (Authorization Code flow) + token refresh + an
// authenticated fetch helper used by the Gmail and Calendar modules.
//
// Uses the global fetch (Node 18+) — no googleapis dependency, so the flow is
// fully transparent and easy to extend to other Google scopes.

import { randomBytes, createHmac } from 'node:crypto';
import { config } from '../config.js';
import { store } from '../store.js';

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const USERINFO_URL = 'https://www.googleapis.com/oauth2/v3/userinfo';

// Build the consent-screen URL. `state` is signed so the callback can verify it.
export function buildAuthUrl(userId) {
  const nonce = randomBytes(12).toString('hex');
  const state = signState(`${userId}:${nonce}`);
  const params = new URLSearchParams({
    client_id: config.google.clientId,
    redirect_uri: config.google.redirectUri,
    response_type: 'code',
    scope: config.google.scopes.join(' '),
    access_type: 'offline',     // get a refresh_token
    include_granted_scopes: 'true',
    prompt: 'consent',          // force refresh_token issuance
    state,
  });
  return `${AUTH_URL}?${params.toString()}`;
}

function signState(value) {
  const mac = createHmac('sha256', config.sessionSecret).update(value).digest('base64url');
  return `${Buffer.from(value).toString('base64url')}.${mac}`;
}
export function verifyState(state, expectedUserId) {
  if (!state || !state.includes('.')) return false;
  const [b64, mac] = state.split('.');
  const value = Buffer.from(b64, 'base64url').toString();
  const expected = createHmac('sha256', config.sessionSecret).update(value).digest('base64url');
  if (mac !== expected) return false;
  return value.startsWith(`${expectedUserId}:`);
}

// Exchange the authorization code for tokens, fetch the profile, and persist.
export async function handleCallback(userId, code) {
  const body = new URLSearchParams({
    code,
    client_id: config.google.clientId,
    client_secret: config.google.clientSecret,
    redirect_uri: config.google.redirectUri,
    grant_type: 'authorization_code',
  });
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!res.ok) throw new Error(`Token exchange failed: ${res.status} ${await res.text()}`);
  const tok = await res.json();

  const profile = await (await fetch(USERINFO_URL, {
    headers: { Authorization: `Bearer ${tok.access_token}` },
  })).json();

  store.setProvider(userId, 'google', {
    connected: true,
    connectedAt: Date.now(),
    email: profile.email,
    name: profile.name,
    picture: profile.picture,
    scopes: tok.scope,
    access_token: tok.access_token,
    // Google only returns refresh_token on first consent — keep any prior one.
    refresh_token: tok.refresh_token || store.getProvider(userId, 'google')?.refresh_token || null,
    expiry: Date.now() + (tok.expires_in || 3600) * 1000,
  });
  return profile;
}

// Return a valid access token, refreshing if expired.
async function validAccessToken(userId) {
  const g = store.getProvider(userId, 'google');
  if (!g?.connected) throw new Error('google_not_connected');
  if (g.access_token && Date.now() < (g.expiry - 60000)) return g.access_token;

  if (!g.refresh_token) throw new Error('google_needs_reconnect');
  const body = new URLSearchParams({
    client_id: config.google.clientId,
    client_secret: config.google.clientSecret,
    refresh_token: g.refresh_token,
    grant_type: 'refresh_token',
  });
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!res.ok) throw new Error(`Token refresh failed: ${res.status}`);
  const tok = await res.json();
  store.setProvider(userId, 'google', {
    access_token: tok.access_token,
    expiry: Date.now() + (tok.expires_in || 3600) * 1000,
  });
  return tok.access_token;
}

// Authenticated GET against a Google API, returning parsed JSON.
export async function googleApi(userId, url) {
  const token = await validAccessToken(userId);
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 401) throw new Error('google_needs_reconnect');
  if (!res.ok) throw new Error(`Google API ${res.status}: ${await res.text()}`);
  return res.json();
}

export function disconnect(userId) {
  store.removeProvider(userId, 'google');
}
