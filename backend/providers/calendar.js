// Google Calendar read access (read-only scope).

import { googleApi } from './google.js';

const BASE = 'https://www.googleapis.com/calendar/v3';

// Upcoming events from the primary calendar within the next `days`.
export async function listEvents(userId, { days = 7, max = 15 } = {}) {
  const now = new Date();
  const end = new Date(now.getTime() + days * 86400000);
  const params = new URLSearchParams({
    timeMin: now.toISOString(),
    timeMax: end.toISOString(),
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: String(max),
  });
  const data = await googleApi(userId, `${BASE}/calendars/primary/events?${params}`);
  return (data.items || []).map(ev => ({
    id: ev.id,
    summary: ev.summary || '(no title)',
    start: ev.start?.dateTime || ev.start?.date || '',
    end: ev.end?.dateTime || ev.end?.date || '',
    location: ev.location || '',
    attendees: (ev.attendees || []).map(a => a.email).slice(0, 8),
    allDay: !!ev.start?.date,
  }));
}
