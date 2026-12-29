export type Ticket = {
  date: string; // YYYY-MM-DD, or '' when missing
  description: string;
  ticketNo: number;
  todayStatus: string;
  lastUpdated: string; // ISO timestamp, or '' when missing
  assignee: string;
  progress: string;
  status: 'Open' | 'Closed';
};

export type RangeKey = 'TODAY' | '3D' | '7D' | 'ALL';

export type ActivityEvent = {
  time: string; // ISO timestamp (UTC)
  ticketNo: number;
  commentNo: number;
  title: string;
  person: string; // display name
  username: string;
  kind: string; // comment | reassigned | status | closed | reopened | update
  detail: string;
};

export type LiveStatus = 'requested' | 'live' | 'unclear' | 'not_live' | 'passed_on';
export type LiveDecision = 'confirmed_live' | 'not_live' | 'problem' | 'verified';

/** One upload request and what became of it. Times are ISO (UTC), '' when unknown. */
export type LiveChange = {
  ticketNo: number;
  requestComment: number;
  title: string;
  status: LiveStatus;
  confidence: 'high' | 'medium' | 'low';
  kind: string;
  requestedBy: string;
  requestedAt: string;
  deployer: string;
  liveAt: string;
  confirmComment: number | null;
  leadMinutes: number | null;
  revisions: string;
  files: string;
  reason: string;
  confirmText: string;
  flags: string;
  problemNote: string;
  firstSeen: string;
  review: { decision: LiveDecision; note: string; by: string; at: string } | null;
};
