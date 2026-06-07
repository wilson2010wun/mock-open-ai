// The browser agent — a real Chrome the AI drives. Two backends:
//   • CLOUD (Browserbase): used when configured. Per-user persistent Context so
//     each user's logins (Google, Uber Eats, …) are saved and isolated. A Live
//     View URL lets the user sign in once. Works on a published website.
//   • LOCAL (Playwright): fallback for running on your own machine (free).
//
// Login is human-in-the-loop (you sign in via the live view / window — no stored
// passwords required). Final "Place order / Buy now" clicks are blocked here so
// purchases only go through the cap-gated path.

import { chromium } from 'playwright';
import { join } from 'node:path';
import { rmSync } from 'node:fs';
import { config } from '../config.js';
import { browserbase } from './browserbase.js';
import { store } from '../store.js';

const PROFILE_DIR = join(config.root, 'data', 'browser-profile');
const PURCHASE_GUARD = /\b(place (your )?order|buy now|pay now|complete (purchase|order)|submit (order|payment)|confirm (and )?pay)\b/i;

// One browser session per user (keyed by userId).
const sessions = new Map();

async function openCloud(userId) {
  // Reuse the user's persistent Context (their saved logins) or create one.
  let contextId = store.getProvider(userId, 'browserbase')?.contextId;
  if (!contextId) {
    contextId = (await browserbase.createContext()).id;
    store.setProvider(userId, 'browserbase', { contextId });
  }
  const sess = await browserbase.createSession(contextId);
  const browser = await chromium.connectOverCDP(sess.connectUrl);
  const context = browser.contexts()[0] || (await browser.newContext());
  const page = context.pages()[0] || (await context.newPage());
  page.setDefaultTimeout(30000);
  let liveViewUrl = null;
  try { liveViewUrl = (await browserbase.debug(sess.id)).debuggerFullscreenUrl; } catch {}
  return { mode: 'cloud', browser, context, page, sessionId: sess.id, liveViewUrl };
}

// Remove Chromium's profile lock files so a leftover/zombie instance from a
// previous run doesn't block a new launch ("profile already in use").
function clearProfileLocks() {
  for (const f of ['SingletonLock', 'SingletonSocket', 'SingletonCookie', 'lockfile']) {
    try { rmSync(join(PROFILE_DIR, f), { force: true }); } catch {}
  }
}

async function openLocal() {
  const opts = {
    headless: config.browser.headless,
    viewport: { width: 1280, height: 860 },
    args: ['--disable-blink-features=AutomationControlled'],
  };
  clearProfileLocks();
  let context;
  try {
    context = await chromium.launchPersistentContext(PROFILE_DIR, opts);
  } catch (e) {
    // Stale lock — clear it and retry once.
    clearProfileLocks();
    context = await chromium.launchPersistentContext(PROFILE_DIR, opts);
  }
  const page = context.pages()[0] || (await context.newPage());
  page.setDefaultTimeout(20000);
  return { mode: 'local', context, page };
}

async function sessionFor(userId) {
  const existing = sessions.get(userId);
  if (existing) {
    try { if (existing.page && !existing.page.isClosed()) return existing; } catch {}
  }
  const s = browserbase.configured ? await openCloud(userId) : await openLocal();
  sessions.set(userId, s);
  return s;
}
const pageFor = async userId => (await sessionFor(userId)).page;

async function snapshot(page) {
  const data = await page.evaluate(() => {
    document.querySelectorAll('[data-oc-id]').forEach(el => el.removeAttribute('data-oc-id'));
    const sel = 'a,button,input,select,textarea,[role=button],[role=link],[role=tab],[onclick]';
    const out = []; let i = 0;
    for (const el of document.querySelectorAll(sel)) {
      const r = el.getBoundingClientRect();
      if (!(r.width > 2 && r.height > 2 && el.offsetParent !== null && getComputedStyle(el).visibility !== 'hidden')) continue;
      if (i >= 70) break;
      el.setAttribute('data-oc-id', String(i));
      const label = (el.getAttribute('aria-label') || el.getAttribute('placeholder') || el.value || el.innerText || el.getAttribute('title') || '').replace(/\s+/g, ' ').trim().slice(0, 90);
      out.push({ id: i, tag: el.tagName.toLowerCase(), type: el.getAttribute('type') || '', label });
      i++;
    }
    const text = (document.body.innerText || '').replace(/\s+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 2600);
    return { url: location.href, title: document.title, elements: out, text };
  });
  return data;
}

export const browser = {
  async status(userId) {
    const s = sessions.get(userId);
    if (!s || !s.page) return { launched: false, cloud: browserbase.configured };
    let url = '', title = '';
    try { url = s.page.url(); title = await s.page.title(); } catch {}
    return { launched: true, cloud: s.mode === 'cloud', url, title, liveViewUrl: s.liveViewUrl || null };
  },

  // Returns the live-view URL (creating the session if needed) so the UI can
  // embed it for the user to sign into sites.
  async liveView(userId) {
    const s = await sessionFor(userId);
    return s.liveViewUrl || null;
  },

  async navigate(userId, url) {
    const page = await pageFor(userId);
    if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
    try {
      // 'commit' is the most tolerant — fires as soon as navigation starts, so
      // heavy/slow sites don't time out on about:blank.
      await page.goto(url, { waitUntil: 'commit', timeout: 45000 });
      await page.waitForLoadState('domcontentloaded', { timeout: 15000 }).catch(() => {});
    } catch (e) {
      const landed = (() => { try { return page.url(); } catch { return 'about:blank'; } })();
      console.error(`[browser.navigate] ${url} -> ${landed} | ${String(e?.message || e).slice(0, 300)}`);
      if (!landed || landed === 'about:blank') {
        return { error: `Could not load ${url}: ${String(e?.message || e).slice(0, 220)}` };
      }
    }
    console.error(`[browser.navigate] OK ${url} -> ${page.url()}`);
    await page.waitForTimeout(1000);
    return snapshot(page);
  },

  async read(userId) { return snapshot(await pageFor(userId)); },

  async click(userId, id) {
    const page = await pageFor(userId);
    const loc = page.locator(`[data-oc-id="${id}"]`);
    if (!(await loc.count())) return { error: `No element #${id}. Call browser_read to refresh the page view.` };
    const label = ((await loc.first().innerText().catch(() => '')) || '').trim();
    if (PURCHASE_GUARD.test(label)) {
      return { blocked: true, message: `BLOCKED a purchase button ("${label.slice(0, 40)}"). Use browser_place_order so the spending cap applies — never click the final buy button directly.` };
    }
    await loc.first().scrollIntoViewIfNeeded().catch(() => {});
    await loc.first().click({ timeout: 15000 }).catch(async () => { await loc.first().click({ force: true }); });
    await page.waitForLoadState('domcontentloaded').catch(() => {});
    await page.waitForTimeout(1200);
    return snapshot(page);
  },

  async type(userId, id, text, submit) {
    const page = await pageFor(userId);
    const loc = page.locator(`[data-oc-id="${id}"]`);
    if (!(await loc.count())) return { error: `No element #${id}. Call browser_read first.` };
    await loc.first().click({ timeout: 10000 }).catch(() => {});
    await loc.first().fill(String(text)).catch(async () => { await loc.first().type(String(text)); });
    if (submit) { await page.keyboard.press('Enter'); await page.waitForLoadState('domcontentloaded').catch(() => {}); await page.waitForTimeout(1200); }
    return snapshot(page);
  },

  // Optional auto-login from a saved credential (most sites are better done by
  // the user via the live view; this helps simple username/password forms).
  async loginWithStored(userId, cred) {
    const page = await pageFor(userId);
    if (cred.loginUrl) await this.navigate(userId, cred.loginUrl);
    try {
      const user = page.locator('input[type=email], input[name*="email" i], input[name*="user" i], input[autocomplete="username"]').first();
      if (await user.count()) await user.fill(cred.username);
      let pass = page.locator('input[type=password]').first();
      if (!(await pass.count())) {
        const cont = page.locator('button:has-text("Continue"), button:has-text("Next"), input[type=submit]').first();
        if (await cont.count()) { await cont.click().catch(() => {}); await page.waitForTimeout(1500); }
        pass = page.locator('input[type=password]').first();
      }
      if (await pass.count()) {
        await pass.fill(cred.password);
        const submit = page.locator('button[type=submit], button:has-text("Sign in"), button:has-text("Log in")').first();
        if (await submit.count()) await submit.click().catch(() => {}); else await page.keyboard.press('Enter');
        await page.waitForTimeout(2500);
      }
    } catch {}
    const snap = await snapshot(page);
    return { ...snap, note: 'If a verification code or CAPTCHA is showing, ask the user to complete it in the browser live view, then continue.' };
  },

  async findOrderTotal(userId) {
    const page = await pageFor(userId);
    return page.evaluate(() => {
      const text = document.body.innerText || '';
      const re = /(order total|grand total|total)\s*[:\-]?\s*\$\s?([0-9][0-9,]*\.?[0-9]{0,2})/gi;
      let m, best = null;
      while ((m = re.exec(text))) { const v = parseFloat(m[2].replace(/,/g, '')); if (!isNaN(v)) best = best == null ? v : Math.max(best, v); }
      return best;
    });
  },

  async placeOrder(userId, { cap, autonomous, claimedTotal }) {
    const page = await pageFor(userId);
    const detected = await this.findOrderTotal(userId);
    const total = Math.max(detected ?? 0, Number(claimedTotal) || 0) || detected || claimedTotal || null;
    const btn = page.locator('[data-oc-id]').filter({ hasText: PURCHASE_GUARD }).first();
    if (!(await btn.count())) return { error: 'No place-order button found. Navigate to the final review/checkout page first, then browser_read.' };
    if (!autonomous) return { needsApproval: true, total, message: 'Autonomous buying is off. Ask the user to review and place the order themselves.' };
    if (total == null) return { needsApproval: true, total: null, message: "Couldn't read the order total, so I won't auto-place. Ask the user to confirm." };
    if (total > cap) return { needsApproval: true, total, cap, message: `Order total $${total.toFixed(2)} is over the $${cap} auto-buy cap. Ask the user to approve.` };
    await btn.scrollIntoViewIfNeeded().catch(() => {});
    await btn.click({ timeout: 15000 }).catch(async () => { await btn.click({ force: true }); });
    await page.waitForLoadState('domcontentloaded').catch(() => {});
    await page.waitForTimeout(2000);
    const snap = await snapshot(page);
    return { placed: true, total, confirmation: snap.text.slice(0, 600) };
  },

  async close(userId) {
    const s = sessions.get(userId);
    if (!s) return;
    sessions.delete(userId);
    try { await s.browser?.close?.(); } catch {}
    try { await s.context?.close?.(); } catch {}
    if (s.mode === 'cloud' && s.sessionId) { try { await browserbase.endSession(s.sessionId); } catch {} }
  },
};
