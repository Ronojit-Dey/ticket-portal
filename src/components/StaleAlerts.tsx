import { useMemo } from 'react';
import { useReport } from '../state/ReportContext';
import { idleDays, isStale } from '../lib/report';
import Card from './Card';
import { useTicketDialog } from '../state/TicketDialogContext';

export default function StaleAlerts() {
  const { rows, now, staleDays, setStaleDays } = useReport();
  const openTicket = useTicketDialog();
  const stale = useMemo(
    () => rows.filter((t) => isStale(t, now, staleDays)).sort((a, b) => idleDays(b, now) - idleDays(a, now)),
    [rows, now, staleDays],
  );
  return (
    <Card
      title="Stale ticket alerts"
      subtitle={`Open tickets idle for more than ${staleDays} days`}
      action={
        <span className="rounded-full bg-ember/15 px-2.5 py-1 text-xs font-semibold text-ember">{stale.length} flagged</span>
      }
    >
      <label className="block text-xs text-muted">
        <span className="mb-1 flex justify-between">
          <span>Threshold</span>
          <span className="font-semibold text-ink">{staleDays} days</span>
        </span>
        <input
          type="range"
          min={1}
          max={30}
          value={staleDays}
          onChange={(e) => setStaleDays(Number(e.target.value))}
          className="w-full accent-ember"
        />
      </label>
      <ul className="mt-3 flex max-h-64 flex-col gap-2 overflow-y-auto">
        {stale.length === 0 && <li className="py-6 text-center text-sm text-muted">Nothing stale</li>}
        {stale.map((t) => (
          <li key={t.ticketNo} className="flex items-center justify-between gap-3 rounded-2xl bg-surface-2 px-3.5 py-2.5">
            <div className="min-w-0">
              <button
                type="button"
                onClick={() => openTicket(t)}
                className="line-clamp-2 text-left text-sm font-medium hover:underline"
              >
                {t.description}
              </button>
              <p className="text-xs text-muted">
                #{t.ticketNo} · {t.assignee}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-base font-semibold text-ember">{Math.floor(idleDays(t, now))}d</p>
              <p className="text-[10px] uppercase tracking-wider text-muted">idle</p>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
