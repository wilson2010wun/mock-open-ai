// Memory view — what the agent remembers, grouped by type.
import { store, uid } from '../state/store.js';
import { ui, services as svcIcons } from '../ui/icons.js';
import { h, timeAgo, toast, openModal } from '../ui/components.js';
import { SERVICES } from '../data/services.js';

const GROUPS = [
  { type: 'preference', title: 'Preferences', icon: ui.star, tint: 'rgba(255,184,77,0.14)' },
  { type: 'product', title: 'Favorite Products', icon: ui.cart, tint: 'rgba(255,153,0,0.14)' },
  { type: 'conversation', title: 'Recent Conversations', icon: ui.chat, tint: 'rgba(0,212,255,0.14)' },
  { type: 'service', title: 'Frequently Used Services', icon: ui.link, tint: 'rgba(47,230,168,0.14)' },
];

export function renderMemory() {
  const root = h(`<div class="view">
    <div class="view-head">
      <div><div class="eyebrow">Knowledge</div><div class="view-title">Memory</div>
      <div class="view-sub">What Claw remembers to personalize its help. You're always in control.</div></div>
      <div style="display:flex;gap:8px">
        <button class="btn" id="addMemBtn">${ui.plus} Add memory</button>
        <button class="btn btn-danger" id="clearMemBtn">${ui.trash} Clear all</button>
      </div>
    </div>
    <div id="memGrid" class="grid mem-grid"></div>
  </div>`);

  const grid = root.querySelector('#memGrid');

  root.querySelector('#addMemBtn').addEventListener('click', addMemory);
  root.querySelector('#clearMemBtn').addEventListener('click', () => {
    if (!store.get().memories.length) return;
    store.update(s => { s.memories = []; });
    toast({ type: 'info', title: 'Memory cleared', msg: 'All stored memories removed.' });
  });

  function paint() {
    const mems = store.get().memories;
    if (!mems.length) {
      grid.className = '';
      grid.innerHTML = `<div class="card">${emptyMem()}</div>`;
      return;
    }
    grid.className = 'grid mem-grid';
    grid.innerHTML = GROUPS.map(g => {
      const items = mems.filter(m => m.type === g.type);
      return `
        <div class="card">
          <div class="card-head">
            <div class="card-icon" style="background:${g.tint}">${g.icon}</div>
            <div><div class="card-title">${g.title}</div><div class="card-title-sub">${items.length} item${items.length === 1 ? '' : 's'}</div></div>
          </div>
          ${items.length ? items.map(memRow).join('') : `<div style="color:var(--text-faint);font-size:13px;padding:6px 0">Nothing yet.</div>`}
        </div>`;
    }).join('');
    grid.querySelectorAll('[data-del]').forEach(b =>
      b.addEventListener('click', () => {
        store.update(s => { s.memories = s.memories.filter(m => m.id !== b.dataset.del); });
        toast({ type: 'info', title: 'Memory removed' });
      }));
  }

  const unsub = store.subscribe(paint);
  paint();
  root._cleanup = unsub;
  return root;
}

function memRow(m) {
  return `<div class="mem-item">
    <div class="mem-ic">${ui.sparkles}</div>
    <div class="mem-body"><div class="mem-text">${m.text}</div><div class="mem-time">${timeAgo(m.ts)}</div></div>
    <div class="mem-del" data-del="${m.id}" title="Forget">${ui.trash}</div>
  </div>`;
}

function emptyMem() {
  return `<div class="empty-state">${ui.memory}<h3>No memories yet</h3><p>Claw will remember preferences, favorites and context as you interact.</p></div>`;
}

function addMemory() {
  const body = `
    <div class="field-wrap">
      <label class="field-label">Type</label>
      <select class="field" id="memType">
        ${GROUPS.map(g => `<option value="${g.type}">${g.title}</option>`).join('')}
      </select>
    </div>
    <div class="field-wrap">
      <label class="field-label">What should Claw remember?</label>
      <textarea class="field" id="memText" rows="3" placeholder="e.g. Prefers vegetarian restaurants"></textarea>
    </div>`;
  const footer = `<button class="btn btn-ghost" data-close-modal>Cancel</button><button class="btn btn-primary" data-add>${ui.plus} Save memory</button>`;
  openModal({
    title: 'Add a memory', sub: 'Teach Claw something about you.', body, footer,
    onMount: (el, close) => {
      el.querySelector('[data-close-modal]').addEventListener('click', close);
      el.querySelector('[data-add]').addEventListener('click', () => {
        const text = el.querySelector('#memText').value.trim();
        const type = el.querySelector('#memType').value;
        if (!text) return;
        store.update(s => { s.memories.unshift({ id: uid('mem'), type, text, ts: Date.now() }); });
        toast({ type: 'success', title: 'Memory saved' });
        close();
      });
    },
  });
}
