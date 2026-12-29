import type { ActivityEvent, LiveChange, LiveStatus, RangeKey, Ticket } from './types';

export const DAY = 864e5;
export const RANGE_DAYS: Record<RangeKey, number> = { TODAY: 1, '3D': 3, '7D': 7, ALL: Infinity };

// Excel header (lower-case) -> internal field. Add aliases here if the sheet headers change.
const ALIASES: Record<string, string[]> = {
  date: ['date'],
  description: ['description'],
  ticketNo: ['ticket number', 'ticket no', 'ticket'],
  todayStatus: ['status of today', 'today status'],
  lastUpdated: ['last updated'],
  assignee: ['last assigned', 'assignee'],
  progress: ['progress'],
  status: ['ticket status', 'status'],
};

const p2 = (n: number) => String(n).padStart(2, '0');

/** Turns an Excel date cell or a date string into YYYY-MM-DD ('' if unreadable). */
export function dayFrom(v: unknown): string {
  if (v instanceof Date && !isNaN(v.getTime())) {
    // +12h so a few minutes of timezone drift can never change the calendar day
    const d = new Date(v.getTime() + 12 * 3600e3);
    return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  }
  const s = String(v ?? '').trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  return m ? `${m[3]}-${p2(Number(m[2]))}-${p2(Number(m[1]))}` : '';
}

export function toTicket(raw: Record<string, unknown>): Ticket {
  const k: Record<string, unknown> = {};
  for (const h of Object.keys(raw)) k[h.trim().toLowerCase()] = raw[h];
  const pick = (field: string): unknown => {
    const key = ALIASES[field].find((a) => a in k);
    return key ? k[key] : '';
  };
  const lu = pick('lastUpdated');
  const when = lu instanceof Date ? lu : new Date(String(lu));
  return {
    date: dayFrom(pick('date')),
    description: String(pick('description') ?? '').trim(),
    ticketNo: Number(pick('ticketNo')),
    todayStatus: String(pick('todayStatus') ?? ''),
    lastUpdated: isNaN(when.getTime()) ? '' : new Date(Math.round(when.getTime() / 60000) * 60000).toISOString(),
    assignee: String(pick('assignee') ?? '').trim() || 'Unassigned',
    progress: String(pick('progress') ?? ''),
    status: /clos|done|resolv/i.test(String(pick('status'))) ? 'Closed' : 'Open',
  };
}

/** Reads one row of the optional "Activity" sheet; returns null when the row is unusable. */
export function toEvent(raw: Record<string, unknown>): ActivityEvent | null {
  const k: Record<string, unknown> = {};
  for (const h of Object.keys(raw)) k[h.trim().toLowerCase()] = raw[h];
  const when = new Date(String(k['event time (utc)'] ?? ''));
  const ticketNo = Number(k['ticket number']);
  const commentNo = Number(k['comment no']);
  const username = String(k['username'] ?? '').trim();
  if (isNaN(when.getTime()) || !Number.isInteger(ticketNo) || !Number.isInteger(commentNo) || !username) return null;
  return {
    time: when.toISOString(),
    ticketNo,
    commentNo,
    title: String(k['ticket title'] ?? ''),
    person: String(k['person'] ?? '').trim() || username,
    username,
    kind: String(k['event type'] ?? 'comment') || 'comment',
    detail: String(k['detail'] ?? ''),
  };
}

const LIVE_STATUSES: LiveStatus[] = ['requested', 'live', 'unclear', 'not_live', 'passed_on'];
const isoOrEmpty = (v: unknown) => {
  const d = new Date(String(v ?? ''));
  return String(v ?? '').trim() && !isNaN(d.getTime()) ? d.toISOString() : '';
};
const intOrNull = (v: unknown) => (String(v ?? '').trim() !== '' && Number.isInteger(Number(v)) ? Number(v) : null);

/** Reads one row of the optional "Live changes" sheet; returns null when the row is unusable. */
export function toLive(raw: Record<string, unknown>): LiveChange | null {
  const k: Record<string, unknown> = {};
  for (const h of Object.keys(raw)) k[h.trim().toLowerCase()] = raw[h];
  const s = (key: string) => String(k[key] ?? '').trim();
  const ticketNo = Number(k['ticket number']);
  const requestComment = Number(k['request comment']);
  const status = s('status') as LiveStatus;
  const confidence = s('confidence');
  if (!Number.isInteger(ticketNo) || !Number.isInteger(requestComment) || !LIVE_STATUSES.includes(status)) return null;
  if (!['high', 'medium', 'low'].includes(confidence)) return null;
  return {
    ticketNo,
    requestComment,
    title: s('ticket title'),
    status,
    confidence: confidence as LiveChange['confidence'],
    kind: s('kind'),
    requestedBy: s('requested by'),
    requestedAt: isoOrEmpty(k['requested (utc)']),
    deployer: s('deployer'),
    liveAt: isoOrEmpty(k['reported live (utc)']),
    confirmComment: intOrNull(k['confirm comment']),
    leadMinutes: intOrNull(k['lead time (min)']),
    revisions: s('revisions'),
    files: s('files'),
    reason: s('reason'),
    confirmText: s('confirm text'),
    flags: s('flags'),
    problemNote: s('problem note'),
    firstSeen: isoOrEmpty(k['first seen (utc)']),
    review: null,
  };
}

export async function parseWorkbook(
  file: File,
): Promise<{ tickets: Ticket[]; events: ActivityEvent[]; live: LiveChange[] }> {
  const XLSX = await import('xlsx'); // loaded only when a file is chosen
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true });
  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]], { defval: '' });
  const tickets = raw.map(toTicket).filter((t) => Number.isFinite(t.ticketNo) && t.ticketNo > 0);
  const rows = (name: string) =>
    wb.Sheets[name] ? XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[name], { defval: '' }) : [];
  const events = rows('Activity')
    .map(toEvent)
    .filter((e): e is ActivityEvent => e !== null);
  const live = rows('Live changes')
    .map(toLive)
    .filter((l): l is LiveChange => l !== null);
  return { tickets, events, live };
}

/* ---------- selectors ---------- */
export const ms = (t: Ticket) => (t.lastUpdated ? new Date(t.lastUpdated).getTime() : 0);
export const idleDays = (t: Ticket, now: number) => (now - ms(t)) / DAY;
export const isStale = (t: Ticket, now: number, staleDays: number) =>
  t.status !== 'Closed' && idleDays(t, now) > staleDays;
export const inRange = (t: Ticket, now: number, range: RangeKey) => idleDays(t, now) <= RANGE_DAYS[range];

export function summarize(rows: Ticket[], now: number, staleDays: number) {
  const closed = rows.filter((t) => t.status === 'Closed').length;
  const stale = rows.filter((t) => isStale(t, now, staleDays)).length;
  const open = rows.length - closed;
  return {
    total: rows.length,
    open,
    closed,
    stale,
    active: open - stale,
    today: rows.filter((t) => idleDays(t, now) <= 1).length,
    rate: rows.length ? Math.round((closed / rows.length) * 100) : 0,
  };
}

export function workload(rows: Ticket[]) {
  const m = new Map<string, { open: number; closed: number }>();
  for (const t of rows) {
    const e = m.get(t.assignee) ?? { open: 0, closed: 0 };
    if (t.status === 'Closed') e.closed++;
    else e.open++;
    m.set(t.assignee, e);
  }
  return [...m.entries()]
    .map(([name, v]) => ({ name, ...v, total: v.open + v.closed }))
    .sort((a, b) => b.total - a.total);
}

const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'} ago`;

export function relTime(t: Ticket, now: number) {
  if (!t.lastUpdated) return 'unknown';
  const h = idleDays(t, now) * 24;
  if (h < 1) return plural(Math.max(1, Math.round(h * 60)), 'minute');
  if (h < 48) return plural(Math.round(h), 'hour');
  if (h < 24 * 14) return plural(Math.round(h / 24), 'day');
  return plural(Math.round(h / 168), 'week');
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase();
