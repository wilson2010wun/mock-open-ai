// Automations view — create & toggle "if this then that" style rules.
import { store, uid } from '../state/store.js';
import { ui, services as svcIcons } from '../ui/icons.js';
import { h, timeAgo, toast, openModal } from '../ui/components.js';
import { SERVICES, serviceById } from '../data/services.js';

const TEMPLATES = [
  { title: 'Price drop alert', rule: 'IF Amazon price of "<product>" < $<price> → notify me', service: 'amazon', icon: ui.cart },
  { title: 'Morning Gmail digest', rule: 'EVERY day at 7:30 AM → summarize unread Gmail', service: 'gmail', icon: ui.mail },
  { title: 'Track collectibles', rule: 'WATCH "<item>" → alert me on restock', service: 'amazon', icon: ui.star },
  { title: 'GitHub CI watch', rule: 'IF CI fails on <repo> → notify me', service: 'github', icon: ui.bolt },
  { title: 'Calendar summary', rule: 'EVERY morning → summarize today\'s schedule', service: 'calendar', icon: ui.calendar },
];

export function renderAutomations() {
  const root = h(`<div class="view">
    <div class="view-head">
      <div><div class="eyebrow">Hands-off</div><div class="view-title">Automations</div>
      <div class="view-sub">Rules that let Claw act on your behalf, automatically.</div></div>
      <button class="btn btn-primary" id="newAutoBtn">${ui.plus} New automation</button>
    </div>

    <div style="margin-bottom:26px">
      <div class="setting-group-title">Quick templates</div>
      <div style="display:flex;gap:10px;flex-wrap:wrap" id="tplRow"></div>
    </div>

    <div id="autoList" class="grid" style="gap:14px"></div>
  </div>`);

  const tplRow = root.querySelector('#tplRow');
  TEMPLATES.forEach((t, i) => {
    const chip = h(`<button class="sugg" style="display:flex;align-items:center;gap:8px">${t.icon} ${t.title}</button>`);
    chip.addEventListener('click', () => openEditor(t));
    tplRow.appendChild(chip);
  });

  root.querySelector('#newAutoBtn').addEventListener('click', () => openEditor());

  const list = root.querySelector('#autoList');
  function paint() {
    const autos = store.get().automations;
    if (!autos.length) {
      list.innerHTML = `<div class="card">${empty()}</div>`;
      return;
    }
    list.innerHTML = autos.map(autoCard).join('');
    list.querySelectorAll('[data-toggle]').forEach(t =>
      t.addEventListener('click', () => {
        store.update(s => {
          const a = s.automations.find(x => x.id === t.dataset.toggle);
          if (a) a.enabled = !a.enabled;
          s.stats.automationsActive = s.automations.filter(x => x.enabled).length;
        });
        const a = store.get().automations.find(x => x.id === t.dataset.toggle);
        toast({ type: a.enabled ? 'success' : 'info', title: a.enabled ? 'Automation enabled' : 'Automation paused', msg: a.title });
      }));
    list.querySelectorAll('[data-run]').forEach(b =>
      b.addEventListener('click', () => {
        const a = store.get().automations.find(x => x.id === b.dataset.run);
        b.innerHTML = `<span class="connecting-spin"></span> Running…`;
        setTimeout(() => {
          store.update(s => { const x = s.automations.find(y => y.id === b.dataset.run); if (x) { x.runs++; x.lastRun = Date.now(); } });
          toast({ type: 'success', title: 'Automation ran', msg: `${a.title} executed once.` });
        }, 1400);
      }));
    list.querySelectorAll('[data-del]').forEach(b =>
      b.addEventListener('click', () => {
        store.update(s => { s.automations = s.automations.filter(x => x.id !== b.dataset.del); });
        toast({ type: 'info', title: 'Automation deleted' });
      }));
  }
  const unsub = store.subscribe(paint);
  paint();
  root._cleanup = unsub;
  return root;
}

function autoCard(a) {
  const svc = a.service ? serviceById(a.service) : null;
  return `<div class="card auto-card">
    <div class="auto-ic" style="${svc ? `background:${svc.tint}` : ''}">${svc ? (svcIcons[svc.id] || ui.automation) : ui.automation}</div>
    <div class="auto-body">
      <div class="auto-title">${a.title} ${a.enabled ? '<span class="chip success" style="margin-left:6px">Active</span>' : '<span class="chip" style="margin-left:6px">Paused</span>'}</div>
      <div class="auto-rule">${a.rule}</div>
      <div class="auto-meta">Ran ${a.runs} times${a.lastRun ? ` · last ${timeAgo(a.lastRun)}` : ''}</div>
    </div>
    <div style="display:flex;align-items:center;gap:10px">
      <button class="btn btn-sm btn-ghost" data-run="${a.id}" title="Run now">${ui.bolt}</button>
      <button class="btn btn-sm btn-ghost" data-del="${a.id}" title="Delete">${ui.trash}</button>
      <div class="toggle ${a.enabled ? 'on' : ''}" data-toggle="${a.id}" role="switch"></div>
    </div>
  </div>`;
}

function empty() {
  return `<div class="empty-state">${ui.automation}<h3>No automations yet</h3><p>Create a rule like "If Amazon price drops below $100, notify me."</p></div>`;
}

function openEditor(tpl) {
  const connectableServices = SERVICES;
  const body = `
    <div class="field-wrap">
      <label class="field-label">Name</label>
      <input class="field" id="aTitle" value="${tpl?.title || ''}" placeholder="e.g. Price drop alert" />
    </div>
    <div class="field-wrap">
      <label class="field-label">Rule</label>
      <textarea class="field" id="aRule" rows="2" placeholder="IF Amazon price of 'X' < $100 → notify me">${tpl?.rule || ''}</textarea>
      <div style="font-size:11.5px;color:var(--text-faint)">Use plain language — Claw interprets the trigger and action.</div>
    </div>
    <div class="field-wrap">
      <label class="field-label">Primary service</label>
      <select class="field" id="aService">
        <option value="">None</option>
        ${connectableServices.map(s => `<option value="${s.id}" ${tpl?.service === s.id ? 'selected' : ''}>${s.name}</option>`).join('')}
      </select>
    </div>
    <div class="setting-row" style="border:none;padding-top:6px">
      <div class="setting-info"><div class="setting-name">Enable immediately</div></div>
      <div class="toggle on" id="aEnabled" role="switch"></div>
    </div>`;
  const footer = `<button class="btn btn-ghost" data-close-modal>Cancel</button><button class="btn btn-primary" data-save>${ui.check} Create automation</button>`;

  openModal({
    title: tpl ? 'New automation from template' : 'Create automation',
    sub: 'Claw runs this rule for you in the background.',
    body, footer,
    onMount: (el, close) => {
      el.querySelector('#aEnabled').addEventListener('click', e => e.currentTarget.classList.toggle('on'));
      el.querySelector('[data-close-modal]').addEventListener('click', close);
      el.querySelector('[data-save]').addEventListener('click', () => {
        const title = el.querySelector('#aTitle').value.trim() || 'Untitled automation';
        const rule = el.querySelector('#aRule').value.trim() || 'No rule defined';
        const service = el.querySelector('#aService').value || null;
        const enabled = el.querySelector('#aEnabled').classList.contains('on');
        store.update(s => {
          s.automations.unshift({ id: uid('auto'), title, rule, service, enabled, runs: 0, lastRun: null });
          s.stats.automationsActive = s.automations.filter(x => x.enabled).length;
        });
        toast({ type: 'success', title: 'Automation created', msg: title });
        close();
      });
    },
  });
}
