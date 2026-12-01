import type { ActivityEvent } from './types';
import { istDay } from './week';

export type TicketBlock = { ticketNo: number; title: string; events: ActivityEvent[]; kind: string };
export type PersonRow = { username: string; name: string; total: number; days: Record<string, TicketBlock[]> };

// Strongest event type wins when one ticket has several events in a day
const RANK = ['closed', 'reopened', 'reassigned', 'status', 'comment', 'update'];
const rank = (k: string) => (RANK.indexOf(k) === -1 ? RANK.length : RANK.indexOf(k));

export function groupWeek(events: ActivityEvent[], days: string[]): PersonRow[] {
  const inWeek = new Set(days);
  const people = new Map<string, PersonRow>();
  for (const e of events) {
    const d = istDay(e.time);
    if (!inWeek.has(d)) continue;
    let p = people.get(e.username);
    if (!p) {
      p = { username: e.username, name: e.person, total: 0, days: {} };
      people.set(e.username, p);
    }
    p.total++;
    const list = (p.days[d] ??= []);
    let b = list.find((x) => x.ticketNo === e.ticketNo);
    if (!b) {
      b = { ticketNo: e.ticketNo, title: e.title, events: [], kind: e.kind };
      list.push(b);
    }
    b.events.push(e);
    if (rank(e.kind) < rank(b.kind)) b.kind = e.kind;
  }
  for (const p of people.values()) {
    for (const d of Object.keys(p.days)) {
      p.days[d].sort((a, b) => b.events.length - a.events.length || a.ticketNo - b.ticketNo);
    }
  }
  return [...people.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
}

export function weekStats(people: PersonRow[]) {
  const tickets = new Set<number>();
  let events = 0;
  let closed = 0;
  for (const p of people) {
    for (const blocks of Object.values(p.days)) {
      for (const b of blocks) {
        tickets.add(b.ticketNo);
        events += b.events.length;
        closed += b.events.filter((e) => e.kind === 'closed').length;
      }
    }
  }
  return { events, people: people.length, tickets: tickets.size, closed };
}

export const KIND_STYLE: Record<string, string> = {
  closed: 'bg-lime text-ink',
  reopened: 'bg-[#ffd9cc] text-[#8a2a0c]',
  reassigned: 'bg-[#dfe9fb] text-[#1f3a73]',
  status: 'bg-[#dfe9fb] text-[#1f3a73]',
  comment: 'bg-surface text-ink ring-1 ring-line shadow-sm',
  update: 'bg-surface text-muted ring-1 ring-line',
};
