// Central config, loaded from environment. Nothing secret is hardcoded.
// Copy .env.example to .env and fill these in. The app boots without them
// (real features degrade gracefully) so you can run the UI immediately.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

// Minimal .env loader (no dependency). Lines like KEY=value; ignores # comments.
function loadDotEnv() {
  try {
    const raw = readFileSync(join(ROOT, '.env'), 'utf8');
    for (const line of raw.split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
      if (!m) continue;
      let val = m[2].trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (process.env[m[1]] === undefined) process.env[m[1]] = val;
    }
  } catch { /* no .env file — rely on real env vars */ }
}
loadDotEnv();

const PORT = Number(process.env.PORT) || 5173;
const PUBLIC_URL = process.env.PUBLIC_URL || `http://localhost:${PORT}`;

export const config = {
  root: ROOT,
  port: PORT,
  publicUrl: PUBLIC_URL,
  sessionSecret: process.env.SESSION_SECRET || 'dev-insecure-secret-change-me',

  anthropic: {
    apiKey: process.env.ANTHROPIC_API_KEY || '',
    model: 'claude-opus-4-8', // locked — the agent always uses Claude Opus 4.8
    get configured() { return !!this.apiKey; },
  },

  browser: {
    // The browser agent (Playwright). headless override is only for tests —
    // real use is headful so you can log in / solve CAPTCHAs / watch.
    enabled: true,
    headless: process.env.BROWSER_HEADLESS === '1',
  },

  // Rye developer API (YOUR account + balance) — the checkout engine.
  rye: {
    apiKey: process.env.RYE_API_KEY || '',
    env: (process.env.RYE_ENV || 'staging').toLowerCase(),
    shopperIp: process.env.RYE_SHOPPER_IP || '127.0.0.1',
    endpointFor(env) {
      return env === 'production'
        ? 'https://graphql.api.rye.com/v1/query'
        : 'https://staging.graphql.api.rye.com/v1/query';
    },
    get configured() { return !!this.apiKey; },
  },

  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || '',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    redirectUri: `${PUBLIC_URL}/api/auth/google/callback`,
    // Read-only Gmail + Calendar + basic profile.
    scopes: [
      'https://www.googleapis.com/auth/gmail.readonly',
      'https://www.googleapis.com/auth/calendar.readonly',
      'https://www.googleapis.com/auth/userinfo.email',
      'https://www.googleapis.com/auth/userinfo.profile',
      'openid',
    ],
    get configured() { return !!this.clientId && !!this.clientSecret; },
  },
};

export function featureStatus() {
  return {
    anthropic: config.anthropic.configured,
    google: config.google.configured,
    browser: config.browser.enabled,
    rye: config.rye.configured,
    ryeEnv: config.rye.env,
  };
}
