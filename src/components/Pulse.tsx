import { useMemo } from 'react';
import { useReport } from '../state/ReportContext';
import { ms, relTime } from '../lib/report';
import Card from './Card';

export default function Pulse() {
  const { rows, now } = useReport();
  const items = useMemo(
    () => rows.filter((t) => /^new/i.test(t.todayStatus)).sort((a, b) => ms(b) - ms(a)).slice(0, 6),
    [rows],
  );
  return (
    <Card
      title="Today’s pulse"
      subtitle="Latest forward motion"
      action={<span className="rounded-full bg-lime px-2.5 py-1 text-xs font-semibold text-ink">{items.length} live</span>}
    >
      <ol className="flex flex-col gap-4">
        {items.length === 0 && <li className="py-6 text-center text-sm text-muted">No updates in this range</li>}
        {items.map((t) => (
          <li key={t.ticketNo} className="relative border-l-2 border-line pl-4">
            <span className="absolute -left-[5px] top-1.5 size-2 rounded-full bg-ink" />
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm font-semibold leading-snug">{t.description}</p>
              <span className="shrink-0 text-xs font-semibold text-muted">#{t.ticketNo}</span>
            </div>
            <p className="mt-0.5 line-clamp-2 text-xs text-muted">{t.progress}</p>
            <p className="mt-1 text-[11px] uppercase tracking-wider text-muted/80">{relTime(t, now)}</p>
          </li>
        ))}
      </ol>
    </Card>
  );
}
