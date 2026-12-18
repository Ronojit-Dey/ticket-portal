import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useReport } from '../state/ReportContext';
import { initials, ms, relTime } from '../lib/report';
import Card from './Card';
import ExpandableText from './ExpandableText';
import { useTicketDialog } from '../state/TicketDialogContext';
import { cx } from '../lib/cx';

const field =
  'rounded-full border border-line bg-surface px-3.5 py-2 text-sm outline-none focus-visible:border-ink';

export default function Ledger({ limit }: { limit?: number }) {
  const { rows, now } = useReport();
  const openTicket = useTicketDialog();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [owner, setOwner] = useState('all');
  const [sort, setSort] = useState<'recent' | 'oldest'>('recent');

  const owners = useMemo(() => [...new Set(rows.map((r) => r.assignee))].sort(), [rows]);
  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const out = rows.filter(
      (r) =>
        (status === 'all' || r.status === status) &&
        (owner === 'all' || r.assignee === owner) &&
        (!needle || `${r.ticketNo} ${r.description} ${r.assignee} ${r.progress}`.toLowerCase().includes(needle)),
    );
    out.sort((a, b) => (sort === 'recent' ? ms(b) - ms(a) : ms(a) - ms(b)));
    return out;
  }, [rows, q, status, owner, sort]);
  const shown = limit ? list.slice(0, limit) : list;

  return (
    <Card
      title="Ticket ledger"
      subtitle={`${shown.length} of ${rows.length} tickets`}
      action={
        limit && list.length > limit ? (
          <Link to="/tickets" className="text-xs font-semibold underline underline-offset-4">
            View all
          </Link>
        ) : undefined
      }
    >
      <div className="mb-4 flex flex-wrap gap-2">
        <label className="relative min-w-[200px] flex-1">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search ticket, description, owner..."
            className={cx(field, 'w-full pl-10')}
          />
        </label>
        <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className={field}>
          <option value="all">All status</option>
          <option value="Open">Open</option>
          <option value="Closed">Closed</option>
        </select>
        <select aria-label="Assignee" value={owner} onChange={(e) => setOwner(e.target.value)} className={field}>
          <option value="all">All assignees</option>
          {owners.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
        <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as 'recent' | 'oldest')} className={field}>
          <option value="recent">Most recent</option>
          <option value="oldest">Oldest first</option>
        </select>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead>
            <tr className="text-[11px] uppercase tracking-wider text-muted">
              <th className="px-2 py-2 font-medium">Ticket</th>
              <th className="px-2 py-2 font-medium">Description</th>
              <th className="px-2 py-2 font-medium">Today</th>
              <th className="px-2 py-2 font-medium">Updated</th>
              <th className="px-2 py-2 font-medium">Owner</th>
              <th className="px-2 py-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((t) => (
              <tr key={t.ticketNo} className="border-t border-line align-top">
                <td className="px-2 py-3 font-semibold">{t.ticketNo}</td>
                <td className="px-2 py-3">
                  <button
                    type="button"
                    onClick={() => openTicket(t)}
                    className="text-left font-medium underline-offset-2 hover:underline"
                  >
                    {t.description}
                  </button>
                  <ExpandableText text={t.progress} lines={2} className="mt-0.5 max-w-[460px] text-xs text-muted" />
                </td>
                <td className="px-2 py-3">
                  <span
                    className={cx(
                      'whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium',
                      /^new/i.test(t.todayStatus) ? 'bg-lime text-ink' : 'bg-surface-2 text-muted',
                    )}
                  >
                    {t.todayStatus || '-'}
                  </span>
                </td>
                <td className="whitespace-nowrap px-2 py-3 text-xs text-muted">{relTime(t, now)}</td>
                <td className="whitespace-nowrap px-2 py-3">
                  <span className="mr-2 inline-grid size-7 place-items-center rounded-full bg-ink text-[10px] font-semibold text-white">
                    {initials(t.assignee)}
                  </span>
                  {t.assignee}
                </td>
                <td className="px-2 py-3">
                  <span
                    className={cx(
                      'rounded-full px-2.5 py-1 text-xs font-medium',
                      t.status === 'Closed' ? 'bg-surface-2 text-muted' : 'bg-ink text-white',
                    )}
                  >
                    {t.status}
                  </span>
                </td>
              </tr>
            ))}
            {shown.length === 0 && (
              <tr>
                <td colSpan={6} className="py-10 text-center text-muted">
                  No matching tickets
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
