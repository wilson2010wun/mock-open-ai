// Central reactive store with localStorage persistence and a tiny pub/sub.
// Views subscribe to slices; mutations go through `update()` so persistence
// and re-render stay automatic. Swap the persistence layer for a real backend
// later without touching views.

import { SERVICES } from '../data/services.js';
import { seed } from '../data/seed.js';

const STORAGE_KEY = 'openclaw.state.v1';

function defaultServiceSettings(svc) {
  const out = {};
  for (const f of svc.settings) out[f.key] = f.default;
  return out;
}

function freshState() {
  const services = {};
  for (const s of SERVICES) {
    services[s.id] = {
      connected: false,
      settings: defaultServiceSettings(s),
      account: null,
      connectedAt: null,
    };
  }
  return {
    services,
    messages: seed.messages(),
    tasks: [],            // live + historical agent tasks
    memories: seed.memories(),
    automations: seed.automations(),
    purchases: seed.purchases(),
    searches: seed.searches(),
    settings: {
      model: 'claw-4-opus',
      voice: false,
      approvalForPurchases: true,
      browserPermissions: true,
      privacyTelemetry: false,
      privacyMemory: true,
      personality: 'Balanced',
    },
    stats: { tasksRun: 128, automationsActive: 0, hoursSaved: 47, successRate: 98 },
  };
}

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return freshState();
    const saved = JSON.parse(raw);
    // shallow-merge so new service entries / settings keys appear after upgrades
    const base = freshState();
    return {
      ...base,
      ...saved,
      services: mergeServices(base.services, saved.services || {}),
      settings: { ...base.settings, ...(saved.settings || {}) },
      stats: { ...base.stats, ...(saved.stats || {}) },
      // Chat starts fresh every session — don't restore old messages or tasks.
      messages: base.messages,
      tasks: [],
    };
  } catch {
    return freshState();
  }
}

function mergeServices(base, saved) {
  const out = {};
  for (const id of Object.keys(base)) {
    out[id] = { ...base[id], ...(saved[id] || {}), settings: { ...base[id].settings, ...((saved[id] || {}).settings || {}) } };
  }
  return out;
}

class Store {
  constructor() {
    this.state = load();
    this.listeners = new Set();
    this._save = this._save.bind(this);
  }

  get() { return this.state; }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  // mutator receives a draft (the live state); mutate then we persist + notify
  update(mutator) {
    mutator(this.state);
    this._save();
    this._notify();
  }

  _notify() {
    for (const fn of this.listeners) fn(this.state);
  }

  _save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch { /* quota / private mode — ignore for mockup */ }
  }

  reset() {
    this.state = freshState();
    this._save();
    this._notify();
  }

  // ---- derived helpers ----
  connectedServices() {
    return SERVICES.filter(s => this.state.services[s.id]?.connected);
  }
  isConnected(id) { return !!this.state.services[id]?.connected; }
}

export const store = new Store();

// Convenience id generator (no Date.now dependence issues in browser)
let _seq = Math.floor(performance.now());
export const uid = (p = 'id') => `${p}_${(_seq++).toString(36)}_${Math.floor(Math.random() * 1e6).toString(36)}`;
