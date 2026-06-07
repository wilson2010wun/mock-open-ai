// Frontend API client for the real backend (status, OAuth, streaming agent).
// Keeps a live `backend` status object that views subscribe to. Falls back
// gracefully when the backend isn't reachable (pure static hosting).

export const backend = {
  reachable: false,
  features: { anthropic: false, google: false, browser: false, rye: false, ryeEnv: 'staging', browserbase: false },
  connections: { google: { connected: false }, ai: { connected: false, model: 'claude-opus-4-8' }, rye: { connected: false }, browser: { launched: false }, browserbase: { connected: false } },
  settings: { autonomous: false, autoBuyCap: 50 },
  logins: [],
  checkout: { buyer: {}, hasCard: false, ready: false },
};

const subs = new Set();
export function onBackendChange(fn) { subs.add(fn); return () => subs.delete(fn); }
function notify() { for (const fn of subs) fn(backend); }

export async function refreshStatus() {
  try {
    const res = await fetch('/api/status', { credentials: 'same-origin' });
    if (!res.ok) throw new Error('status ' + res.status);
    const data = await res.json();
    backend.reachable = true;
    backend.features = data.features;
    backend.connections = data.connections;
    if (data.settings) backend.settings = data.settings;
    if (data.logins) backend.logins = data.logins;
    if (data.checkout) backend.checkout = data.checkout;
  } catch {
    backend.reachable = false; // running as a static site, no backend
  }
  notify();
  return backend;
}

// True when the current user has connected their own Claude key.
export function aiReady() { return backend.reachable && backend.connections.ai?.connected; }
export function aiConnected() { return aiReady(); }
export async function connectAI(apiKey) {
  const res = await fetch('/api/services/ai/connect', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin', body: JSON.stringify({ apiKey }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to connect AI key');
  await refreshStatus();
  return data;
}
export async function disconnectAI() {
  await fetch('/api/services/ai/disconnect', { method: 'POST', credentials: 'same-origin' });
  await refreshStatus();
}
// True when real Google data is connected.
export function googleConnected() { return backend.reachable && backend.connections.google?.connected; }

export function startGoogleAuth() { window.location.href = '/api/auth/google/start'; }

// ---- Rye connection ----
export function ryeConnected() { return backend.reachable && backend.connections.rye?.connected; }
export async function connectRye(apiKey, env) {
  const res = await fetch('/api/services/rye/connect', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin', body: JSON.stringify({ apiKey, env }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to connect Rye');
  await refreshStatus();
  return data;
}
export async function disconnectRye() {
  await fetch('/api/services/rye/disconnect', { method: 'POST', credentials: 'same-origin' });
  await refreshStatus();
}

// ---- Autonomy settings ----
export async function setAgentSettings(patch) {
  const res = await fetch('/api/agent/settings', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin', body: JSON.stringify(patch),
  });
  if (res.ok) backend.settings = await res.json();
  notify();
  return backend.settings;
}

// ---- Saved logins (encrypted vault) ----
export async function saveLogin(entry) {
  const res = await fetch('/api/credentials', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin', body: JSON.stringify(entry),
  });
  const data = await res.json();
  if (data.logins) backend.logins = data.logins;
  notify();
  return data;
}
export async function removeLogin(site) {
  const res = await fetch(`/api/credentials/${encodeURIComponent(site)}`, { method: 'DELETE', credentials: 'same-origin' });
  const data = await res.json();
  if (data.logins) backend.logins = data.logins;
  notify();
}

// ---- Checkout profile (Rye) ----
export async function saveCheckout(payload) {
  const res = await fetch('/api/checkout', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin', body: JSON.stringify(payload),
  });
  if (res.ok) backend.checkout = await res.json();
  notify();
  return backend.checkout;
}

// ---- Browser control ----
export function browserbaseConnected() { return backend.reachable && backend.connections.browserbase?.connected; }

export async function connectBrowserbase(apiKey, projectId) {
  const res = await fetch('/api/services/browserbase/connect', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin', body: JSON.stringify({ apiKey, projectId }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to connect Browserbase');
  await refreshStatus();
  return data;
}
export async function disconnectBrowserbase() {
  await fetch('/api/services/browserbase/disconnect', { method: 'POST', credentials: 'same-origin' });
  await refreshStatus();
}

// Opens the browser session (returns status incl. liveViewUrl for cloud).
export async function openBrowser(url) {
  const res = await fetch('/api/browser/open', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin', body: JSON.stringify({ url }),
  });
  const data = await res.json().catch(() => ({}));
  await refreshStatus();
  return data; // { launched, cloud, url, title, liveViewUrl }
}
export async function closeBrowser() {
  await fetch('/api/browser/close', { method: 'POST', credentials: 'same-origin' });
  await refreshStatus();
}
export async function getLiveView() {
  const res = await fetch('/api/browser/liveview', { credentials: 'same-origin' });
  const data = await res.json().catch(() => ({}));
  return data.liveViewUrl || null;
}

export async function disconnectGoogle() {
  await fetch('/api/services/google/disconnect', { method: 'POST', credentials: 'same-origin' });
  await refreshStatus();
}

// Stream a chat turn from the real agent. onEvent receives parsed SSE objects:
//   {type:'step'|'tool_done'|'tool_error'|'message'|'error'|'done', ...}
export async function streamChat(message, history, onEvent) {
  const res = await fetch('/api/agent/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ message, history }),
  });
  if (!res.ok || !res.body) { onEvent({ type: 'error', message: 'Could not reach the agent.' }); onEvent({ type: 'done' }); return; }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    const chunks = buf.split('\n\n');
    buf = chunks.pop(); // keep incomplete tail
    for (const chunk of chunks) {
      const line = chunk.trim();
      if (!line.startsWith('data:')) continue;
      try { onEvent(JSON.parse(line.slice(5).trim())); } catch {}
    }
  }
}
