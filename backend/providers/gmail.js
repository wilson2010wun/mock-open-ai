// Gmail read access (read-only scope). Returns lightweight, model-friendly
// shapes — just what the agent needs to summarize, never raw payloads.

import { googleApi } from './google.js';

const BASE = 'https://gmail.googleapis.com/gmail/v1/users/me';

function header(headers, name) {
  return headers.find(h => h.name.toLowerCase() === name.toLowerCase())?.value || '';
}

// List recent messages matching an optional Gmail search query (e.g. "is:unread").
export async function listMessages(userId, { query = '', max = 8 } = {}) {
  const params = new URLSearchParams({ maxResults: String(max) });
  if (query) params.set('q', query);
  const list = await googleApi(userId, `${BASE}/messages?${params}`);
  const ids = (list.messages || []).map(m => m.id);

  const messages = [];
  for (const id of ids) {
    const msg = await googleApi(userId,
      `${BASE}/messages/${id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`);
    const h = msg.payload?.headers || [];
    messages.push({
      id,
      from: header(h, 'From'),
      subject: header(h, 'Subject') || '(no subject)',
      date: header(h, 'Date'),
      snippet: msg.snippet || '',
      unread: (msg.labelIds || []).includes('UNREAD'),
    });
  }
  return messages;
}

export async function unreadCount(userId) {
  const label = await googleApi(userId, `${BASE}/labels/UNREAD`);
  return label.messagesUnread ?? 0;
}
