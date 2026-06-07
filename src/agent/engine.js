// Agent engine — orchestrates a mock task lifecycle.
// Drives state through the store so any subscribed view (chat task panel,
// dashboard active-tasks) reflects progress live.
//
// Lifecycle: queued → running steps → (optional approval gate) → done.
// All timing is simulated via setTimeout; nothing here hits a network.

import { store, uid } from '../state/store.js';
import { selectIntent } from './intents.js';
import { toast } from '../ui/components.js';
import { aiReady, streamChat } from '../api.js';

const sleep = ms => new Promise(r => setTimeout(r, ms));

// active resolver for an approval gate, keyed by task id
const approvalWaiters = new Map();

export function resolveApproval(taskId, approved) {
  const w = approvalWaiters.get(taskId);
  if (w) { approvalWaiters.delete(taskId); w(approved); }
}

// Public entry point. Routes to the REAL Claude agent when the backend is
// configured; otherwise runs the local scripted mock so the demo still works.
export async function runUserMessage(text) {
  if (aiReady()) return runRealAgent(text);
  return runMockAgent(text);
}

// ---- Real agent: streams steps + final answer from the backend ----
async function runRealAgent(text) {
  store.update(s => { s.messages.push({ id: uid('m'), role: 'user', ts: Date.now(), text: escapeText(text) }); });

  // recent history for context (strip HTML)
  const history = store.get().messages
    .filter(m => !m.typing && (m.role === 'user' || m.role === 'ai'))
    .slice(-9, -1)
    .map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', text: stripHtml(m.text) }));

  const typingId = uid('typing');
  store.update(s => { s.messages.push({ id: typingId, role: 'ai', typing: true, ts: Date.now() }); });

  const taskId = uid('task');
  const task = {
    id: taskId, title: 'Working on it…', service: null, intent: 'real',
    status: 'running', createdAt: Date.now(), steps: [], activeStep: 0,
    approval: null, product: null, query: null, result: null,
  };
  store.update(s => { s.tasks.unshift(task); });

  let gotMessage = false;

  const addStep = (label, meta) => store.update(s => {
    const t = s.tasks.find(x => x.id === taskId); if (!t) return;
    t.steps.forEach(st => { if (st.state === 'active') st.state = 'done'; });
    t.steps.push({ label, meta: meta || '', state: 'active' });
    t.activeStep = t.steps.length - 1;
  });
  const finishSteps = () => store.update(s => {
    const t = s.tasks.find(x => x.id === taskId); if (!t) return;
    t.steps.forEach(st => { if (st.state === 'active') st.state = 'done'; });
  });

  try {
    await streamChat(text, history, ev => {
      if (ev.type === 'step') {
        addStep(ev.label, ev.meta);
        store.update(s => { const t = s.tasks.find(x => x.id === taskId); if (t && t.title === 'Working on it…') t.title = ev.label.replace(/…$/, ''); });
      } else if (ev.type === 'tool_error') {
        addStep('⚠ ' + (ev.message || 'Tool error'), ev.tool);
      } else if (ev.type === 'message') {
        gotMessage = true;
        finishSteps();
        store.update(s => {
          s.messages = s.messages.filter(m => m.id !== typingId);
          s.messages.push({ id: uid('m'), role: 'ai', ts: Date.now(), text: renderMarkdown(ev.text), taskRef: taskId });
          const t = s.tasks.find(x => x.id === taskId);
          if (t) { t.status = 'done'; t.result = 'Completed.'; t.title = t.title === 'Working on it…' ? 'Done' : t.title; }
          s.stats.tasksRun += 1;
        });
      } else if (ev.type === 'error') {
        gotMessage = true;
        finishSteps();
        store.update(s => {
          s.messages = s.messages.filter(m => m.id !== typingId);
          s.messages.push({ id: uid('m'), role: 'ai', ts: Date.now(), text: '⚠ ' + escapeText(ev.message || 'Something went wrong.') });
          const t = s.tasks.find(x => x.id === taskId); if (t) { t.status = 'cancelled'; t.result = ev.message; }
        });
        toast({ type: 'error', title: 'Agent error', msg: ev.message || '' });
      }
    });
  } catch {
    /* network error handled below */
  }

  // safety net if stream ended without a message
  store.update(s => { s.messages = s.messages.filter(m => m.id !== typingId); });
  if (!gotMessage) {
    store.update(s => {
      s.messages.push({ id: uid('m'), role: 'ai', ts: Date.now(), text: 'The connection dropped before I finished. Please try again.' });
      const t = s.tasks.find(x => x.id === taskId); if (t) t.status = 'cancelled';
    });
  }
}

// Minimal, safe Markdown → HTML for the agent's replies (bold, code, bullets, line breaks).
function renderMarkdown(text) {
  let t = escapeText(text || '');
  t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  t = t.replace(/`([^`]+)`/g, '<code>$1</code>');
  // bullet lists
  const lines = t.split('\n');
  let out = '', inList = false;
  for (const ln of lines) {
    const m = ln.match(/^\s*[-*•]\s+(.*)/);
    if (m) { if (!inList) { out += '<ul>'; inList = true; } out += `<li>${m[1]}</li>`; }
    else { if (inList) { out += '</ul>'; inList = false; } out += ln.trim() ? `${ln}<br>` : ''; }
  }
  if (inList) out += '</ul>';
  return out.replace(/<br>\s*$/, '');
}

function stripHtml(s) { return String(s || '').replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim(); }

// ---- Mock agent (scripted demo, used when no AI key configured) ----
async function runMockAgent(text) {
  // 1) record the user message
  store.update(s => {
    s.messages.push({ id: uid('m'), role: 'user', ts: Date.now(), text: escapeText(text) });
  });

  // 2) show typing indicator
  const typingId = uid('typing');
  store.update(s => { s.messages.push({ id: typingId, role: 'ai', typing: true, ts: Date.now() }); });

  const intent = selectIntent(text);
  const plan = intent.build({ text });

  await sleep(650);

  // 3) create the task
  const taskId = uid('task');
  const task = {
    id: taskId,
    title: plan.title,
    service: plan.service,
    intent: intent.id,
    status: 'running',
    createdAt: Date.now(),
    steps: plan.steps.map((st, i) => ({ ...st, state: i === 0 ? 'active' : 'pending' })),
    activeStep: 0,
    approval: plan.approval ? { needed: true, resolved: null, ...plan.approval } : null,
    product: plan.product || null,
    query: plan.query || null,
    result: null,
  };

  // remove typing, post the AI's opening reply, attach the task
  store.update(s => {
    s.messages = s.messages.filter(m => m.id !== typingId);
    s.messages.push({ id: uid('m'), role: 'ai', ts: Date.now(), text: plan.reply(), taskRef: taskId });
    s.tasks.unshift(task);
  });

  // 4) run the steps
  await runSteps(taskId, plan);
}

async function runSteps(taskId, plan) {
  const steps = plan.steps;
  for (let i = 0; i < steps.length; i++) {
    // mark current active, previous done
    store.update(s => {
      const t = s.tasks.find(x => x.id === taskId);
      if (!t) return;
      t.steps.forEach((st, idx) => {
        if (idx < i) st.state = 'done';
        else if (idx === i) st.state = 'active';
        else st.state = 'pending';
      });
      t.activeStep = i;
    });

    await sleep(steps[i].ms);

    // approval gate?
    if (plan.approval && plan.approval.when === i) {
      const approved = await waitForApproval(taskId);
      finishStep(taskId, i);
      await completeTask(taskId, plan, approved);
      return;
    }

    finishStep(taskId, i);
  }

  await completeTask(taskId, plan, true);
}

function finishStep(taskId, i) {
  store.update(s => {
    const t = s.tasks.find(x => x.id === taskId);
    if (t) t.steps[i].state = 'done';
  });
}

function waitForApproval(taskId) {
  store.update(s => {
    const t = s.tasks.find(x => x.id === taskId);
    if (t) { t.status = 'awaiting-approval'; }
  });
  toast({ type: 'warn', title: 'Approval needed', msg: 'A purchase is waiting for your confirmation.' });
  return new Promise(resolve => { approvalWaiters.set(taskId, resolve); });
}

async function completeTask(taskId, plan, approved) {
  store.update(s => {
    const t = s.tasks.find(x => x.id === taskId);
    if (!t) return;
    t.status = approved ? 'done' : 'cancelled';
    if (t.approval) t.approval.resolved = approved;

    // task result block
    if (plan.approval) {
      t.result = approved ? plan.resultApproved() : plan.resultDeclined();
    } else {
      t.result = 'Completed successfully.';
    }
  });

  // side effects: write memories, history, stats
  applySideEffects(plan, approved);

  // final AI message (for approval flows we add a follow-up)
  if (plan.approval) {
    await sleep(500);
    store.update(s => {
      s.messages.push({
        id: uid('m'), role: 'ai', ts: Date.now(),
        text: approved ? plan.resultApproved() : plan.resultDeclined(),
      });
    });
  }

  toast(approved
    ? { type: 'success', title: 'Task complete', msg: plan.title }
    : { type: 'info', title: 'Task cancelled', msg: plan.title });
}

function applySideEffects(plan, approved) {
  store.update(s => {
    s.stats.tasksRun += 1;

    if (plan.query) {
      s.searches.unshift({ id: uid('s'), query: plan.query, ts: Date.now() });
      s.searches = s.searches.slice(0, 12);
    }

    if (plan.product && approved) {
      s.purchases.unshift({
        id: uid('p'), name: plan.product.name, price: plan.product.price,
        emoji: plan.product.emoji, status: 'Ordered', ts: Date.now(),
      });
      s.memories.unshift({
        id: uid('mem'), type: 'product',
        text: `Purchased ${plan.product.name} for $${plan.product.price.toFixed(2)}.`, ts: Date.now(),
      });
    }
  });
}

function escapeText(t) {
  return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
