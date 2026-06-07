// Reusable UI primitives: toasts, modals, and small render helpers.
import { ui } from './icons.js';

// ---------- DOM helper ----------
export function h(html) {
  const tpl = document.createElement('template');
  tpl.innerHTML = html.trim();
  return tpl.content.firstElementChild;
}

// ---------- time formatting ----------
export function timeAgo(ts) {
  const diff = Math.max(0, Date.now() - ts);
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const hrs = Math.floor(m / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const d = Math.floor(hrs / 24);
  return `${d}d ago`;
}
export function clockTime(ts) {
  const d = new Date(ts);
  let h = d.getHours();
  const m = d.getMinutes().toString().padStart(2, '0');
  const ap = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${m} ${ap}`;
}

// ---------- Toasts ----------
const ICONS = { success: ui.check, info: ui.info, warn: ui.warn, error: ui.warn };
export function toast({ type = 'info', title = '', msg = '', timeout = 3800 } = {}) {
  const stack = document.getElementById('toasts');
  if (!stack) return;
  const el = h(`
    <div class="toast ${type}">
      <div class="toast-ic">${ICONS[type] || ui.info}</div>
      <div class="toast-body">
        <div class="toast-title">${title}</div>
        ${msg ? `<div class="toast-msg">${msg}</div>` : ''}
      </div>
    </div>`);
  stack.appendChild(el);
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 320);
  }, timeout);
}

// ---------- Modal ----------
export function openModal({ title = '', sub = '', body = '', footer = '', onMount } = {}) {
  const root = document.getElementById('modal-root');
  const backdrop = h(`
    <div class="modal-backdrop">
      <div class="modal" role="dialog" aria-modal="true">
        <div class="modal-head">
          <div>
            <div class="modal-title">${title}</div>
            ${sub ? `<div class="modal-sub">${sub}</div>` : ''}
          </div>
          <div class="modal-close" data-close>${ui.close}</div>
        </div>
        <div class="modal-body">${body}</div>
        ${footer ? `<div class="modal-foot">${footer}</div>` : ''}
      </div>
    </div>`);
  const close = () => { backdrop.remove(); };
  backdrop.addEventListener('click', e => { if (e.target === backdrop) close(); });
  backdrop.querySelector('[data-close]').addEventListener('click', close);
  document.addEventListener('keydown', function esc(e) {
    if (e.key === 'Escape') { close(); document.removeEventListener('keydown', esc); }
  });
  root.appendChild(backdrop);
  if (onMount) onMount(backdrop, close);
  return { el: backdrop, close };
}

// ---------- Empty state ----------
export function emptyState(iconSvg, title, sub) {
  return `<div class="empty-state">${iconSvg}<h3>${title}</h3><p>${sub || ''}</p></div>`;
}

// ---------- Toggle ----------
export function toggle(on, attrs = '') {
  return `<div class="toggle ${on ? 'on' : ''}" role="switch" aria-checked="${on}" ${attrs}></div>`;
}
