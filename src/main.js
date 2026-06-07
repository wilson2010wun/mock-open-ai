// App bootstrap: builds the sidebar, wires navigation, mounts the router.
import { store } from './state/store.js';
import { ui, services as svcIcons } from './ui/icons.js';
import { SERVICES } from './data/services.js';
import { initRouter, navigate, onRouteChange, currentRoute, ROUTES } from './router.js';
import { refreshStatus, onBackendChange, googleConnected, ryeConnected, backend } from './api.js';
import { toast } from './ui/components.js';

const NAV = [
  { route: 'chat', label: 'Agent Chat', icon: ui.chat },
  { route: 'dashboard', label: 'Dashboard', icon: ui.dashboard },
  { route: 'services', label: 'Services', icon: ui.services },
  { route: 'memory', label: 'Memory', icon: ui.memory },
  { route: 'automations', label: 'Automations', icon: ui.automation },
  { route: 'settings', label: 'Settings', icon: ui.settings },
];

function buildSidebar() {
  const sidebar = document.getElementById('sidebar');
  sidebar.innerHTML = `
    <div class="brand">
      <div class="brand-mark">${ui.robot}</div>
      <div>
        <div class="brand-name">Open<span>Claw</span></div>
        <div class="brand-sub">autonomous agent</div>
      </div>
    </div>

    <nav class="nav" id="nav">
      ${NAV.map(n => `
        <a class="nav-item" data-route="${n.route}" href="#/${n.route}">
          ${n.icon}<span>${n.label}</span>
          <span class="nav-badge" data-badge="${n.route}" style="display:none"></span>
        </a>`).join('')}
    </nav>

    <div class="sidebar-scroll">
      <div>
        <div class="sidebar-section-label">Connected Services</div>
        <div class="svc-mini" id="svcMini"></div>
      </div>
    </div>

    <div class="user-card">
      <div class="avatar">W</div>
      <div class="user-meta">
        <div class="user-name">Wilson</div>
        <div class="user-plan">Claw Pro</div>
      </div>
      <span class="dot on" title="Online"></span>
    </div>
  `;

  // nav clicks (let hash do the work, but prevent full nav)
  sidebar.querySelectorAll('[data-route]').forEach(a =>
    a.addEventListener('click', e => { e.preventDefault(); navigate(a.dataset.route); }));

  renderSidebarServices();
  renderBadges();
}

function renderSidebarServices() {
  const wrap = document.getElementById('svcMini');
  if (!wrap) return;
  // Only the two real connections.
  const items = [
    { id: 'google', name: 'Google', on: googleConnected() },
    { id: 'customapi', name: 'Rye', on: ryeConnected() },
  ];
  wrap.innerHTML = items.map(it => `
    <div class="svc-mini-item" data-svc="${it.id}">
      <div class="svc-ic" style="background:rgba(124,92,255,0.14)">${svcIcons[it.id] || ui.globe}</div>
      <div class="svc-mini-name">${it.name}</div>
      <span class="dot ${it.on ? 'on' : 'off'}"></span>
    </div>`).join('');

  wrap.querySelectorAll('[data-svc]').forEach(el =>
    el.addEventListener('click', () => navigate('services')));
}

function renderBadges() {
  const s = store.get();
  const active = s.tasks.filter(t => t.status === 'running' || t.status === 'awaiting-approval').length;
  const autos = s.automations.filter(a => a.enabled).length;
  setBadge('chat', active);
  setBadge('automations', autos);
}
function setBadge(route, n) {
  const el = document.querySelector(`[data-badge="${route}"]`);
  if (!el) return;
  if (n > 0) { el.textContent = n; el.style.display = ''; }
  else el.style.display = 'none';
}

function setActiveNav(route) {
  document.querySelectorAll('.nav-item').forEach(a =>
    a.classList.toggle('active', a.dataset.route === route));
}

function wireMobileNav() {
  const toggle = document.getElementById('navToggle');
  const sidebar = document.getElementById('sidebar');
  const scrim = document.getElementById('scrim');
  toggle.addEventListener('click', () => {
    const open = sidebar.classList.toggle('open');
    scrim.classList.toggle('show', open);
  });
  scrim.addEventListener('click', () => {
    sidebar.classList.remove('open');
    scrim.classList.remove('show');
  });
}

// Surface the result of a Google OAuth round-trip (we redirect back to
// /#/services?google=connected). Then clean the param out of the hash.
function handleOAuthReturn() {
  const m = location.hash.match(/[?&]google=([a-z]+)/);
  if (!m) return;
  const status = m[1];
  if (status === 'connected') toast({ type: 'success', title: 'Google connected', msg: 'Gmail + Calendar are live. Try "Read my emails".' });
  else if (status === 'denied') toast({ type: 'warn', title: 'Google connection cancelled', msg: 'You declined the permissions.' });
  else toast({ type: 'error', title: 'Google connection failed', msg: 'Please try again.' });
  history.replaceState(null, '', location.pathname + '#/services');
}

function boot() {
  buildSidebar();
  wireMobileNav();
  initRouter(document.getElementById('main'));

  onRouteChange(setActiveNav);
  setActiveNav(currentRoute());

  // keep sidebar services + badges live
  store.subscribe(() => { renderSidebarServices(); renderBadges(); });
  onBackendChange(() => { renderSidebarServices(); });

  // fetch real backend status, then reflect the OAuth round-trip
  refreshStatus().then(() => { handleOAuthReturn(); renderSidebarServices(); });
}

boot();
