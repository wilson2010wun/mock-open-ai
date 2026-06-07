// Chat view — agent conversation + live task panel.
import { store } from '../state/store.js';
import { ui, services as svcIcons } from '../ui/icons.js';
import { h, clockTime } from '../ui/components.js';
import { runUserMessage, resolveApproval } from '../agent/engine.js';
import { SUGGESTIONS } from '../agent/intents.js';
import { serviceById } from '../data/services.js';

export function renderChat() {
  const root = h(`
    <div class="chat-wrap">
      <div class="chat-col">
        <div class="chat-topbar">
          <div class="agent-avatar">${ui.robot}</div>
          <div class="agent-info">
            <h2>Claw</h2>
            <div class="agent-status"><span class="blink"></span> Online · ready to act</div>
          </div>
          <div class="chat-topbar-actions">
            <button class="icon-btn" id="taskPanelToggle" title="Tasks" aria-label="Toggle task panel">${ui.list}</button>
          </div>
        </div>

        <div class="chat-scroll" id="chatScroll"></div>

        <div class="suggestions" id="suggestions"></div>

        <div class="composer">
          <div class="composer-box">
            <textarea id="composerInput" rows="1" placeholder="Ask Claw to do something… (e.g. 'Buy me a product')"></textarea>
            <div class="composer-actions">
              <button class="icon-btn mic-btn" id="micBtn" title="Voice" aria-label="Voice input">${ui.mic}</button>
              <button class="icon-btn send-btn" id="sendBtn" title="Send" aria-label="Send">${ui.send}</button>
            </div>
          </div>
        </div>
      </div>

      <aside class="task-panel" id="taskPanel">
        <div class="task-panel-head">
          <div class="eyebrow">Live agent</div>
          <h3>${ui.bolt} Task Activity</h3>
        </div>
        <div class="task-panel-scroll" id="taskPanelScroll"></div>
      </aside>
    </div>
  `);

  const scroll = root.querySelector('#chatScroll');
  const suggWrap = root.querySelector('#suggestions');
  const input = root.querySelector('#composerInput');
  const taskScroll = root.querySelector('#taskPanelScroll');
  const taskPanel = root.querySelector('#taskPanel');

  // suggestions
  for (const s of SUGGESTIONS) {
    const chip = h(`<button class="sugg">${s}</button>`);
    chip.addEventListener('click', () => { send(s); });
    suggWrap.appendChild(chip);
  }

  // auto-grow textarea
  input.addEventListener('input', () => {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 140) + 'px';
  });
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input.value); }
  });
  root.querySelector('#sendBtn').addEventListener('click', () => send(input.value));

  // mic (mock voice)
  const micBtn = root.querySelector('#micBtn');
  micBtn.addEventListener('click', () => {
    const on = micBtn.classList.toggle('recording');
    if (on) {
      setTimeout(() => {
        micBtn.classList.remove('recording');
        input.value = 'Summarize my calendar';
        input.dispatchEvent(new Event('input'));
        input.focus();
      }, 1600);
    }
  });

  // task panel toggle (mobile)
  root.querySelector('#taskPanelToggle').addEventListener('click', () => {
    taskPanel.classList.toggle('open');
  });

  function send(text) {
    text = (text || '').trim();
    if (!text) return;
    input.value = '';
    input.style.height = 'auto';
    suggWrap.style.display = 'none';
    runUserMessage(text);
    // open task panel on small screens so the user sees the action
    if (window.innerWidth <= 1100) taskPanel.classList.add('open');
  }

  // ---- live rendering on state change ----
  // Steps tick the store ~once per step; only repaint messages when they
  // actually change so bubbles don't replay their entrance animation each tick.
  let lastMsgSig = '';
  function renderMessages() {
    const msgs = store.get().messages;
    const sig = msgs.map(m => `${m.id}:${m.typing ? 't' : ''}`).join('|');
    if (sig === lastMsgSig) return;
    lastMsgSig = sig;
    scroll.innerHTML = msgs.map(renderMessage).join('');
    requestAnimationFrame(() => { scroll.scrollTop = scroll.scrollHeight; });
  }

  // Incremental task rendering: create each card once (so its entrance
  // animation plays once), then update its inner content on each step tick.
  const cardEls = new Map(); // taskId -> wrapper element
  function renderTasks() {
    const tasks = store.get().tasks.slice(0, 6);
    if (!tasks.length) {
      cardEls.clear();
      taskScroll.innerHTML = `<div class="task-empty">${ui.bolt}<div>No active tasks yet.<br>Ask Claw to do something to watch it work in real time.</div></div>`;
      return;
    }
    if (cardEls.size === 0) taskScroll.innerHTML = '';
    const ids = new Set(tasks.map(t => t.id));
    // remove stale cards
    for (const [id, el] of cardEls) if (!ids.has(id)) { el.remove(); cardEls.delete(id); }
    // upsert in order (newest first)
    tasks.forEach((t, i) => {
      let el = cardEls.get(t.id);
      if (!el) {
        el = h(`<div class="task-card-wrap">${renderTaskCard(t)}</div>`);
        cardEls.set(t.id, el);
        if (i === 0) taskScroll.prepend(el); else taskScroll.appendChild(el);
      } else {
        el.innerHTML = renderTaskCard(t);
      }
      // (re)wire approval buttons for this card
      const ap = el.querySelector('[data-approve]');
      if (ap) ap.addEventListener('click', () => resolveApproval(ap.dataset.approve, true));
      const dc = el.querySelector('[data-decline]');
      if (dc) dc.addEventListener('click', () => resolveApproval(dc.dataset.decline, false));
    });
  }

  const unsub = store.subscribe(() => { renderMessages(); renderTasks(); });
  renderMessages();
  renderTasks();

  // cleanup hook used by router
  root._cleanup = unsub;
  return root;
}

function renderMessage(m) {
  if (m.typing) {
    return `<div class="msg msg-ai"><div class="msg-av">${ui.robot}</div>
      <div><div class="bubble"><div class="typing"><span></span><span></span><span></span></div></div></div></div>`;
  }
  if (m.role === 'user') {
    return `<div class="msg msg-user"><div class="msg-av">W</div>
      <div><div class="bubble">${m.text}</div><div class="msg-time" style="text-align:right">${clockTime(m.ts)}</div></div></div>`;
  }
  return `<div class="msg msg-ai"><div class="msg-av">${ui.robot}</div>
    <div><div class="bubble">${m.text}</div><div class="msg-time">${clockTime(m.ts)}</div></div></div>`;
}

function renderTaskCard(t) {
  const running = t.status === 'running' || t.status === 'awaiting-approval';
  const svc = t.service ? serviceById(t.service) : null;
  const svcBadge = svc
    ? `<div class="svc-ic" style="background:${svc.tint}">${svcIcons[svc.id] || ui.globe}</div>`
    : `<div class="svc-ic">${ui.sparkles}</div>`;

  const stepsHtml = t.steps.map(st => `
    <div class="step ${st.state}">
      <div class="step-marker">
        <div class="step-dot">${st.state === 'done' ? ui.check : ''}</div>
        <div class="step-line"></div>
      </div>
      <div class="step-body">
        <div class="step-label">${st.label}</div>
        ${st.meta ? `<div class="step-meta">${st.meta}</div>` : ''}
      </div>
    </div>`).join('');

  // approval block
  let extra = '';
  if (t.status === 'awaiting-approval' && t.approval) {
    const p = t.approval.product;
    extra = `
      <div class="task-approval">
        <p>${ui.warn} ${t.approval.prompt}</p>
        ${p ? `<div class="product-mini">
          <div class="product-thumb" style="background:rgba(255,153,0,0.14)">${p.emoji}</div>
          <div><div class="product-mini-name">${p.name}</div><div class="step-meta">★ ${p.rating}</div></div>
          <div class="product-mini-price">$${p.price.toFixed(2)}</div>
        </div>` : ''}
        <div class="task-approval-btns">
          <button class="btn btn-success btn-sm" data-approve="${t.id}">${ui.check} Approve</button>
          <button class="btn btn-sm" data-decline="${t.id}">Decline</button>
        </div>
      </div>`;
  } else if (t.result && (t.status === 'done' || t.status === 'cancelled')) {
    const ok = t.status === 'done';
    extra = `<div class="task-result" style="${ok ? '' : 'background:rgba(255,93,108,0.07);border-color:rgba(255,93,108,0.22)'}">
      <div class="task-result-title" style="${ok ? '' : 'color:var(--danger)'}">${ok ? ui.check + ' Done' : ui.close + ' Cancelled'}</div>
      <div style="color:var(--text-dim)">${stripTags(t.result)}</div>
    </div>`;
  }

  const statusChip = {
    'running': '<span class="chip brand">Running</span>',
    'awaiting-approval': '<span class="chip warn">Awaiting approval</span>',
    'done': '<span class="chip success">Done</span>',
    'cancelled': '<span class="chip danger">Cancelled</span>',
  }[t.status] || '';

  return `
    <div class="task-card ${running ? 'active' : ''}">
      <div class="task-card-head">
        ${svcBadge}
        <div class="task-card-title">${t.title}</div>
        ${running ? '<div class="task-spinner"></div>' : ''}
      </div>
      <div style="margin-bottom:10px">${statusChip}</div>
      <div class="steps">${stepsHtml}</div>
      ${extra}
    </div>`;
}

function stripTags(s) { return s.replace(/<[^>]+>/g, m => (m === '<br>' || m === '<br/>' ? ' ' : '')); }
