# ⚡ OpenClaw — Autonomous AI Agent

A futuristic, dark-themed AI agent web app. It runs in **two modes**:

- **Demo mode (no keys):** the polished UI with a scripted mock agent and simulated service connections. Runs instantly.
- **Real mode (with keys):** a genuine **Claude-powered agent** that reads and summarizes your **real Gmail and Google Calendar** over OAuth.

Everything degrades gracefully — without keys you get the demo; add keys and the same UI becomes real.

> **What's real vs. not.** Google (Gmail + Calendar, **read-only**) and the AI agent (Anthropic's Claude) are real integrations. The other services (Amazon, GitHub, Slack, …) are **simulated** — Amazon in particular has no public API for browsing/buying a personal account, so "Buy me a product" can't be real. The real agent will tell you so honestly.

## Quick start

```bash
npm install
cp .env.example .env      # then fill in keys (see below) — optional for demo mode
npm start                 # → http://localhost:5173
```

With an empty `.env` it boots in demo mode. The startup log tells you which real features are configured.

## Enabling real mode

### 1. Claude (the AI agent brain)

1. Get an API key at <https://console.anthropic.com> → **API Keys**.
2. Put it in `.env` as `ANTHROPIC_API_KEY=...`.

That alone makes the **agent real** — it now reasons with `claude-opus-4-8` instead of the scripted mock. (It can't touch Google until you do step 2.)

### 2. Google (Gmail + Calendar, read-only)

1. <https://console.cloud.google.com> → create a project.
2. **APIs & Services → Library** → enable **Gmail API** and **Google Calendar API**.
3. **OAuth consent screen** → choose **External** → add yourself (and friends) under **Test users**. Test mode is free and supports up to 100 users — friends will see a one-time "Google hasn't verified this app" screen they can click through.
4. **Credentials → Create credentials → OAuth client ID → Web application.**
5. Add the **Authorized redirect URI**: `http://localhost:5173/api/auth/google/callback`
   (for a deployed app, use `https://yourdomain/api/auth/google/callback` and set `PUBLIC_URL` to match).
6. Copy the client ID + secret into `.env` as `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`.
7. Also set a random `SESSION_SECRET` (the file shows the one-liner to generate one).

Restart, open **Services → Google → Connect**, approve, and then ask Claw:
`Read my emails` · `Summarize my calendar` · `Any unread from my boss this week?`

## Real automated checkout (Rye) — the reliable way to buy

The agent buys Amazon & Shopify products through the **Rye Universal Checkout API** (the same engine behind OpenClaw's official `buy-anything` skill) — **not** by clicking through a store's checkout. Because it's a real API:

- **No browser checkout, no login, no CAPTCHA** — there's nothing to bypass.
- **Your card never touches this app.** You enter it once at Rye's BasisTheory PCI vault and get back a token; the app stores only that token, **encrypted**.
- **Hard spending cap** — Rye enforces `maxTotalPrice` server-side, so an order *cannot* exceed your limit.

**Setup (Settings → Checkout):**
1. Fill in your shipping address.
2. Click **Get card token ↗** → enter your card at `mcp.rye.com/bt-card-capture` → paste the UUID token back.
3. Turn on **autonomous buying** and set a **cap**.

Then: *"Find a good USB-C cable on Amazon and buy it."* → the agent uses the browser to find/compare and grab the product URL, then `buy_product` checks out via Rye (under your cap). The browser agent below is still used for **finding/comparing** products and for sites Rye doesn't cover.

## The web browser agent (research + sites Rye doesn't cover)

Beyond Gmail/Calendar, the agent can drive a **real Chrome window** to use any website — search products, fill carts, check out. This is the same idea as OpenAI's Operator / Anthropic Computer Use: Claude reads the live page and clicks/types via `browser_*` tools, so it isn't tied to one site's layout.

**How to use it (Settings → Web browser agent):**
1. **Open browser** → a real Chrome window appears. **Sign in to your sites once** there — the session persists, so the agent is logged in afterward (no password needed).
2. Optionally add **Saved logins** (Settings) so the agent can auto-sign-in. Passwords are **encrypted at rest (AES-256-GCM)**; 2FA/CAPTCHA still need you to finish in the window.
3. Set **autonomous buying** + a **spending cap**. Then ask: *"Buy a USB-C cable on Amazon."* The agent searches, compares, adds to cart, and:
   - **auto-completes** the purchase if it's at/under your cap, or
   - **stops and asks you** if it's over the cap (or if autonomy is off).

The final "Place order" button is guarded in code — the agent can only buy through the cap-checked path, never by a stray click.

> ⚠️ **Important caveats.** The browser agent is **local-only** (it's a real window on the machine running the server — not usable by friends on a shared host). It's **fragile** (sites change, CAPTCHAs interrupt it) and **automating stores violates their Terms of Service** — low risk for personal use on your own account, but real. Autonomous buying can purchase the wrong thing; keep the cap sensible.

## Features

- **Real agent chat** — Claude with a manual tool-use loop. Each tool call (Gmail, calendar, or a browser action) streams to the **live task panel** as a step, so you watch it work on real data.
- **Real automated checkout (Rye)** — buys Amazon/Shopify by URL via a sanctioned API; card tokenized by BasisTheory, server-enforced spending cap (see above).
- **Web browser agent** — drives real Chrome on any site to research, compare, and find product URLs (and as a checkout fallback).
- **Real Google OAuth** — proper authorization-code flow with refresh-token handling; read-only scopes.
- **Connected services** — Google/Gmail/Calendar are real; 11 more are simulated with the original mock connect flow.
- **Dashboard, Memory, Automations, Settings** — overview cards, memory, automation rules, model/voice/privacy controls.
- Glassmorphism UI, smooth animations, fully responsive.

## Architecture

```
index.html, styles/, src/        # frontend (vanilla ES modules, no build step)
  src/api.js                     # talks to the backend (status, OAuth, streaming chat)
  src/agent/engine.js            # routes to REAL agent when configured, else the mock
  src/views/                     # chat, dashboard, services, memory, automations, settings

backend/                         # Node + Express
  server.js                      # serves frontend + REST/SSE API (scoped static — never exposes tokens)
  config.js                      # env loading; features degrade if keys are absent
  session.js                     # signed-cookie sessions (per-user, no DB needed)
  store.js                       # JSON-file persistence for users + OAuth tokens
  agent.js                       # Claude (claude-opus-4-8, adaptive thinking) + tool loop
  providers/
    google.js                    # OAuth start/callback/refresh + authed fetch
    gmail.js, calendar.js        # read-only Gmail & Calendar data
```

### Scaling to more real services

The seams are deliberate. To make another service real:

1. Add a `backend/providers/<service>.js` (OAuth + API calls), mirroring `google.js`.
2. Expose its tools to the agent in `backend/agent.js` (`TOOLS` + `execTool`).
3. Mark it real in the frontend ([services.js](src/views/services.js) `GOOGLE_BACKED`-style set).

Swap `store.js`'s JSON file for Postgres/SQLite when you outgrow a few users.

## Security notes (read before publishing)

- OAuth tokens are stored **in plaintext** in `data/db.json` (git-ignored). Saved site passwords are **encrypted** (AES-256-GCM, key derived from `SESSION_SECRET`) in `data/credentials.enc.json`. The encryption key lives on the same machine, so this protects against casual file exposure / accidental commits, **not** against an attacker with code execution. Don't save bank/primary-email logins.
- The **browser agent is local-only** and automating third-party stores **violates their ToS** — keep it to personal use on your own accounts.
- Static serving is scoped to `index.html`, `src/`, and `styles/` only — `backend/`, `data/`, and `.env` are never served.
- Set a strong `SESSION_SECRET` and serve over **HTTPS** in production (cookies switch to `Secure` automatically when `PUBLIC_URL` is `https`).
- Google scopes are **read-only**. The agent cannot send mail, delete, or modify your calendar.

## Run modes at a glance

| | Demo mode | Real mode |
|---|---|---|
| AI replies | Scripted multi-step mock | Claude `claude-opus-4-8` |
| Gmail / Calendar | Fake sample data | Your real account (read-only) |
| Other services | Simulated | Simulated |
| Keys required | None | `ANTHROPIC_API_KEY` (+ Google for email/calendar) |
