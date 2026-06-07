// Centralized SVG icon library. Each returns an SVG string.
// Service icons use simplified glyphs (not official logos) suitable for a mockup.

const wrap = (inner, vb = '0 0 24 24') =>
  `<svg viewBox="${vb}" fill="none" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;

export const ui = {
  chat: wrap('<path d="M21 11.5a8.38 8.38 0 0 1-8.5 8.5 8.5 8.5 0 0 1-3.8-.9L3 21l1.9-5.7A8.5 8.5 0 1 1 21 11.5Z" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'),
  dashboard: wrap('<rect x="3" y="3" width="7" height="9" rx="1.5" stroke="currentColor" stroke-width="1.8"/><rect x="14" y="3" width="7" height="5" rx="1.5" stroke="currentColor" stroke-width="1.8"/><rect x="14" y="12" width="7" height="9" rx="1.5" stroke="currentColor" stroke-width="1.8"/><rect x="3" y="16" width="7" height="5" rx="1.5" stroke="currentColor" stroke-width="1.8"/>'),
  services: wrap('<path d="M12 2 4 6v6c0 5 3.5 8 8 10 4.5-2 8-5 8-10V6l-8-4Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="m9 12 2 2 4-4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'),
  memory: wrap('<path d="M9 3a3 3 0 0 0-3 3 3 3 0 0 0-2 5.2A3 3 0 0 0 6 17a3 3 0 0 0 6 1V5a3 3 0 0 0-3-2Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M15 3a3 3 0 0 1 3 3 3 3 0 0 1 2 5.2A3 3 0 0 1 18 17a3 3 0 0 1-6 1" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>'),
  automation: wrap('<path d="M12 2v3m0 14v3M2 12h3m14 0h3m-3.5-6.5-2 2m-9 9-2 2m0-13 2 2m9 9 2 2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="12" cy="12" r="3.5" stroke="currentColor" stroke-width="1.7"/>'),
  settings: wrap('<circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="1.8"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>'),
  send: wrap('<path d="m4 12 16-8-6 16-3-6-7-2Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" fill="currentColor" fill-opacity="0.15"/>'),
  mic: wrap('<rect x="9" y="2" width="6" height="12" rx="3" stroke="currentColor" stroke-width="1.8"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'),
  plus: wrap('<path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
  close: wrap('<path d="M6 6 18 18M18 6 6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
  check: wrap('<path d="m5 12 5 5 9-11" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'),
  trash: wrap('<path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2m2 0-1 13a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1L6 7" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>'),
  bolt: wrap('<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" fill="currentColor" fill-opacity="0.12"/>'),
  search: wrap('<circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="1.8"/><path d="m20 20-3.5-3.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'),
  cart: wrap('<path d="M3 4h2l2.5 12.5a1 1 0 0 0 1 .8h8.5a1 1 0 0 0 1-.8L20 8H6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="9" cy="20" r="1.4" fill="currentColor"/><circle cx="18" cy="20" r="1.4" fill="currentColor"/>'),
  mail: wrap('<rect x="3" y="5" width="18" height="14" rx="2.5" stroke="currentColor" stroke-width="1.7"/><path d="m4 7 8 6 8-6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>'),
  calendar: wrap('<rect x="3" y="4" width="18" height="17" rx="2.5" stroke="currentColor" stroke-width="1.7"/><path d="M3 9h18M8 2v4M16 2v4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>'),
  trend: wrap('<path d="M3 17 9 11l4 4 8-8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M16 7h5v5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'),
  clock: wrap('<circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.7"/><path d="M12 7v5l3.5 2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>'),
  star: wrap('<path d="m12 3 2.6 5.6L20.5 9.4l-4.3 4 1 6-5.2-2.9L6.8 19.4l1-6-4.3-4 5.9-.8L12 3Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" fill="currentColor" fill-opacity="0.1"/>'),
  sparkles: wrap('<path d="M12 3v4m0 10v4m9-9h-4M7 12H3m13.5-6.5-2.8 2.8M9.3 14.7l-2.8 2.8m11 0-2.8-2.8M9.3 9.3 6.5 6.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>'),
  user: wrap('<circle cx="12" cy="8" r="4" stroke="currentColor" stroke-width="1.7"/><path d="M4 20c0-4 3.5-6 8-6s8 2 8 6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>'),
  shield: wrap('<path d="M12 2 4 6v6c0 5 3.5 8 8 10 4.5-2 8-5 8-10V6l-8-4Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>'),
  globe: wrap('<circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.7"/><path d="M3 12h18M12 3c2.5 2.5 2.5 15 0 18M12 3c-2.5 2.5-2.5 15 0 18" stroke="currentColor" stroke-width="1.5"/>'),
  bell: wrap('<path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M10 19a2 2 0 0 0 4 0" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>'),
  robot: wrap('<rect x="4" y="8" width="16" height="12" rx="3" stroke="currentColor" stroke-width="1.8"/><circle cx="9" cy="14" r="1.4" fill="currentColor"/><circle cx="15" cy="14" r="1.4" fill="currentColor"/><path d="M12 4v4M9 20v2M15 20v2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="3" r="1.4" fill="currentColor"/>'),
  list: wrap('<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'),
  warn: wrap('<path d="M12 3 2 20h20L12 3Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M12 9v5m0 3h.01" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'),
  info: wrap('<circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.7"/><path d="M12 11v5m0-8h.01" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'),
  voice: wrap('<path d="M3 12h2l2-5 3 14 3-18 2.5 9H21" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>'),
  link: wrap('<path d="M9 15 15 9M10 6l1-1a4 4 0 0 1 6 6l-1 1m-6 6-1 1a4 4 0 0 1-6-6l1-1" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>'),
};

// Service glyphs — simplified, distinct shapes per brand
export const services = {
  google: wrap('<path d="M21 12.2c0-.7-.06-1.2-.18-1.8H12v3.5h5.1c-.1.9-.66 2.2-1.9 3.1l-.02.1 2.76 2.1.2.02C19.9 17.6 21 15.2 21 12.2Z" fill="#4285F4"/><path d="M12 21c2.5 0 4.6-.8 6.1-2.2l-2.9-2.2c-.8.5-1.8.9-3.2.9-2.45 0-4.5-1.6-5.25-3.85l-.1.01-2.87 2.2-.04.1C5.3 18.9 8.4 21 12 21Z" fill="#34A853"/><path d="M6.75 13.65A5.4 5.4 0 0 1 6.45 12c0-.57.1-1.13.28-1.65l-.005-.11L3.83 8.01l-.09.04A8.9 8.9 0 0 0 3 12c0 1.45.35 2.8.74 4l3.01-2.35Z" fill="#FBBC05"/><path d="M12 6.5c1.74 0 2.9.75 3.57 1.37l2.6-2.55C16.6 3.8 14.5 3 12 3 8.4 3 5.3 5.1 3.74 8.05l3 2.3C7.5 8.1 9.55 6.5 12 6.5Z" fill="#EB4335"/>'),
  gmail: wrap('<rect x="3" y="5" width="18" height="14" rx="2.5" fill="#fff"/><path d="M3.5 6.5 12 13l8.5-6.5" stroke="#EA4335" stroke-width="2" stroke-linecap="round" fill="none"/><path d="M3 7v11a1 1 0 0 0 1 1h2V9.5L3 7Z" fill="#34A853"/><path d="M21 7v11a1 1 0 0 1-1 1h-2V9.5L21 7Z" fill="#4285F4"/><path d="M3 6.5 12 13V9l-9-3.5V6.5Z" fill="#EA4335"/>'),
  amazon: wrap('<path d="M5 16c4 3 10 3 14 0" stroke="#FF9900" stroke-width="1.8" stroke-linecap="round" fill="none"/><path d="M17.5 14.5c.8-.7 1-2 .8-3" stroke="#FF9900" stroke-width="1.8" stroke-linecap="round" fill="none"/><path d="M8 11.5c0-2 1.4-3.2 3.2-3.2 1.1 0 2 .4 2 .4M11 8.3v4.7c0 1 .7 1.7 1.8 1.7 1.3 0 2.2-1 2.2-2.6V9.8" stroke="#fff" stroke-width="1.6" stroke-linecap="round" fill="none"/>'),
  github: wrap('<path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.1-1.47-1.1-1.47-.9-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.9 1.52 2.34 1.08 2.9.83.1-.65.35-1.08.63-1.33-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.02a9.5 9.5 0 0 1 5 0c1.9-1.3 2.74-1.02 2.74-1.02.55 1.38.2 2.4.1 2.65.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.69-4.57 4.93.36.31.68.92.68 1.85v2.74c0 .27.18.58.69.48A10 10 0 0 0 12 2Z" fill="#fff"/>'),
  discord: wrap('<path d="M18.5 6.5A16 16 0 0 0 14.5 5.3l-.2.4a13 13 0 0 1 3.5 1.1c-2.4-1.1-5-1.1-7.6 0a13 13 0 0 1 3.5-1.1l-.2-.4A16 16 0 0 0 5.5 6.5C3.5 9.5 3 12.4 3.2 15.3a16 16 0 0 0 4.9 2.5l.6-1a10.5 10.5 0 0 1-1.6-.8l.4-.3c3.1 1.4 6.5 1.4 9.6 0l.4.3c-.5.3-1 .6-1.6.8l.6 1a16 16 0 0 0 4.9-2.5c.3-3.4-.5-6.3-2.5-8.8Z" fill="#5865F2"/><circle cx="9" cy="13" r="1.3" fill="#fff"/><circle cx="15" cy="13" r="1.3" fill="#fff"/>'),
  slack: wrap('<path d="M6 14a2 2 0 1 1-2-2h2v2Zm1 0a2 2 0 0 1 4 0v5a2 2 0 1 1-4 0v-5Z" fill="#E01E5A"/><path d="M10 6a2 2 0 1 1 2 2h-2V6Zm0 1a2 2 0 0 1 0 4H5a2 2 0 1 1 0-4h5Z" fill="#36C5F0"/><path d="M18 10a2 2 0 1 1 2 2h-2v-2Zm-1 0a2 2 0 0 1-4 0V5a2 2 0 1 1 4 0v5Z" fill="#2EB67D"/><path d="M14 18a2 2 0 1 1-2-2h2v2Zm0-1a2 2 0 0 1 0-4h5a2 2 0 1 1 0 4h-5Z" fill="#ECB22E"/>'),
  x: wrap('<path d="M4 4h3.6l4 5.6L16.4 4H20l-6 7.8L20.4 20H16.8l-4.2-5.9L7.7 20H4l6.3-8.2L4 4Z" fill="#fff"/>'),
  reddit: wrap('<circle cx="12" cy="13" r="8" fill="#FF4500"/><circle cx="9" cy="13" r="1.3" fill="#fff"/><circle cx="15" cy="13" r="1.3" fill="#fff"/><path d="M9 16c1.8 1.2 4.2 1.2 6 0" stroke="#fff" stroke-width="1.3" stroke-linecap="round"/><circle cx="18.5" cy="9" r="1.6" fill="#fff"/><path d="m13 7 1-3 3 .7" stroke="#fff" stroke-width="1.2" stroke-linecap="round" fill="none"/>'),
  spotify: wrap('<circle cx="12" cy="12" r="9" fill="#1DB954"/><path d="M7 10c3-1 7-.8 10 1M7.5 13c2.5-.8 5.5-.6 8 .8M8 15.7c2-.6 4-.4 5.8.6" stroke="#000" stroke-width="1.4" stroke-linecap="round" fill="none"/>'),
  apple: wrap('<path d="M16 12.5c0-2.3 1.8-3.4 1.9-3.5-1-1.5-2.6-1.7-3.2-1.7-1.4-.1-2.6.8-3.3.8-.7 0-1.7-.8-2.8-.8-1.5 0-2.8.8-3.5 2.1-1.5 2.6-.4 6.5 1.1 8.6.7 1 1.6 2.2 2.7 2.1 1.1 0 1.5-.7 2.8-.7s1.7.7 2.8.7 1.9-1 2.6-2c.8-1.2 1.2-2.3 1.2-2.4-.1 0-2.3-.9-2.3-3.5Z" fill="#fff"/><path d="M14.3 6c.6-.7 1-1.7.9-2.7-.9.04-1.9.6-2.5 1.3-.5.6-1 1.6-.9 2.6 1 .08 2-.5 2.5-1.2Z" fill="#fff"/>'),
  dropbox: wrap('<path d="m7 4 5 3.2-5 3.2L2 7.2 7 4Zm10 0 5 3.2-5 3.2-5-3.2L17 4ZM2 13.6l5-3.2 5 3.2-5 3.2-5-3.2Zm10 0 5-3.2 5 3.2-5 3.2-5-3.2ZM7 18l5-3.2 5 3.2-5 3.2L7 18Z" fill="#0061FF"/>'),
  notion: wrap('<rect x="4" y="3" width="16" height="18" rx="2" fill="#fff"/><path d="M8 8v8l6-7.5V16" stroke="#000" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>'),
  calendar: wrap('<rect x="3" y="4" width="18" height="17" rx="2.5" fill="#fff"/><path d="M3 9h18" stroke="#4285F4" stroke-width="1.6"/><path d="M8 2v4M16 2v4" stroke="#EA4335" stroke-width="1.8" stroke-linecap="round"/><rect x="7" y="12" width="4" height="4" rx="1" fill="#4285F4"/>'),
  customapi: wrap('<path d="M8 9 4 12l4 3m8-6 4 3-4 3M13.5 7l-3 10" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'),
};

export function icon(name, set = ui) {
  return (set === 'services' ? services : set)[name] || ui[name] || '';
}
