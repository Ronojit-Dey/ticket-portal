import type { ActivityEvent, LiveChange, LiveDecision, Ticket } from './types';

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
  live: LiveChange[],
  sourceFile: string,
) =>
  post<{ ok: boolean; saved: number; events: number; live: number }>('/api/ingest', {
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
    live_changes: live.map((l) => ({
      ticket_number: l.ticketNo,
      request_comment: l.requestComment,
      ticket_title: l.title,
      status: l.status,
      confidence: l.confidence,
      kind: l.kind,
      requested_by: l.requestedBy,
      requested_at: l.requestedAt || null,
      deployer: l.deployer,
      live_at: l.liveAt || null,
      confirm_comment: l.confirmComment,
      lead_minutes: l.leadMinutes,
      revisions: l.revisions,
      files: l.files,
      reason: l.reason,
      confirm_text: l.confirmText,
      flags: l.flags,
      problem_note: l.problemNote,
      first_seen: l.firstSeen || null,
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

export type LiveRow = {
  ticket_number: number;
  request_comment: number;
  ticket_title: string | null;
  status: LiveChange['status'];
  confidence: LiveChange['confidence'];
  kind: string | null;
  requested_by: string | null;
  requested_at: string | null;
  deployer: string | null;
  live_at: string | null;
  confirm_comment: number | null;
  lead_minutes: number | null;
  revisions: string | null;
  files: string | null;
  reason: string | null;
  confirm_text: string | null;
  flags: string | null;
  problem_note: string | null;
  first_seen: string | null;
  review: { decision: LiveDecision; note: string | null; reviewed_by: string; reviewed_at: string } | null;
};

export const fetchLive = (password: string, days: number) =>
  post<{ changes: LiveRow[] }>('/api/live', { password, days });

export const fromLiveRow = (r: LiveRow): LiveChange => ({
  ticketNo: r.ticket_number,
  requestComment: r.request_comment,
  title: r.ticket_title ?? '',
  status: r.status,
  confidence: r.confidence,
  kind: r.kind ?? '',
  requestedBy: r.requested_by ?? '',
  requestedAt: r.requested_at ?? '',
  deployer: r.deployer ?? '',
  liveAt: r.live_at ?? '',
  confirmComment: r.confirm_comment,
  leadMinutes: r.lead_minutes,
  revisions: r.revisions ?? '',
  files: r.files ?? '',
  reason: r.reason ?? '',
  confirmText: r.confirm_text ?? '',
  flags: r.flags ?? '',
  problemNote: r.problem_note ?? '',
  firstSeen: r.first_seen ?? '',
  review: r.review ? { decision: r.review.decision, note: r.review.note ?? '', by: r.review.reviewed_by, at: r.review.reviewed_at } : null,
});

export const reviewLive = (
  name: string,
  password: string,
  ticketNo: number,
  requestComment: number,
  decision: LiveDecision | 'clear',
  note: string,
) =>
  post<{ ok: boolean }>('/api/live-review', {
    name,
    password,
    ticket_number: ticketNo,
    request_comment: requestComment,
    decision,
    note,
  });
