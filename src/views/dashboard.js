// Dashboard — overview cards: active tasks, memories, accounts, stats, purchases, searches.
import { store } from '../state/store.js';
import { ui, services as svcIcons } from '../ui/icons.js';
import { h, timeAgo } from '../ui/components.js';
import { SERVICES, serviceById } from '../data/services.js';
import { navigate } from '../router.js';

export function renderDashboard() {
  const root = h(`<div class="view"><div class="view-head">
    <div><div class="eyebrow">Overview</div><div class="view-title">Dashboard</div>
    <div class="view-sub">Everything your agent is doing, at a glance.</div></div>
    <button class="btn btn-primary" id="newTaskBtn">${ui.plus} New task</button>
  </div><div id="dashGrid" class="grid cards-grid"></div></div>`);

  root.querySelector('#newTaskBtn').addEventListener('click', () => navigate('chat'));

  const grid = root.querySelector('#dashGrid');
  function paint() { grid.innerHTML = cards(); wire(grid); }
  const unsub = store.subscribe(paint);
  paint();
  root._cleanup = unsub;
  return root;
}

function wire(grid) {
  grid.querySelectorAll('[data-go]').forEach(el =>
    el.addEventListener('click', () => navigate(el.dataset.go)));
}

function cards() {
  const s = store.get();
  const active = s.tasks.filter(t => t.status === 'running' || t.status === 'awaiting-approval');
  const connected = SERVICES.filter(x => s.services[x.id]?.connected);
  const stats = s.stats;

  // --- AI statistics card ---
  const statCard = `
    <div class="card span-2">
      <div class="card-head">
        <div class="card-icon" style="background:rgba(124,92,255,0.16);color:#c9bcff">${ui.sparkles}</div>
        <div><div class="card-title">AI Statistics</div><div class="card-title-sub">Lifetime performance</div></div>
      </div>
      <div class="grid" style="grid-template-columns:repeat(4,1fr);gap:14px">
        ${stat(stats.tasksRun, 'Tasks run', 'up', '+12%')}
        ${stat(connected.length, 'Connected', null)}
        ${stat(stats.hoursSaved + 'h', 'Time saved', 'up', '+5h')}
        ${stat(stats.successRate + '%', 'Success rate', 'up', '+0.4%')}
      </div>
    </div>`;

  // --- Active tasks ---
  const tasksCard = `
    <div class="card" data-go="chat" style="cursor:pointer">
      <div class="card-head">
        <div class="card-icon" style="background:rgba(0,212,255,0.14);color:var(--brand-2)">${ui.bolt}</div>
        <div><div class="card-title">Active Tasks</div><div class="card-title-sub">${active.length} running now</div></div>
      </div>
      ${active.length ? active.slice(0, 4).map(t => `
        <div class="list-row">
          <div class="task-spinner"></div>
          <div class="list-row-main">
            <div class="list-row-title">${t.title}</div>
            <div class="list-row-sub">${t.steps.filter(x => x.state === 'done').length}/${t.steps.length} steps · ${t.status === 'awaiting-approval' ? 'awaiting approval' : 'in progress'}</div>
          </div>
        </div>`).join('')
      : `<div style="color:var(--text-faint);font-size:13px;padding:8px 0">No tasks running. <span style="color:var(--brand-2)">Start one →</span></div>`}
    </div>`;

  // --- Recent memories ---
  const memCard = `
    <div class="card" data-go="memory" style="cursor:pointer">
      <div class="card-head">
        <div class="card-icon" style="background:rgba(124,92,255,0.16);color:#c9bcff">${ui.memory}</div>
        <div><div class="card-title">Recent Memories</div><div class="card-title-sub">${s.memories.length} stored</div></div>
      </div>
      ${s.memories.slice(0, 4).map(m => `
        <div class="list-row">
          <div class="list-row-main">
            <div class="list-row-title" style="white-space:normal">${m.text}</div>
            <div class="list-row-sub">${cap(m.type)} · ${timeAgo(m.ts)}</div>
          </div>
        </div>`).join('')}
    </div>`;

  // --- Connected accounts ---
  const acctCard = `
    <div class="card" data-go="services" style="cursor:pointer">
      <div class="card-head">
        <div class="card-icon" style="background:rgba(47,230,168,0.14);color:var(--success)">${ui.link}</div>
        <div><div class="card-title">Connected Accounts</div><div class="card-title-sub">${connected.length} of ${SERVICES.length} connected</div></div>
      </div>
      ${connected.length ? `<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:4px">
        ${connected.map(c => `<div class="svc-ic" title="${c.name}" style="width:34px;height:34px;background:${c.tint}">${svcIcons[c.id] || ui.globe}</div>`).join('')}
      </div>` : `<div style="color:var(--text-faint);font-size:13px;padding:8px 0">No services connected. <span style="color:var(--brand-2)">Connect some →</span></div>`}
      <div style="margin-top:14px"><div class="stat-trend up">${ui.check} Secure OAuth (mock)</div></div>
    </div>`;

  // --- Purchase history ---
  const buyCard = `
    <div class="card" data-go="dashboard">
      <div class="card-head">
        <div class="card-icon" style="background:rgba(255,153,0,0.14);color:#ffb15c">${ui.cart}</div>
        <div><div class="card-title">Purchase History</div><div class="card-title-sub">${s.purchases.length} orders</div></div>
      </div>
      ${s.purchases.slice(0, 4).map(p => `
        <div class="list-row">
          <div class="product-thumb" style="width:32px;height:32px;font-size:16px;background:rgba(255,255,255,0.05)">${p.emoji}</div>
          <div class="list-row-main">
            <div class="list-row-title">${p.name}</div>
            <div class="list-row-sub">${p.status} · ${timeAgo(p.ts)}</div>
          </div>
          <div class="product-mini-price">$${p.price.toFixed(2)}</div>
        </div>`).join('')}
    </div>`;

  // --- Search history ---
  const searchCard = `
    <div class="card">
      <div class="card-head">
        <div class="card-icon" style="background:rgba(0,212,255,0.14);color:var(--brand-2)">${ui.search}</div>
        <div><div class="card-title">Search History</div><div class="card-title-sub">${s.searches.length} recent searches</div></div>
      </div>
      ${s.searches.slice(0, 5).map(q => `
        <div class="list-row">
          <div class="svc-ic" style="width:30px;height:30px">${ui.search}</div>
          <div class="list-row-main">
            <div class="list-row-title">${q.query}</div>
            <div class="list-row-sub">${timeAgo(q.ts)}</div>
          </div>
        </div>`).join('')}
    </div>`;

  return statCard + tasksCard + memCard + acctCard + buyCard + searchCard;
}

function stat(value, label, trend, delta) {
  return `<div>
    <div class="stat-value">${value}</div>
    <div class="stat-label">${label}</div>
    ${trend ? `<div class="stat-trend ${trend}">${ui.trend} ${delta}</div>` : ''}
  </div>`;
}
function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
