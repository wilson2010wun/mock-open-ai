// OpenClaw backend — Express app serving the frontend + real API:
//   • Google OAuth (Gmail + Calendar, read-only)
//   • Claude-powered agent that acts on the connected Google data
//
//   npm start  →  http://localhost:5173
//
// Boots even without API keys configured (real features degrade to a clear
// "not configured" message) so the UI always runs.

import express from 'express';
import { join } from 'node:path';
import { config, featureStatus } from './config.js';
import { sessionMiddleware } from './session.js';
import { store } from './store.js';
import { buildAuthUrl, verifyState, handleCallback, disconnect as googleDisconnect } from './providers/google.js';
import { browser } from './providers/browser.js';
import { browserbase } from './providers/browserbase.js';
import { credentials } from './providers/credentials.js';
import { checkout } from './providers/checkout.js';
import { ryeAccount } from './providers/ryeAccount.js';
import { aiAccount } from './providers/aiAccount.js';
import { runAgent } from './agent.js';

const app = express();
app.use(express.json({ limit: '1mb' }));
app.use(sessionMiddleware);

// ---------- Status ----------
app.get('/api/status', async (req, res) => {
  const g = store.getProvider(req.userId, 'google');
  res.json({
    features: { ...featureStatus(), browserbase: browserbase.configured },
    connections: {
      google: g?.connected ? { connected: true, email: g.email, name: g.name, connectedAt: g.connectedAt } : { connected: false },
      ai: aiAccount.status(req.userId),
      rye: ryeAccount.status(req.userId),
      browser: await browser.status(req.userId),
      browserbase: browserbase.status(),
    },
    settings: store.getSettings(req.userId),
    logins: credentials.list(req.userId),
    checkout: checkout.profile(req.userId),
  });
});

// ---------- Checkout profile (Rye shipping + card token) ----------
app.get('/api/checkout', (req, res) => res.json(checkout.profile(req.userId)));
app.post('/api/checkout', (req, res) => {
  const { buyer, cardToken } = req.body || {};
  res.json(checkout.save(req.userId, { buyer: buyer || {}, cardToken }));
});
app.delete('/api/checkout', (req, res) => { checkout.clear(req.userId); res.json({ ok: true, ...checkout.profile(req.userId) }); });

// ---------- Agent autonomy settings ----------
app.post('/api/agent/settings', (req, res) => {
  const { autonomous, autoBuyCap } = req.body || {};
  const patch = {};
  if (typeof autonomous === 'boolean') patch.autonomous = autonomous;
  if (autoBuyCap != null && !isNaN(Number(autoBuyCap))) patch.autoBuyCap = Math.max(0, Number(autoBuyCap));
  res.json(store.setSettings(req.userId, patch));
});

// ---------- Saved logins (encrypted vault) ----------
app.get('/api/credentials', (req, res) => res.json(credentials.list(req.userId)));
app.post('/api/credentials', (req, res) => {
  const { site, username, password, loginUrl } = req.body || {};
  if (!site || !username || !password) return res.status(400).json({ error: 'site, username, password required' });
  credentials.save(req.userId, { site, username, password, loginUrl });
  res.json({ ok: true, logins: credentials.list(req.userId) });
});
app.delete('/api/credentials/:site', (req, res) => {
  credentials.remove(req.userId, req.params.site);
  res.json({ ok: true, logins: credentials.list(req.userId) });
});

// ---------- Browser control ----------
app.post('/api/browser/open', async (req, res) => {
  try {
    await browser.navigate(req.userId, req.body?.url || 'https://www.google.com');
    res.json(await browser.status(req.userId));
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.post('/api/browser/close', async (req, res) => { await browser.close(req.userId); res.json({ ok: true }); });
// Live-view URL so the UI can embed the cloud browser for the user to sign in.
app.get('/api/browser/liveview', async (req, res) => {
  try { res.json({ liveViewUrl: await browser.liveView(req.userId) }); }
  catch (e) { res.status(500).json({ error: e.message }); }
});

// ---------- Browserbase connection (owner pastes key once; powers all users) ----------
app.post('/api/services/browserbase/connect', (req, res) => {
  const { apiKey, projectId } = req.body || {};
  if (!apiKey || !projectId) return res.status(400).json({ error: 'apiKey and projectId are required.' });
  browserbase.connect({ apiKey: apiKey.trim(), projectId: projectId.trim() });
  res.json(browserbase.status());
});
app.post('/api/services/browserbase/disconnect', (_req, res) => { browserbase.disconnect(); res.json({ ok: true }); });

// ---------- Google OAuth ----------
app.get('/api/auth/google/start', (req, res) => {
  if (!config.google.configured) {
    return res.status(503).send(notConfiguredPage('Google', [
      'Create an OAuth client at https://console.cloud.google.com (APIs &amp; Services → Credentials).',
      'Enable the Gmail API and Google Calendar API.',
      `Add redirect URI: <code>${config.google.redirectUri}</code>`,
      'Put GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in your .env, then restart.',
    ]));
  }
  res.redirect(buildAuthUrl(req.userId));
});

app.get('/api/auth/google/callback', async (req, res) => {
  const { code, state, error } = req.query;
  if (error) return res.redirect('/#/services?google=denied');
  if (!code || !verifyState(state, req.userId)) return res.redirect('/#/services?google=error');
  try {
    await handleCallback(req.userId, code);
    res.redirect('/#/services?google=connected');
  } catch (e) {
    console.error('[google callback]', e.message);
    res.redirect('/#/services?google=error');
  }
});

app.post('/api/services/google/disconnect', (req, res) => {
  googleDisconnect(req.userId);
  res.json({ ok: true });
});

// ---------- Rye connection (paste API key) ----------
app.post('/api/services/rye/connect', (req, res) => {
  const { apiKey, env } = req.body || {};
  if (!apiKey || typeof apiKey !== 'string' || apiKey.length < 8) return res.status(400).json({ error: 'A valid Rye API key is required.' });
  res.json(ryeAccount.connect(req.userId, { apiKey: apiKey.trim(), env }));
});
app.post('/api/services/rye/disconnect', (req, res) => { ryeAccount.disconnect(req.userId); res.json({ ok: true }); });

// ---------- AI (Claude) connection — each user's own key, Opus 4.8 ----------
app.post('/api/services/ai/connect', (req, res) => {
  const { apiKey } = req.body || {};
  if (!apiKey || typeof apiKey !== 'string' || apiKey.length < 12) return res.status(400).json({ error: 'A valid Anthropic API key is required.' });
  res.json(aiAccount.connect(req.userId, { apiKey: apiKey.trim() }));
});
app.post('/api/services/ai/disconnect', (req, res) => { aiAccount.disconnect(req.userId); res.json({ ok: true }); });

// ---------- Agent chat (Server-Sent Events) ----------
app.post('/api/agent/chat', async (req, res) => {
  const { message, history = [] } = req.body || {};
  if (!message || typeof message !== 'string') return res.status(400).json({ error: 'message required' });

  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });
  const send = obj => res.write(`data: ${JSON.stringify(obj)}\n\n`);

  try {
    await runAgent(req.userId, message, history, send);
  } catch (e) {
    console.error('[agent]', e);
    send({ type: 'error', message: 'The agent crashed unexpectedly.' });
  }
  send({ type: 'done' });
  res.end();
});

// ---------- Static frontend (scoped — never expose backend/, data/, .env) ----------
app.use('/src', express.static(join(config.root, 'src')));
app.use('/styles', express.static(join(config.root, 'styles')));
app.get('/', (_req, res) => res.sendFile(join(config.root, 'index.html')));
// SPA fallback for hash routes that hit the server directly
app.get(/^\/(?!api|src|styles).*/, (_req, res) => res.sendFile(join(config.root, 'index.html')));

function notConfiguredPage(name, steps) {
  return `<!doctype html><html><head><meta charset="utf-8"><title>${name} not configured</title>
  <style>body{font-family:system-ui;background:#0b0b16;color:#eee;max-width:640px;margin:60px auto;padding:0 24px;line-height:1.6}
  code{background:#1c1c2e;padding:2px 7px;border-radius:6px;font-size:13px}a{color:#7c5cff}ol{padding-left:20px}li{margin:8px 0}</style></head>
  <body><h1>🔌 ${name} isn't configured yet</h1><p>To enable real ${name} connections:</p><ol>${steps.map(s => `<li>${s}</li>`).join('')}</ol>
  <p><a href="/#/services">← Back to OpenClaw</a></p></body></html>`;
}

app.listen(config.port, () => {
  const f = featureStatus();
  console.log(`\n  ⚡ OpenClaw running at  ${config.publicUrl}`);
  console.log(`     AI (Claude Opus 4.8): ${f.anthropic ? 'server key set ✓' : 'users connect their own key in-app'}`);
  console.log(`     Google OAuth:        ${f.google ? 'configured ✓' : 'NOT configured — add GOOGLE_CLIENT_ID/SECRET'}\n`);
});
