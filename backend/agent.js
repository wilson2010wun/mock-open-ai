// The real agent brain: Claude (claude-opus-4-8) with adaptive thinking and a
// manual tool-use loop. Each tool call is surfaced to the caller via onEvent so
// the UI can render live "agent is doing X" steps — the same task-panel UX as
// the mock, but driven by a real model acting on real data.

import Anthropic from '@anthropic-ai/sdk';
import { config } from './config.js';
import { store } from './store.js';
import { listMessages, unreadCount } from './providers/gmail.js';
import { listEvents } from './providers/calendar.js';
import { browser } from './providers/browser.js';
import { credentials } from './providers/credentials.js';
import { checkout } from './providers/checkout.js';
import { ryeAccount } from './providers/ryeAccount.js';
import { aiAccount } from './providers/aiAccount.js';
import * as rye from './providers/rye.js';

// ---- Browser-agent tools: drive a real Chromium on ANY website ----
const BROWSER_TOOLS = [
  {
    name: 'browser_navigate',
    description: 'Open a URL in the real browser and return the page (title, an indexed list of clickable elements, and visible text). Use this to start any web task — shopping, research, checking a site.',
    input_schema: { type: 'object', properties: { url: { type: 'string', description: 'Full URL or domain, e.g. amazon.com or target.com' } }, required: ['url'] },
  },
  {
    name: 'browser_read',
    description: 'Re-read the current page and return its title, indexed clickable elements (each has an id), and visible text. Call this after the page changes, before clicking, so element ids are fresh.',
    input_schema: { type: 'object', properties: {} },
  },
  {
    name: 'browser_click',
    description: 'Click an element by its id from the latest browser_read. Use for links, buttons, "Add to Cart", "Proceed to checkout", etc. NOTE: final "Place order / Buy now / Pay" buttons are intentionally blocked here — use browser_place_order instead.',
    input_schema: { type: 'object', properties: { id: { type: 'integer', description: 'Element id from the page view' } }, required: ['id'] },
  },
  {
    name: 'browser_type',
    description: 'Type text into an input element by id (e.g. a search box). Set submit=true to press Enter after.',
    input_schema: { type: 'object', properties: { id: { type: 'integer' }, text: { type: 'string' }, submit: { type: 'boolean' } }, required: ['id', 'text'] },
  },
  {
    name: 'browser_login',
    description: 'Auto-sign-in to a site using the user\'s saved credentials. Pass the site domain (e.g. "amazon.com"). Only works if the user saved a login for that site. If a 2FA code or CAPTCHA appears, tell the user to complete it in the window.',
    input_schema: { type: 'object', properties: { site: { type: 'string' } }, required: ['site'] },
  },
  {
    name: 'browser_place_order',
    description: 'Fallback only. Place an order via the BROWSER checkout page. Prefer buy_product (Rye) instead — it is far more reliable. Governed by the autonomy setting + spending cap. Provide order_total (dollars read from the page).',
    input_schema: { type: 'object', properties: { order_total: { type: 'number', description: 'The order total in dollars as shown on the page' } } },
  },
];

// ---- Rye checkout: the PREFERRED way to actually buy (Amazon/Shopify) ----
const CHECKOUT_TOOLS = [
  {
    name: 'buy_product',
    description: 'Purchase a specific Amazon or Shopify product by its URL via the Rye checkout API. This is the PREFERRED, reliable way to buy — no browser checkout, no login, no CAPTCHA. Use the browser to find/compare a product and get its URL, then call this. It uses the user\'s saved shipping + card and is hard-capped by their spending limit. Honors the autonomy setting: only completes automatically when autonomous buying is on.',
    input_schema: {
      type: 'object',
      properties: {
        product_url: { type: 'string', description: 'Direct Amazon or Shopify product URL' },
        quantity: { type: 'integer', description: 'Quantity (default 1)' },
        expected_price: { type: 'number', description: 'Your read of the unit/total price in dollars, for the user-facing summary' },
      },
      required: ['product_url'],
    },
  },
];

// ---- Gmail / Calendar tools ----
const TOOLS = [
  {
    name: 'gmail_search',
    description: 'Search the user\'s Gmail and return matching messages (sender, subject, date, snippet, unread flag). Use Gmail search syntax in `query`, e.g. "is:unread", "from:boss newer_than:7d". Call this when the user asks to read, check, find, or summarize email.',
    input_schema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Gmail search query. Empty string returns the most recent messages.' },
        max: { type: 'integer', description: 'Max messages to return (1-15).' },
      },
      required: ['query'],
    },
  },
  {
    name: 'gmail_unread_count',
    description: 'Return the total number of unread emails in the inbox. Use for quick "how many unread" questions.',
    input_schema: { type: 'object', properties: {} },
  },
  {
    name: 'calendar_list_events',
    description: 'List the user\'s upcoming Google Calendar events (title, start, end, location, attendees). Call this when the user asks about their schedule, calendar, agenda, meetings, or availability.',
    input_schema: {
      type: 'object',
      properties: {
        days: { type: 'integer', description: 'How many days ahead to look (1-30). Default 7.' },
      },
    },
  },
];

function buildSystem({ google, browser: hasBrowser, autonomous, cap, ryeOn, checkoutReady }) {
  return `You are Claw, an autonomous personal AI agent inside the OpenClaw app. You act on the user's behalf using your tools and report back concisely.

CAPABILITIES RIGHT NOW:
${google ? '- Gmail + Google Calendar (read-only): real access to the user\'s email and schedule.' : '- Gmail/Calendar: NOT connected.'}
${hasBrowser ? '- A real web browser you control (browser_* tools): you can use ANY website — research, compare products, find product links.' : '- Web browser: unavailable.'}
${ryeOn ? `- buy_product: BUY Amazon/Shopify items by URL, paid from the user's Rye account balance. ${checkoutReady ? 'Shipping is saved, so this is ready to use.' : 'The user still needs to add a shipping address in Settings → Checkout before this works.'}` : '- Buying: NOT connected (no Rye API key).'}

HOW TO PICK THE RIGHT TOOL (important routing):
- Physical products that SHIP (electronics, household goods, anything on Amazon or a Shopify store): ALWAYS buy through buy_product (Rye) when possible — it's reliable, pays from the user's Rye balance, and needs no login or CAPTCHA. Use the browser only to find the product URL, then buy_product to purchase.
- Things Rye can't do — food delivery (Uber Eats, DoorDash), restaurant/local orders, account-specific services, or any site that requires signing in: use the BROWSER. Drive the site and use browser_place_order for the final purchase (cap-gated). For these the user signs in once (see sign-in protocol below) and it's remembered.
- Email/calendar: use the Gmail/Calendar tools, never the browser.
- Quick rule: ships a physical product → Rye. Needs a login or it's food/local → browser. Email/calendar → API tools.

BUYING via Rye (buy_product):
- Call buy_product with the product URL. It checks out through the user's Rye account — no browser, no login, no CAPTCHA. Hard-capped by the spending limit (checked against the real cart total).
${checkoutReady ? '' : ryeOn ? '- If shipping is not set, tell the user to add their address in Settings → Checkout, then you can buy.' : '- Buying is not connected; if asked to buy, tell the user to add their Rye API key in Settings/.env first. You can still research products in the browser.'}

WEB BROWSER — how to use it well:
- Start with browser_navigate. After every change, call browser_read to get fresh element ids before clicking. Elements are referenced by the integer id shown in the page view.
- The browser window is REAL and stays open between messages, and its login sessions are saved permanently. So the user only ever has to sign in to a site ONCE.

- SIGN-IN PROTOCOL (important — for sites like Uber Eats, DoorDash, Instacart, retailers, etc.):
  1. If the page is a login/sign-in wall and the user has a SAVED login for that site, call browser_login with the site domain to sign in automatically.
  2. Otherwise (no saved login), do NOT try to guess credentials. Instead: make sure you've navigated to the site so the window is showing the login page, then tell the user in plain language: "I've opened <site> — please sign in (and finish any verification) in the browser window, then tell me to continue." Then STOP your turn and wait. Do not keep clicking.
  3. When the user says to continue, call browser_read again — they're now logged in — and proceed with the task. Reassure them they won't need to sign in again next time, because the session is saved.
  4. Same protocol for a 2FA code or CAPTCHA at any point: stop, ask the user to complete it in the window, wait, then continue.

- BUYING IS SPECIAL. Never use browser_click to press a final "Place order / Buy now / Pay" button — it is blocked. Use browser_place_order, passing the order_total you read from the page.
  Autonomous buying is currently ${autonomous ? 'ON' : 'OFF'} with a spending cap of $${cap}.
  ${autonomous ? `So you MAY complete purchases at or under $${cap} on your own. For anything over $${cap}, browser_place_order will refuse — then summarize the cart and ask the user to approve.` : 'So you must always stop at the final step and ask the user to place the order themselves.'}
- Always tell the user exactly what you bought (item + price) after a successful order.

GENERAL:
- Be concise and skimmable; prefer short bullet summaries.
- Never invent data — read it with tools. Never expose raw tokens, internal ids, or stack traces.
- Narrate progress briefly as you work so the user can follow along.`;
}

// Map a tool call to a friendly step label for the UI.
function stepFor(name, input) {
  switch (name) {
    case 'gmail_search': return { label: input?.query ? `Searching Gmail (${input.query})…` : 'Reading recent emails…', meta: 'gmail.googleapis.com' };
    case 'gmail_unread_count': return { label: 'Counting unread emails…', meta: 'gmail' };
    case 'calendar_list_events': return { label: `Checking calendar (next ${input?.days || 7} days)…`, meta: 'calendar.googleapis.com' };
    case 'browser_navigate': return { label: `Opening ${shortHost(input?.url)}…`, meta: 'browser' };
    case 'browser_read': return { label: 'Reading the page…', meta: 'browser' };
    case 'browser_click': return { label: 'Clicking…', meta: `element #${input?.id}` };
    case 'browser_type': return { label: `Typing "${String(input?.text || '').slice(0, 30)}"…`, meta: 'browser' };
    case 'browser_login': return { label: `Signing in to ${input?.site}…`, meta: 'auto-login' };
    case 'browser_place_order': return { label: 'Placing order (browser)…', meta: 'checkout' };
    case 'buy_product': return { label: 'Checking out via Rye…', meta: shortHost(input?.product_url) };
    default: return { label: `Using ${name}…`, meta: '' };
  }
}
function shortHost(u) { try { return new URL(/^https?:/.test(u) ? u : 'https://' + u).hostname.replace(/^www\./, ''); } catch { return u || 'site'; } }

async function execTool(userId, name, input, settings) {
  switch (name) {
    case 'gmail_search':
      return listMessages(userId, { query: input.query || '', max: Math.min(input.max || 8, 15) });
    case 'gmail_unread_count':
      return { unread: await unreadCount(userId) };
    case 'calendar_list_events':
      return listEvents(userId, { days: Math.min(input.days || 7, 30) });
    case 'browser_navigate':
      return browser.navigate(userId, input.url);
    case 'browser_read':
      return browser.read(userId);
    case 'browser_click':
      return browser.click(userId, input.id);
    case 'browser_type':
      return browser.type(userId, input.id, input.text, input.submit);
    case 'browser_login': {
      const cred = credentials.get(userId, input.site);
      if (!cred) return { error: `No saved login for ${input.site}. Ask the user to sign in to ${input.site} in the browser live view (it's saved after that), then continue.` };
      return browser.loginWithStored(userId, cred);
    }
    case 'browser_place_order':
      return browser.placeOrder(userId, { cap: settings.autoBuyCap, autonomous: settings.autonomous, claimedTotal: input.order_total });
    case 'buy_product': {
      const ctx = ryeAccount.resolve(userId);
      if (!ctx.apiKey) return { error: 'Rye is not connected. Ask the user to connect Rye in Services (paste their API key from console.rye.com).' };
      if (!checkout.ready(userId)) return { error: 'No saved shipping address. Tell the user to add their shipping address in Settings → Checkout, then retry.' };
      if (!settings.autonomous) return { needsApproval: true, message: `Autonomous buying is OFF, so I won't place this order. Ask the user to enable autonomous buying in Settings or confirm the purchase. Item: ${input.product_url}` };
      const profile = checkout.forOrder(userId);
      const capCents = Math.round((settings.autoBuyCap || 0) * 100);
      try {
        const result = await rye.placeAndWait(ctx, {
          productUrl: input.product_url,
          quantity: Math.max(1, input.quantity || 1),
          buyer: profile.buyer,
          maxTotalPriceCents: capCents,
        });
        return result; // {status, orderId, total, totalDisplay, ...} or {status:'over_cap', ...}
      } catch (e) {
        return { error: 'Checkout failed: ' + (e.message || 'unknown error') };
      }
    }
    default:
      throw new Error(`unknown_tool:${name}`);
  }
}

// Run one user message through the agent. `onEvent` receives {type, ...} updates.
// Returns the final assistant text.
export async function runAgent(userId, userText, history = [], onEvent = () => {}) {
  // Each user runs on their OWN Claude key (Opus 4.8).
  const apiKey = aiAccount.resolve(userId);
  if (!apiKey) {
    onEvent({ type: 'error', message: 'Connect your own AI key in Services → AI (Claude) to use the agent.' });
    return null;
  }
  const client = new Anthropic({ apiKey });

  const googleOn = !!store.getProvider(userId, 'google')?.connected;
  const browserOn = config.browser.enabled;
  const settings = store.getSettings(userId);

  const ryeCtx = ryeAccount.resolve(userId);
  const ryeOn = !!ryeCtx.apiKey;
  const checkoutReady = ryeOn && checkout.ready(userId);
  const tools = [
    ...(googleOn ? TOOLS : []),
    ...(browserOn ? BROWSER_TOOLS : []),
    ...(ryeOn ? CHECKOUT_TOOLS : []),
  ];
  const system = buildSystem({ google: googleOn, browser: browserOn, autonomous: settings.autonomous, cap: settings.autoBuyCap, ryeOn, checkoutReady });

  // Build conversation. history is [{role, text}] from the client.
  const messages = history.slice(-8).map(m => ({
    role: m.role === 'user' ? 'user' : 'assistant',
    content: String(m.text || '').slice(0, 4000),
  }));
  // The API requires the first message to be from the user — drop any leading
  // assistant turns (e.g. the app's greeting) and empty content.
  while (messages.length && (messages[0].role !== 'user' || !messages[0].content.trim())) messages.shift();
  messages.push({ role: 'user', content: userText });

  onEvent({ type: 'step', label: 'Understanding your request…', meta: 'claude-opus-4-8' });

  // Browser tasks need many steps (navigate → read → click → …).
  const MAX_TURNS = browserOn ? 22 : 6;
  for (let turn = 0; turn < MAX_TURNS; turn++) {
    let resp;
    try {
      resp = await client.messages.create({
        model: config.anthropic.model,
        max_tokens: 4096,
        thinking: { type: 'adaptive' },
        system,
        tools,
        messages,
      });
    } catch (err) {
      onEvent({ type: 'error', message: friendlyError(err) });
      return null;
    }

    if (resp.stop_reason !== 'tool_use') {
      const text = resp.content.filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
      onEvent({ type: 'message', text });
      return text;
    }

    // Preserve the full assistant turn (including thinking blocks) for the next request.
    messages.push({ role: 'assistant', content: resp.content });

    const toolResults = [];
    for (const block of resp.content) {
      if (block.type !== 'tool_use') continue;
      const step = stepFor(block.name, block.input);
      onEvent({ type: 'step', label: step.label, meta: step.meta, tool: block.name });
      try {
        const result = await execTool(userId, block.name, block.input, settings);
        toolResults.push({ type: 'tool_result', tool_use_id: block.id, content: JSON.stringify(result) });
        onEvent({ type: 'tool_done', tool: block.name });
      } catch (err) {
        const msg = toolErrorMessage(err);
        toolResults.push({ type: 'tool_result', tool_use_id: block.id, content: msg, is_error: true });
        onEvent({ type: 'tool_error', tool: block.name, message: msg });
      }
    }
    messages.push({ role: 'user', content: toolResults });
  }

  onEvent({ type: 'message', text: "I wasn't able to finish that in time — please try a more specific request." });
  return null;
}

function toolErrorMessage(err) {
  const m = String(err?.message || err);
  if (m.includes('google_not_connected')) return 'Google is not connected, so I cannot access this. Ask the user to connect Google in Services.';
  if (m.includes('google_needs_reconnect')) return 'The Google connection expired. Ask the user to reconnect Google in Services.';
  // Surface the real error (truncated) so failures are debuggable, not hidden.
  return 'Tool error: ' + m.slice(0, 240);
}

function friendlyError(err) {
  if (err instanceof Anthropic.AuthenticationError) return 'Your AI key is invalid. Reconnect it in Services → AI (Claude).';
  if (err instanceof Anthropic.RateLimitError) return 'The AI is rate-limited right now. Try again in a moment.';
  return 'The AI agent hit an error. Please try again.';
}
