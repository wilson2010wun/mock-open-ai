// Minimal hash router. Maps route → view factory; handles cleanup of the
// previous view's store subscription before mounting the next.

import { renderChat } from './views/chat.js';
import { renderDashboard } from './views/dashboard.js';
import { renderServices } from './views/services.js';
import { renderMemory } from './views/memory.js';
import { renderAutomations } from './views/automations.js';
import { renderSettings } from './views/settings.js';

export const ROUTES = {
  chat: { label: 'Agent Chat', factory: renderChat },
  dashboard: { label: 'Dashboard', factory: renderDashboard },
  services: { label: 'Services', factory: renderServices },
  memory: { label: 'Memory', factory: renderMemory },
  automations: { label: 'Automations', factory: renderAutomations },
  settings: { label: 'Settings', factory: renderSettings },
};

const listeners = new Set();
let current = null;

export function onRouteChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export function currentRoute() {
  const r = location.hash.replace(/^#\/?/, '').split('?')[0] || 'chat';
  return ROUTES[r] ? r : 'chat';
}

export function navigate(route) {
  if (location.hash === `#/${route}`) { mount(); return; }
  location.hash = `#/${route}`;
}

let mainEl;
export function initRouter(main) {
  mainEl = main;
  window.addEventListener('hashchange', mount);
  mount();
}

function mount() {
  const route = currentRoute();
  // cleanup prior view subscription
  if (current && current._cleanup) { try { current._cleanup(); } catch {} }
  mainEl.innerHTML = '';
  current = ROUTES[route].factory();
  mainEl.appendChild(current);
  for (const fn of listeners) fn(route);
  // close mobile drawers
  document.getElementById('sidebar')?.classList.remove('open');
  document.getElementById('scrim')?.classList.remove('show');
}
