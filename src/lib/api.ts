import type { ActivityEvent, Ticket } from './types';

type Result<T> = { ok: true; data: T } | { ok: false; status: number; error: string };

async function post<T>(path: string, body: unknown): Promise<Result<T>> {
  try {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, status: res.status, error: (data as { error?: string }).error ?? `Failed (${res.status})` };
    }
    return { ok: true, data: data as T };
  } catch {
    return { ok: false, status: 0, error: 'Network error. Try again.' };
  }
}

export type SnapshotRow = {
  snapshot_date: string;
  ticket_number: number;
  description: string | null;
  status_today: string | null;
  last_updated: string | null;
  last_assigned: string | null;
  progress: string | null;
  ticket_status: string | null;
};

export const fetchSnapshot = (password: string, date?: string) =>
  post<{ date?: string; dates: string[]; rows: SnapshotRow[] }>('/api/snapshots', { password, date });

export const sendSnapshot = (
  name: string,
  password: string,
  day: string,
  rows: Ticket[],
  events: ActivityEvent[],
  sourceFile: string,
) =>
  post<{ ok: boolean; saved: number; events: number }>('/api/ingest', {
    name,
    password,
    source_file: sourceFile,
    events: events.map((e) => ({
      ticket_number: e.ticketNo,
      comment_no: e.commentNo,
      event_time: e.time,
      actor: e.username,
      actor_name: e.person,
      event_type: e.kind,
      ticket_title: e.title,
      detail: e.detail,
    })),
    rows: rows.map((t) => ({
      snapshot_date: day,
      ticket_number: t.ticketNo,
      description: t.description,
      status_today: t.todayStatus,
      last_updated: t.lastUpdated || null,
      last_assigned: t.assignee,
      progress: t.progress,
      ticket_status: t.status,
    })),
  });

export const fromSnapshotRow = (r: SnapshotRow): Ticket => ({
  date: r.snapshot_date,
  description: r.description ?? '',
  ticketNo: r.ticket_number,
  todayStatus: r.status_today ?? '',
  lastUpdated: r.last_updated ?? '',
  assignee: r.last_assigned || 'Unassigned',
  progress: r.progress ?? '',
  status: r.ticket_status === 'Closed' ? 'Closed' : 'Open',
});

export type EventRow = {
  ticket_number: number;
  comment_no: number;
  event_time: string;
  actor: string;
  actor_name: string;
  event_type: string;
  ticket_title: string | null;
  detail: string | null;
};

export const fetchEvents = (password: string, from: string, to: string) =>
  post<{ events: EventRow[]; latest: string | null }>('/api/events', { password, from, to });

export const fromEventRow = (r: EventRow): ActivityEvent => ({
  time: r.event_time,
  ticketNo: r.ticket_number,
  commentNo: r.comment_no,
  title: r.ticket_title ?? '',
  person: r.actor_name || r.actor,
  username: r.actor,
  kind: r.event_type,
  detail: r.detail ?? '',
});
