// Settings view — model selector, voice, privacy, approvals + (real mode)
// agent autonomy, browser control, and the encrypted saved-logins vault.
import { store } from '../state/store.js';
import { ui } from '../ui/icons.js';
import { h, toast, openModal } from '../ui/components.js';
import { backend, onBackendChange, setAgentSettings, saveLogin, removeLogin, openBrowser, closeBrowser, saveCheckout } from '../api.js';

const MODELS = [
  { id: 'claw-4-opus', name: 'Claw 4 Opus', desc: 'Most capable. Deep reasoning for complex, multi-step tasks.', tags: ['Smartest', 'Slower'] },
  { id: 'claw-4-sonnet', name: 'Claw 4 Sonnet', desc: 'Balanced speed and intelligence for everyday automation.', tags: ['Balanced', 'Recommended'] },
  { id: 'claw-4-haiku', name: 'Claw 4 Haiku', desc: 'Fastest, lightweight model for quick actions.', tags: ['Fastest'] },
];

const TOGGLES = [
  { group: 'Approvals & safety', items: [
    { key: 'approvalForPurchases', name: 'Require approval for purchases', desc: 'Claw will always ask before spending money.' },
    { key: 'browserPermissions', name: 'Allow browser actions', desc: 'Let Claw open sites and interact with pages on your behalf.' },
  ]},
  { group: 'Voice', items: [
    { key: 'voice', name: 'Voice mode', desc: 'Speak to Claw and hear responses read aloud.' },
  ]},
  { group: 'Privacy', items: [
    { key: 'privacyMemory', name: 'Personalized memory', desc: 'Let Claw remember preferences to improve over time.' },
    { key: 'privacyTelemetry', name: 'Share anonymous usage data', desc: 'Help improve Claw with anonymized analytics.' },
  ]},
];

const PERSONALITIES = ['Concise', 'Balanced', 'Detailed'];

export function renderSettings() {
  const root = h(`<div class="view">
    <div class="view-head">
      <div><div class="eyebrow">Configuration</div><div class="view-title">Settings</div>
      <div class="view-sub">Tune how Claw thinks, speaks, and protects you.</div></div>
    </div>
    <div class="settings-section" id="settingsBody"></div>
  </div>`);

  const body = root.querySelector('#settingsBody');
  function paint() {
    const s = store.get().settings;

    const modelCards = `
      <div class="setting-group">
        <div class="setting-group-title">AI Model</div>
        <div class="model-grid">
          ${MODELS.map(m => `
            <div class="model-card ${s.model === m.id ? 'active' : ''}" data-model="${m.id}">
              <div class="model-card-name">${ui.sparkles} ${m.name}</div>
              <div class="model-card-desc">${m.desc}</div>
              <div class="model-card-tags">${m.tags.map(t => `<span class="chip ${t === 'Recommended' ? 'brand' : ''}">${t}</span>`).join('')}</div>
            </div>`).join('')}
        </div>
      </div>`;

    const personality = `
      <div class="setting-group">
        <div class="setting-group-title">Response style</div>
        <div class="setting-row" style="border:none">
          <div class="setting-info"><div class="setting-name">Personality</div><div class="setting-desc">How verbose Claw is by default.</div></div>
          <div class="seg" id="personalitySeg">
            ${PERSONALITIES.map(p => `<button class="seg-btn ${s.personality === p ? 'active' : ''}" data-p="${p}">${p}</button>`).join('')}
          </div>
        </div>
      </div>`;

    const toggleGroups = TOGGLES.map(g => `
      <div class="setting-group">
        <div class="setting-group-title">${g.group}</div>
        ${g.items.map(it => `
          <div class="setting-row">
            <div class="setting-info"><div class="setting-name">${it.name}</div><div class="setting-desc">${it.desc}</div></div>
            <div class="toggle ${s[it.key] ? 'on' : ''}" data-toggle="${it.key}" role="switch"></div>
          </div>`).join('')}
      </div>`).join('');

    const danger = `
      <div class="setting-group">
        <div class="setting-group-title">Data</div>
        <div class="setting-row" style="border:none">
          <div class="setting-info"><div class="setting-name">Reset everything</div><div class="setting-desc">Clear all data and restore the demo to its initial state.</div></div>
          <button class="btn btn-danger" id="resetBtn">${ui.trash} Reset app</button>
        </div>
      </div>`;

    body.innerHTML = realModeBlock() + modelCards + personality + toggleGroups + danger;
    wire(body);
    wireReal(body);
  }

  function wire(el) {
    el.querySelectorAll('[data-model]').forEach(c =>
      c.addEventListener('click', () => {
        store.update(s => { s.settings.model = c.dataset.model; });
        toast({ type: 'success', title: 'Model updated', msg: MODELS.find(m => m.id === c.dataset.model).name });
      }));
    el.querySelectorAll('[data-toggle]').forEach(t =>
      t.addEventListener('click', () => {
        store.update(s => { s.settings[t.dataset.toggle] = !s.settings[t.dataset.toggle]; });
      }));
    el.querySelectorAll('[data-p]').forEach(b =>
      b.addEventListener('click', () => {
        store.update(s => { s.settings.personality = b.dataset.p; });
      }));
    const reset = el.querySelector('#resetBtn');
    if (reset) reset.addEventListener('click', () => {
      store.reset();
      toast({ type: 'info', title: 'App reset', msg: 'Demo restored to defaults.' });
    });
  }

  const unsub = store.subscribe(paint);
  const unsub2 = onBackendChange(paint);
  paint();
  root._cleanup = () => { unsub(); unsub2(); };
  return root;
}

// ---- Real-mode controls (autonomy, browser, saved logins) ----
function realModeBlock() {
  if (!backend.reachable) {
    return `<div class="setting-group"><div class="setting-group-title">Autonomous agent</div>
      <div class="setting-row" style="border:none"><div class="setting-info">
        <div class="setting-name">Backend offline</div>
        <div class="setting-desc">Run <code>npm start</code> and add your keys to enable real autonomy, the web browser agent, and saved logins.</div>
      </div></div></div>`;
  }
  const a = backend.settings;
  const br = backend.connections.browser || {};
  const logins = backend.logins || [];

  return `
    <div class="setting-group">
      <div class="setting-group-title">Autonomous purchases</div>
      <div class="setting-row">
        <div class="setting-info"><div class="setting-name">Let the agent buy on its own</div>
          <div class="setting-desc">When on, the agent completes purchases at or under your cap without asking. Above the cap it always asks you.</div></div>
        <div class="toggle ${a.autonomous ? 'on' : ''}" id="autoToggle" role="switch"></div>
      </div>
      <div class="setting-row" style="border:none">
        <div class="setting-info"><div class="setting-name">Auto-buy spending cap</div>
          <div class="setting-desc">Maximum order total the agent may approve by itself.</div></div>
        <div style="display:flex;align-items:center;gap:8px">
          <span style="color:var(--text-dim)">$</span>
          <input class="field" id="capInput" type="number" min="0" step="5" value="${a.autoBuyCap}" style="width:110px" />
          <button class="btn btn-sm btn-primary" id="capSave">Save</button>
        </div>
      </div>
    </div>

    ${checkoutBlock()}

    <div class="setting-group">
      <div class="setting-group-title">Web browser agent</div>
      <div class="setting-row" style="border:none">
        <div class="setting-info"><div class="setting-name">Real browser ${br.launched ? '<span class="chip success">Open</span>' : '<span class="chip">Closed</span>'}</div>
          <div class="setting-desc">${br.launched ? `Currently at ${escapeHtml(br.url || '')}` : 'Opens a real Chrome window the agent controls. Sign in to sites here once; sessions persist.'}</div></div>
        <div style="display:flex;gap:8px">
          <button class="btn btn-sm" id="browserOpen">${ui.globe} Open browser</button>
          ${br.launched ? '<button class="btn btn-sm btn-ghost" id="browserClose">Close</button>' : ''}
        </div>
      </div>
    </div>

    <div class="setting-group">
      <div class="setting-group-title">Saved logins <span class="chip warn" title="Encrypted at rest">🔒 encrypted</span></div>
      <div style="font-size:12.5px;color:var(--text-faint);margin-bottom:10px">Passwords are encrypted with AES-256-GCM. Auto-login may still be interrupted by 2FA/CAPTCHA — finish those in the browser window. For sensitive accounts, prefer signing in once via "Open browser".</div>
      ${logins.length ? logins.map(l => `
        <div class="setting-row">
          <div class="setting-info"><div class="setting-name">${escapeHtml(l.site)}</div><div class="setting-desc">${escapeHtml(l.username)}</div></div>
          <button class="btn btn-sm btn-danger" data-rmlogin="${escapeHtml(l.site)}">${ui.trash} Remove</button>
        </div>`).join('') : '<div style="color:var(--text-faint);font-size:13px;padding:4px 0">No saved logins.</div>'}
      <div style="margin-top:12px"><button class="btn btn-sm" id="addLogin">${ui.plus} Add a login</button></div>
    </div>`;
}

// Checkout (Rye) — purchases are paid from your Rye account balance.
function checkoutBlock() {
  const c = backend.checkout || { buyer: {}, ready: false };
  const ryeOn = backend.features.rye;
  const ryeEnv = backend.features.ryeEnv || 'staging';
  const b = c.buyer || {};
  const f = (k, ph, w = '100%') => `<input class="field" data-buyer="${k}" placeholder="${ph}" value="${escapeHtml(b[k] || '')}" style="width:${w}" />`;
  const status = !ryeOn ? '<span class="chip warn">No API key</span>'
    : c.ready ? '<span class="chip success">Ready</span>'
    : '<span class="chip warn">Add shipping</span>';
  return `
    <div class="setting-group">
      <div class="setting-group-title">Checkout — buy via your Rye account ${status} ${ryeOn ? `<span class="chip ${ryeEnv === 'production' ? 'danger' : 'brand'}">${ryeEnv}</span>` : ''}</div>
      <div style="font-size:12.5px;color:var(--text-faint);margin-bottom:12px">
        The agent buys Amazon/Shopify items through your Rye account — paid from your <strong>Rye balance</strong>, no browser checkout, no CAPTCHA. Hard-capped by your spending limit above. ${ryeOn ? '' : 'Add <code>RYE_API_KEY</code> to your <code>.env</code> (from console.rye.com) and restart to connect.'}
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px">
        ${f('firstName', 'First name')} ${f('lastName', 'Last name')}
        ${f('email', 'Email')} ${f('phone', 'Phone')}
      </div>
      <div style="margin-bottom:10px">${f('address1', 'Shipping address')}</div>
      <div style="display:grid;grid-template-columns:2fr 1fr 1fr 1fr;gap:10px;margin-bottom:12px">
        ${f('city', 'City')} ${f('province', 'State')} ${f('postalCode', 'ZIP')} ${f('country', 'Country (US)')}
      </div>
      <div style="display:flex;gap:8px">
        <button class="btn btn-primary btn-sm" id="checkoutSave">${ui.check} Save shipping</button>
      </div>
    </div>`;
}

function wireReal(el) {
  if (!backend.reachable) return;
  const cSave = el.querySelector('#checkoutSave');
  if (cSave) cSave.addEventListener('click', async () => {
    const buyer = {};
    el.querySelectorAll('[data-buyer]').forEach(i => { buyer[i.dataset.buyer] = i.value.trim(); });
    await saveCheckout({ buyer });
    toast({ type: 'success', title: 'Shipping saved', msg: backend.checkout.ready ? 'Ready to buy via Rye.' : 'Fill required fields to finish.' });
  });
  const t = el.querySelector('#autoToggle');
  if (t) t.addEventListener('click', async () => {
    const next = !t.classList.contains('on');
    await setAgentSettings({ autonomous: next });
    toast({ type: next ? 'warn' : 'info', title: next ? 'Autonomous buying ON' : 'Autonomous buying off', msg: next ? `Agent can buy up to $${backend.settings.autoBuyCap} on its own.` : 'Agent will ask before every purchase.' });
  });
  const capSave = el.querySelector('#capSave');
  if (capSave) capSave.addEventListener('click', async () => {
    const v = Number(el.querySelector('#capInput').value);
    await setAgentSettings({ autoBuyCap: v });
    toast({ type: 'success', title: 'Spending cap saved', msg: `$${backend.settings.autoBuyCap}` });
  });
  const bo = el.querySelector('#browserOpen');
  if (bo) bo.addEventListener('click', async () => {
    bo.innerHTML = '<span class="connecting-spin"></span> Opening…';
    await openBrowser('https://www.google.com');
    toast({ type: 'success', title: 'Browser opened', msg: 'Sign in to your sites in the new window.' });
  });
  const bc = el.querySelector('#browserClose');
  if (bc) bc.addEventListener('click', async () => { await closeBrowser(); });
  el.querySelectorAll('[data-rmlogin]').forEach(b =>
    b.addEventListener('click', async () => { await removeLogin(b.dataset.rmlogin); toast({ type: 'info', title: 'Login removed' }); }));
  const add = el.querySelector('#addLogin');
  if (add) add.addEventListener('click', openAddLogin);
}

function openAddLogin() {
  const body = `
    <div style="padding:12px;border-radius:12px;background:rgba(255,184,77,0.08);border:1px solid rgba(255,184,77,0.25);font-size:12.5px;color:var(--warn);margin-bottom:4px">
      ${ui.warn} Your password is encrypted on the server. Still, only save logins you're comfortable automating. Bank/primary email are not recommended.
    </div>
    <div class="field-wrap"><label class="field-label">Site (domain)</label><input class="field" id="lgSite" placeholder="amazon.com" /></div>
    <div class="field-wrap"><label class="field-label">Login page URL (optional)</label><input class="field" id="lgUrl" placeholder="https://www.amazon.com/ap/signin" /></div>
    <div class="field-wrap"><label class="field-label">Username / email</label><input class="field" id="lgUser" /></div>
    <div class="field-wrap"><label class="field-label">Password</label><input class="field" id="lgPass" type="password" /></div>`;
  const footer = `<button class="btn btn-ghost" data-close-modal>Cancel</button><button class="btn btn-primary" data-save>${ui.check} Save login</button>`;
  openModal({
    title: 'Add a saved login', sub: 'Encrypted at rest. Used for agent auto-sign-in.', body, footer,
    onMount: (el, close) => {
      el.querySelector('[data-close-modal]').addEventListener('click', close);
      el.querySelector('[data-save]').addEventListener('click', async () => {
        const entry = {
          site: el.querySelector('#lgSite').value.trim(),
          loginUrl: el.querySelector('#lgUrl').value.trim(),
          username: el.querySelector('#lgUser').value.trim(),
          password: el.querySelector('#lgPass').value,
        };
        if (!entry.site || !entry.username || !entry.password) { toast({ type: 'error', title: 'All fields except URL are required' }); return; }
        await saveLogin(entry);
        toast({ type: 'success', title: 'Login saved', msg: entry.site });
        close();
      });
    },
  });
}

function escapeHtml(s) { return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
