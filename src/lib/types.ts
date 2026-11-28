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
