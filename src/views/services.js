// Services view — the two REAL connections only: Google and Rye.
// (The earlier mock service cards are gone; buying runs through Rye, email/
// calendar through Google.)
import { ui, services as svcIcons } from '../ui/icons.js';
import { h, timeAgo, toast, openModal } from '../ui/components.js';
import {
  backend, onBackendChange, refreshStatus,
  aiConnected, connectAI, disconnectAI,
  googleConnected, startGoogleAuth, disconnectGoogle,
  ryeConnected, connectRye, disconnectRye,
  browserbaseConnected, connectBrowserbase, disconnectBrowserbase, openBrowser, closeBrowser, getLiveView,
} from '../api.js';

export function renderServices() {
  const root = h(`<div class="view">
    <div class="view-head">
      <div><div class="eyebrow">Integrations</div><div class="view-title">Connections</div>
      <div class="view-sub">Connect the accounts Claw acts through. These are real.</div></div>
    </div>
    <div id="svcGrid" class="grid svc-grid"></div>
    <p style="color:var(--text-faint);font-size:13px;margin-top:24px">More integrations coming soon.</p>
  </div>`);

  const grid = root.querySelector('#svcGrid');
  function paint() { grid.innerHTML = aiCard() + googleCard() + ryeCard() + browserCard(); wire(grid); }

  const unsub = onBackendChange(paint);
  paint();
  if (!backend.reachable) refreshStatus().then(paint);
  root._cleanup = unsub;
  return root;
}

// ---------- AI (Claude · Opus 4.8) ----------
function aiCard() {
  const on = aiConnected();
  const offline = !backend.reachable;
  let foot;
  if (offline) foot = statusLine('off', 'Backend offline');
  else if (on) foot = `${statusLine('on', 'Connected · Opus 4.8', 'var(--success)')}
    <button class="btn btn-sm btn-connect" data-ai-disconnect>${ui.trash} Disconnect</button>`;
  else foot = `${statusLine('off', 'Not connected')}
    <button class="btn btn-primary btn-sm btn-connect" data-ai-connect>${ui.link} Connect</button>`;
  return card({
    id: 'customapi', name: 'AI · Claude', cat: 'The agent brain · Opus 4.8',
    desc: 'Connect your own Anthropic key — you pay only for your own usage. Required for the chat to work.',
    connected: on, badge: '<span class="chip brand">Opus 4.8</span>', foot, icon: ui.robot,
  });
}

// ---------- Google ----------
function googleCard() {
  const on = googleConnected();
  const g = backend.connections.google || {};
  const offline = !backend.reachable;
  let foot;
  if (offline) foot = statusLine('off', 'Backend offline');
  else if (on) foot = `${statusLine('on', g.email || 'Connected', 'var(--success)')}
    <button class="btn btn-sm btn-connect" data-google-settings>${ui.settings} Settings</button>`;
  else foot = `${statusLine('off', 'Not connected')}
    <button class="btn btn-primary btn-sm btn-connect" data-google-connect>${ui.link} Connect</button>`;

  return card({
    id: 'google', name: 'Google', cat: 'Gmail + Calendar · read-only',
    desc: 'Lets Claw read and summarize your real email and calendar.',
    connected: on, foot,
  });
}

// ---------- Rye ----------
function ryeCard() {
  const r = backend.connections.rye || {};
  const on = ryeConnected();
  const offline = !backend.reachable;
  let foot;
  if (offline) foot = statusLine('off', 'Backend offline');
  else if (on) foot = `${statusLine('on', `Connected · ${r.env || 'staging'}`, 'var(--success)')}
    <button class="btn btn-sm btn-connect" data-rye-disconnect>${ui.trash} Disconnect</button>`;
  else foot = `${statusLine('off', 'Not connected')}
    <button class="btn btn-primary btn-sm btn-connect" data-rye-connect>${ui.link} Connect</button>`;

  return card({
    id: 'customapi', name: 'Rye', cat: 'Automated checkout',
    desc: 'Lets Claw buy Amazon & Shopify products, paid from your Rye balance.',
    connected: on,
    badge: on && r.env === 'production' ? '<span class="chip danger">production</span>' : (on ? '<span class="chip brand">staging</span>' : ''),
    foot,
  });
}

// ---------- Browser (Browserbase cloud / local) ----------
function browserCard() {
  const cloud = backend.features.browserbase;          // owner connected Browserbase
  const localOnly = backend.reachable && backend.features.browser && !cloud;
  const launched = backend.connections.browser?.launched;
  const offline = !backend.reachable;

  let foot, badge = '';
  if (offline) { foot = statusLine('off', 'Backend offline'); }
  else if (cloud) {
    badge = '<span class="chip brand">cloud</span>';
    foot = `${statusLine('on', launched ? 'Session open' : 'Cloud browser ready', launched ? 'var(--success)' : 'var(--text-dim)')}
      <button class="btn btn-primary btn-sm btn-connect" data-browser-signin>${ui.globe} Open &amp; sign in</button>`;
  } else if (localOnly) {
    badge = '<span class="chip">local</span>';
    foot = `${statusLine(launched ? 'on' : 'off', launched ? 'Local window open' : 'Local only (this machine)', launched ? 'var(--success)' : 'var(--text-faint)')}
      <button class="btn btn-sm btn-connect" data-browserbase-connect>${ui.link} Connect cloud</button>`;
  } else {
    foot = `${statusLine('off', 'Unavailable')}`;
  }

  return card({
    id: 'browser', name: 'Browser', cat: 'Automated browser · any site',
    desc: 'Lets Claw use sites that need a login — Uber Eats, Google, anything. You sign in once; it\'s remembered.',
    connected: cloud, badge, foot,
  });
}

function card({ id, name, cat, desc, connected, foot, badge = '', icon = null }) {
  return `
    <div class="card svc-card">
      <div class="svc-card-head">
        <div class="svc-logo" style="background:rgba(124,92,255,0.14)">${icon || svcIcons[id] || ui.globe}</div>
        <div><div class="svc-card-name">${name}</div><div class="svc-card-cat">${cat}</div></div>
        <div style="margin-left:auto;display:flex;gap:6px">
          <span class="chip brand">REAL</span>${badge}
          ${connected ? '<span class="chip success">Active</span>' : ''}
        </div>
      </div>
      <div class="svc-card-desc">${desc}</div>
      <div class="svc-card-foot">${foot}</div>
    </div>`;
}

function statusLine(dot, text, color = 'var(--text-faint)') {
  return `<div class="svc-status-line" style="color:${color}"><span class="dot ${dot}"></span> ${text}</div>`;
}

function escapeHtml(s) { return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

function wire(grid) {
  grid.querySelector('[data-ai-connect]')?.addEventListener('click', openAIConnect);
  grid.querySelector('[data-ai-disconnect]')?.addEventListener('click', async () => {
    await disconnectAI(); toast({ type: 'info', title: 'AI disconnected' });
  });
  grid.querySelector('[data-google-connect]')?.addEventListener('click', () => {
    if (!backend.reachable) return toast({ type: 'error', title: 'Backend offline' });
    toast({ type: 'info', title: 'Opening Google…', msg: 'Sign in to grant Gmail + Calendar.' });
    startGoogleAuth();
  });
  grid.querySelector('[data-google-settings]')?.addEventListener('click', openGoogleSettings);
  grid.querySelector('[data-rye-connect]')?.addEventListener('click', openRyeConnect);
  grid.querySelector('[data-rye-disconnect]')?.addEventListener('click', async () => {
    await disconnectRye(); toast({ type: 'info', title: 'Rye disconnected' });
  });
  grid.querySelector('[data-browserbase-connect]')?.addEventListener('click', openBrowserbaseConnect);
  grid.querySelector('[data-browser-signin]')?.addEventListener('click', openBrowserSignIn);
}

// ---------- AI connect (each user pastes their own Claude key) ----------
function openAIConnect() {
  const body = `
    <div style="padding:12px;border-radius:12px;background:rgba(124,92,255,0.08);border:1px solid rgba(124,92,255,0.25);font-size:12.5px;color:var(--text-dim);margin-bottom:4px">
      This is the AI brain. Get a key at <a href="https://console.anthropic.com" target="_blank" rel="noopener" style="color:var(--brand-2)">console.anthropic.com</a> → API Keys. You pay only for your own usage. Model: <strong>Claude Opus 4.8</strong>.
    </div>
    <div class="field-wrap"><label class="field-label">Anthropic API key</label>
      <input class="field" id="aiKey" type="password" placeholder="sk-ant-..." /></div>
    <div style="font-size:12px;color:var(--text-faint)">Your key is encrypted on the server and used only for your chats.</div>`;
  const footer = `<button class="btn btn-ghost" data-close-modal>Cancel</button><button class="btn btn-primary" data-save>${ui.check} Connect AI</button>`;
  openModal({
    title: 'Connect AI (Claude Opus 4.8)', sub: 'Your own key powers your agent.', body, footer,
    onMount: (el, close) => {
      el.querySelector('[data-close-modal]').addEventListener('click', close);
      el.querySelector('[data-save]').addEventListener('click', async () => {
        const apiKey = el.querySelector('#aiKey').value.trim();
        if (!apiKey) return toast({ type: 'error', title: 'Enter your API key' });
        try { await connectAI(apiKey); toast({ type: 'success', title: 'AI connected', msg: 'Opus 4.8 ready.' }); close(); }
        catch (e) { toast({ type: 'error', title: 'Could not connect', msg: e.message }); }
      });
    },
  });
}

// ---------- Browserbase connect (owner pastes key once) ----------
function openBrowserbaseConnect() {
  const body = `
    <div style="padding:12px;border-radius:12px;background:rgba(124,92,255,0.08);border:1px solid rgba(124,92,255,0.25);font-size:12.5px;color:var(--text-dim);margin-bottom:4px">
      Browserbase runs the browser in the cloud so it works on your published site. Get your <strong>API key</strong> and <strong>Project ID</strong> from <a href="https://browserbase.com" target="_blank" rel="noopener" style="color:var(--brand-2)">browserbase.com</a> → Settings. You connect this once; it powers the browser for everyone (each user's logins stay separate).
    </div>
    <div class="field-wrap"><label class="field-label">Browserbase API key</label><input class="field" id="bbKey" type="password" placeholder="bb_..." /></div>
    <div class="field-wrap"><label class="field-label">Project ID</label><input class="field" id="bbProj" placeholder="project id" /></div>`;
  const footer = `<button class="btn btn-ghost" data-close-modal>Cancel</button><button class="btn btn-primary" data-save>${ui.check} Connect Browserbase</button>`;
  openModal({
    title: 'Connect cloud browser', sub: 'Browserbase — makes the browser work when published.', body, footer,
    onMount: (el, close) => {
      el.querySelector('[data-close-modal]').addEventListener('click', close);
      el.querySelector('[data-save]').addEventListener('click', async () => {
        const apiKey = el.querySelector('#bbKey').value.trim();
        const projectId = el.querySelector('#bbProj').value.trim();
        if (!apiKey || !projectId) return toast({ type: 'error', title: 'Both fields required' });
        try { await connectBrowserbase(apiKey, projectId); toast({ type: 'success', title: 'Cloud browser connected' }); close(); }
        catch (e) { toast({ type: 'error', title: 'Could not connect', msg: e.message }); }
      });
    },
  });
}

// ---------- Open browser + live view for the user to sign in ----------
function openBrowserSignIn() {
  const body = `
    <div style="font-size:12.5px;color:var(--text-dim);margin-bottom:10px">Pick a site to sign into. A live browser appears below — sign in like normal (the AI never sees your password). It's saved, so you only do this once per site.</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">
      <button class="sugg" data-go="https://accounts.google.com">Sign into Google</button>
      <button class="sugg" data-go="https://www.ubereats.com">Uber Eats</button>
      <button class="sugg" data-go="https://www.doordash.com">DoorDash</button>
      <button class="sugg" data-go="https://www.amazon.com">Amazon</button>
    </div>
    <div id="bbFrameWrap" style="position:relative;border-radius:12px;overflow:hidden;border:1px solid var(--stroke);background:#000;min-height:300px;display:grid;place-items:center">
      <div id="bbHint" style="color:var(--text-faint);font-size:13px;padding:20px">Choose a site above to open the live browser…</div>
    </div>`;
  const footer = `<button class="btn btn-ghost" data-close-modal>Close (keeps session)</button>`;
  openModal({
    title: 'Sign in to a site', sub: 'Live cloud browser — sign in once, remembered after.', body, footer,
    onMount: (el, close) => {
      el.querySelector('[data-close-modal]').addEventListener('click', close);
      const wrap = el.querySelector('#bbFrameWrap');
      el.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', async () => {
        wrap.innerHTML = `<div style="color:var(--text-faint);font-size:13px;padding:20px"><span class="connecting-spin"></span> Opening live browser…</div>`;
        try {
          const status = await openBrowser(b.dataset.go);
          const url = status.liveViewUrl || await getLiveView();
          if (url) {
            wrap.innerHTML = `<iframe src="${url}" style="width:100%;height:460px;border:0" sandbox="allow-same-origin allow-scripts allow-forms" allow="clipboard-read; clipboard-write"></iframe>`;
          } else {
            wrap.innerHTML = `<div style="color:var(--text-dim);font-size:13px;padding:20px;text-align:center">A local browser window opened on the server machine. (Live view is only available with the cloud browser / Browserbase.)</div>`;
          }
        } catch (e) {
          wrap.innerHTML = `<div style="color:var(--danger);font-size:13px;padding:20px">Couldn't open: ${escapeHtml(e.message || '')}</div>`;
        }
      }));
    },
  });
}

// ---------- Rye connect modal (paste API key) ----------
function openRyeConnect() {
  const body = `
    <div style="padding:12px;border-radius:12px;background:rgba(124,92,255,0.08);border:1px solid rgba(124,92,255,0.25);font-size:12.5px;color:var(--text-dim);margin-bottom:4px">
      Get your API key from <a href="https://console.rye.com" target="_blank" rel="noopener" style="color:var(--brand-2)">console.rye.com</a> → <strong>Access &amp; Security</strong>. Each environment has its own key.
    </div>
    <div class="field-wrap"><label class="field-label">Rye API key</label>
      <input class="field" id="ryeKey" type="password" placeholder="paste your key" /></div>
    <div class="field-wrap"><label class="field-label">Environment</label>
      <select class="field" id="ryeEnv">
        <option value="staging" selected>Staging (sandbox — test with fake money first)</option>
        <option value="production">Production (real balance, real money)</option>
      </select></div>
    <div style="font-size:12px;color:var(--text-faint)">Your key is encrypted on the server. Start with Staging to confirm a test order works before switching to Production.</div>`;
  const footer = `<button class="btn btn-ghost" data-close-modal>Cancel</button><button class="btn btn-primary" data-save>${ui.check} Connect Rye</button>`;
  openModal({
    title: 'Connect Rye', sub: 'Buy products through your Rye account.', body, footer,
    onMount: (el, close) => {
      el.querySelector('[data-close-modal]').addEventListener('click', close);
      el.querySelector('[data-save]').addEventListener('click', async () => {
        const apiKey = el.querySelector('#ryeKey').value.trim();
        const env = el.querySelector('#ryeEnv').value;
        if (!apiKey) return toast({ type: 'error', title: 'Enter your API key' });
        try {
          await connectRye(apiKey, env);
          toast({ type: 'success', title: 'Rye connected', msg: `Environment: ${env}` });
          close();
        } catch (e) { toast({ type: 'error', title: 'Could not connect', msg: e.message }); }
      });
    },
  });
}

// ---------- Google settings (Gmail + Calendar) ----------
function openGoogleSettings() {
  const g = backend.connections.google || {};
  const body = `
    <div style="display:flex;align-items:center;gap:13px;padding:12px;border-radius:14px;background:rgba(66,133,244,0.12);margin-bottom:4px">
      <div class="svc-logo" style="background:rgba(0,0,0,0.25)">${svcIcons.google}</div>
      <div><div style="font-weight:700;font-size:15px">Google</div>
        <div style="font-size:12.5px;color:var(--text-dim)">${g.email || 'Connected account'}</div></div>
      <span class="chip success" style="margin-left:auto"><span class="dot on"></span> Connected</span>
    </div>
    <div class="setting-group" style="margin:0">
      <div class="setting-group-title">Access granted (read-only)</div>
      <div class="setting-row"><div class="setting-info"><div class="setting-name">Gmail</div><div class="setting-desc">Read &amp; summarize your inbox</div></div><span class="chip success">Allowed</span></div>
      <div class="setting-row" style="border:none"><div class="setting-info"><div class="setting-name">Google Calendar</div><div class="setting-desc">Read your upcoming events</div></div><span class="chip success">Allowed</span></div>
    </div>`;
  const footer = `<button class="btn btn-danger" data-disconnect>${ui.trash} Disconnect Google</button>`;
  openModal({
    title: 'Google settings', sub: 'Gmail + Calendar, read-only.', body, footer,
    onMount: (el, close) => {
      el.querySelector('[data-disconnect]').addEventListener('click', async () => {
        await disconnectGoogle(); toast({ type: 'info', title: 'Google disconnected' }); close();
      });
    },
  });
}
