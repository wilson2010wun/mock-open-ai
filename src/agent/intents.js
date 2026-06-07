// Intent definitions. Each intent has:
//  - match(text): score 0..1
//  - build(ctx): returns { title, service, steps[], approval?, reply(fn), result(fn) }
// Steps are { label, meta?, ms } — `ms` is the simulated duration.
// This is where realistic "agent behavior" is scripted. Add new intents freely.

const has = (t, ...words) => words.some(w => t.includes(w));

// small deterministic-ish helpers for demo content
const pick = arr => arr[Math.floor(Math.random() * arr.length)];

const PRODUCTS = [
  { name: 'Sony WH-1000XM5 Headphones', price: 298.0, emoji: '🎧', rating: 4.8, why: 'Best-in-class noise cancelling, matches your favorites list.' },
  { name: 'Anker Prime 27,650mAh Bank', price: 129.99, emoji: '🔋', rating: 4.7, why: 'Highest capacity under budget with fast USB-C PD.' },
  { name: 'Keychron K6 Pro Keyboard', price: 119.0, emoji: '⌨️', rating: 4.6, why: 'Hot-swappable, wireless — fits your earlier search.' },
  { name: 'Kindle Paperwhite (2026)', price: 149.99, emoji: '📖', rating: 4.9, why: 'Warm light + 32GB, top-rated e-reader.' },
];

export const INTENTS = [
  // ---------------- Shopping ----------------
  {
    id: 'shop',
    match: t => has(t, 'buy', 'purchase', 'order', 'add to cart', 'shop', 'product') ? 0.9 : 0,
    build: () => {
      const p = pick(PRODUCTS);
      return {
        title: 'Purchase a product',
        service: 'amazon',
        steps: [
          { label: 'Understanding your request…', meta: 'parsing intent', ms: 700 },
          { label: 'Searching the web for options…', meta: 'query: best value', ms: 1100 },
          { label: 'Opening Amazon…', meta: 'amazon.com', ms: 900 },
          { label: 'Comparing 14 products…', meta: 'price · rating · reviews', ms: 1400 },
          { label: `Selecting "${p.name}"…`, meta: p.why, ms: 1000 },
          { label: 'Adding to cart…', meta: `$${p.price.toFixed(2)}`, ms: 800 },
          { label: 'Waiting for your approval…', meta: 'purchase requires confirmation', ms: 600 },
        ],
        approval: {
          when: 6, // index of the step that needs approval
          product: p,
          prompt: `Approve purchase of <strong>${p.name}</strong> for <strong>$${p.price.toFixed(2)}</strong>?`,
        },
        reply: () => `I found a great match: <strong>${p.name}</strong> at <strong>$${p.price.toFixed(2)}</strong> (★ ${p.rating}). ${p.why}<br><br>I've added it to your cart and I'm holding for your approval in the task panel →`,
        resultApproved: () => `✅ Order placed for <strong>${p.name}</strong>. Estimated delivery in 2 days with Prime. I've logged it to your purchase history.`,
        resultDeclined: () => `No problem — I left <strong>${p.name}</strong> in your cart and cancelled the purchase. Want me to find a cheaper alternative?`,
        product: p,
      };
    },
  },

  // ---------------- Web search ----------------
  {
    id: 'search',
    match: t => has(t, 'search the web', 'search for', 'look up', 'google', 'find info', 'web search') ? 0.85 : (has(t, 'search') ? 0.5 : 0),
    build: ctx => {
      const q = ctx.text.replace(/^(search( the web)?( for)?|look up|google|find)\s*/i, '').trim() || 'top tech news';
      return {
        title: 'Web search',
        service: 'google',
        query: q,
        steps: [
          { label: 'Formulating search query…', meta: `"${q}"`, ms: 700 },
          { label: 'Querying the web…', meta: 'google · 8.4M results', ms: 1200 },
          { label: 'Reading top 6 sources…', meta: 'extracting key facts', ms: 1500 },
          { label: 'Cross-checking claims…', meta: 'reducing duplicates', ms: 1000 },
          { label: 'Synthesizing summary…', meta: 'ranking by relevance', ms: 900 },
        ],
        reply: () => `Here's what I found for <strong>"${q}"</strong>:<ul><li>Multiple sources agree on the top result, with strong recent coverage.</li><li>I cross-checked 6 pages and removed duplicate claims.</li><li>Saved this search to your history for follow-ups.</li></ul>Want me to go deeper on any point?`,
      };
    },
  },

  // ---------------- Email ----------------
  {
    id: 'email',
    match: t => has(t, 'email', 'inbox', 'gmail', 'mail', 'unread') ? 0.85 : 0,
    build: () => ({
      title: 'Read & summarize email',
      service: 'gmail',
      steps: [
        { label: 'Connecting to Gmail…', meta: 'secure session', ms: 800 },
        { label: 'Scanning inbox…', meta: '23 unread', ms: 1100 },
        { label: 'Classifying by priority…', meta: 'work · personal · promos', ms: 1300 },
        { label: 'Summarizing 5 important threads…', meta: '', ms: 1400 },
        { label: 'Drafting suggested replies…', meta: '2 drafts ready', ms: 1000 },
      ],
      reply: () => `You have <strong>23 unread</strong> emails. The 5 that matter:<ul><li><strong>Acme Corp</strong> — contract renewal, needs reply by Friday.</li><li><strong>Dr. Lee</strong> — appointment moved to 3 PM Thursday.</li><li><strong>Stripe</strong> — payout of $2,140 deposited.</li><li><strong>Team</strong> — sprint review notes attached.</li><li><strong>Newsletter</strong> — can be archived.</li></ul>I drafted 2 replies — want me to send them?`,
    }),
  },

  // ---------------- Calendar ----------------
  {
    id: 'calendar',
    match: t => has(t, 'calendar', 'schedule', 'agenda', 'meetings', 'my day') ? 0.85 : 0,
    build: () => ({
      title: 'Summarize calendar',
      service: 'calendar',
      steps: [
        { label: 'Opening Calendar…', meta: 'this week', ms: 800 },
        { label: 'Fetching events…', meta: '12 events', ms: 1000 },
        { label: 'Detecting conflicts…', meta: '1 overlap found', ms: 1200 },
        { label: 'Finding free focus blocks…', meta: '', ms: 1000 },
        { label: 'Building summary…', meta: '', ms: 800 },
      ],
      reply: () => `Here's your week:<ul><li><strong>Today</strong> — 3 meetings; standup at 10, design review at 2.</li><li>⚠️ Conflict: "1:1 with Sam" overlaps "Lunch w/ client" Wed.</li><li>Best focus block: <strong>Thu 9–11 AM</strong> (no meetings).</li><li>Friday is light — good for deep work.</li></ul>Want me to resolve the Wednesday conflict?`,
    }),
  },

  // ---------------- GitHub ----------------
  {
    id: 'github',
    match: t => has(t, 'github', 'repo', 'pull request', ' pr ', 'commits', 'ci', 'build status') ? 0.85 : 0,
    build: () => ({
      title: 'Check GitHub',
      service: 'github',
      steps: [
        { label: 'Authenticating with GitHub…', meta: '', ms: 800 },
        { label: 'Fetching watched repos…', meta: '7 repos', ms: 1000 },
        { label: 'Checking open pull requests…', meta: '4 open', ms: 1200 },
        { label: 'Reading CI status…', meta: '', ms: 1000 },
        { label: 'Summarizing activity…', meta: '', ms: 800 },
      ],
      reply: () => `GitHub status across 7 repos:<ul><li><strong>4 open PRs</strong> — 2 awaiting your review.</li><li>🔴 CI failing on <code>api-service</code> (flaky test in <code>auth.spec.ts</code>).</li><li>🟢 12 commits merged this week.</li><li><strong>3 issues</strong> assigned to you, 1 high priority.</li></ul>Want me to re-run the failing CI job?`,
    }),
  },

  // ---------------- Stock / finance ----------------
  {
    id: 'stocks',
    match: t => has(t, 'stock', 'stocks', 'market', 'ticker', 'shares', 'crypto', 'finance', 'invest') ? 0.85 : 0,
    build: () => ({
      title: 'Find stock news',
      service: 'google',
      steps: [
        { label: 'Identifying watchlist…', meta: 'NVDA · AAPL · TSLA', ms: 800 },
        { label: 'Pulling live quotes…', meta: 'market data', ms: 1100 },
        { label: 'Scanning financial news…', meta: '38 articles', ms: 1300 },
        { label: 'Gauging sentiment…', meta: 'bullish / bearish', ms: 1100 },
        { label: 'Compiling brief…', meta: '', ms: 800 },
      ],
      reply: () => `Market brief:<ul><li><strong>NVDA</strong> +2.4% — new datacenter chip announced; sentiment bullish.</li><li><strong>AAPL</strong> −0.6% — flat ahead of earnings next week.</li><li><strong>TSLA</strong> +1.1% — delivery numbers beat estimates.</li><li>Top headline: markets steady as inflation cools.</li></ul>Want price alerts on any of these?`,
    }),
  },

  // ---------------- Music ----------------
  {
    id: 'music',
    match: t => has(t, 'play', 'music', 'song', 'playlist', 'spotify') ? 0.8 : 0,
    build: () => ({
      title: 'Play music',
      service: 'spotify',
      steps: [
        { label: 'Connecting to Spotify…', ms: 700 },
        { label: 'Reading your mood & history…', meta: 'focus · upbeat', ms: 1000 },
        { label: 'Building playlist…', meta: '24 tracks', ms: 1200 },
        { label: 'Starting playback…', meta: '', ms: 700 },
      ],
      reply: () => `▶️ Now playing <strong>"Deep Focus Flow"</strong> — a 24-track mix tuned to your usual focus sessions. Shuffle on, volume at 60%.`,
    }),
  },

  // ---------------- Generic fallback ----------------
  {
    id: 'fallback',
    match: () => 0.1,
    build: ctx => ({
      title: 'Process request',
      service: null,
      steps: [
        { label: 'Analyzing your request…', meta: 'intent detection', ms: 900 },
        { label: 'Planning steps…', meta: '', ms: 1000 },
        { label: 'Gathering context…', meta: 'memory + services', ms: 1100 },
        { label: 'Composing response…', meta: '', ms: 900 },
      ],
      reply: () => `I can help with that. Based on <em>"${ctx.text}"</em>, here's my plan — I'd coordinate across your connected services to get it done.<br><br>Try a more specific command like <code>Buy me a product</code>, <code>Summarize my calendar</code>, or <code>Check my GitHub</code> to see me work end-to-end.`,
    }),
  },
];

export function selectIntent(text) {
  const t = ` ${text.toLowerCase()} `;
  let best = INTENTS[INTENTS.length - 1];
  let bestScore = 0.1;
  for (const intent of INTENTS) {
    const score = intent.match(t);
    if (score > bestScore) { bestScore = score; best = intent; }
  }
  return best;
}

export const SUGGESTIONS = [
  'Buy me a product',
  'Search the web for AI news',
  'Read my emails',
  'Summarize my calendar',
  'Check my GitHub',
  'Find stock news',
];
