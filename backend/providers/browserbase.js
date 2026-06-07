// Browserbase — cloud browser provider. Runs real Chrome in the cloud so the
// browser agent works on a PUBLISHED website (not just localhost). Each user
// gets their own persistent "Context" (their logins to Google/Uber Eats/etc.
// are saved across sessions), and a Live View URL lets the user sign in once.
//
// One owner-level Browserbase account powers everyone (set via .env or the UI);
// per-user Contexts keep each person's logins isolated. Users never sign up.

import { readFileSync, writeFileSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { config } from '../config.js';
import { seal, open } from '../secretbox.js';

const FILE = join(config.root, 'data', 'browserbase.enc.json');
const API = 'https://api.browserbase.com';

function readCfg() { try { return JSON.parse(readFileSync(FILE, 'utf8')); } catch { return null; } }
function writeCfg(o) {
  try { mkdirSync(join(config.root, 'data'), { recursive: true }); } catch {}
  const tmp = FILE + '.tmp'; writeFileSync(tmp, JSON.stringify(o, null, 2)); renameSync(tmp, FILE);
}

export const browserbase = {
  // Effective creds: .env first, else UI-connected (encrypted) file.
  creds() {
    if (process.env.BROWSERBASE_API_KEY && process.env.BROWSERBASE_PROJECT_ID) {
      return { apiKey: process.env.BROWSERBASE_API_KEY, projectId: process.env.BROWSERBASE_PROJECT_ID };
    }
    const c = readCfg();
    if (c?.key && c?.projectId) return { apiKey: open(c.key), projectId: c.projectId };
    return null;
  },
  get configured() { return !!this.creds(); },

  connect({ apiKey, projectId }) { writeCfg({ key: seal(apiKey), projectId, at: Date.now() }); },
  disconnect() { try { rmSync(FILE); } catch {} },
  status() { const c = this.creds(); return c ? { connected: true, projectId: c.projectId } : { connected: false }; },

  async api(path, method = 'GET', body) {
    const c = this.creds();
    if (!c) throw new Error('Browserbase not configured');
    const res = await fetch(`${API}${path}`, {
      method,
      headers: { 'X-BB-API-Key': c.apiKey, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) throw new Error(`Browserbase ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return res.json();
  },

  createContext() { return this.api('/v1/contexts', 'POST', { projectId: this.creds().projectId }); }, // -> { id }

  createSession(contextId) {
    return this.api('/v1/sessions', 'POST', {
      projectId: this.creds().projectId,
      browserSettings: { context: { id: contextId, persist: true }, viewport: { width: 1280, height: 860 } },
      keepAlive: true,
      timeout: 3600,
    }); // -> { id, connectUrl, ... }
  },

  debug(sessionId) { return this.api(`/v1/sessions/${sessionId}/debug`); }, // -> { debuggerFullscreenUrl, ... }

  // Ask Browserbase to release a session (stops billing for it).
  endSession(sessionId) {
    return this.api(`/v1/sessions/${sessionId}`, 'POST', { projectId: this.creds().projectId, status: 'REQUEST_RELEASE' }).catch(() => {});
  },
};
