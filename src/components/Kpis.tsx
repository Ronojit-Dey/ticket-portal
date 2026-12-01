import { Activity, CircleAlert, CircleCheck, CircleDot, Clock } from 'lucide-react';
import { useMemo } from 'react';
import { useReport } from '../state/ReportContext';
import { summarize } from '../lib/report';
import { cx } from '../lib/cx';

export default function Kpis() {
  const { rows, now, staleDays } = useReport();
  const s = useMemo(() => summarize(rows, now, staleDays), [rows, now, staleDays]);
  const pct = s.total ? Math.round((s.open / s.total) * 100) : 0;
  const items = [
    { label: 'Total tickets', value: s.total, note: 'Across the report', icon: Activity, warn: false },
    { label: 'Open', value: s.open, note: `${pct}% of pipeline`, icon: CircleDot, warn: false },
    { label: 'Closed', value: s.closed, note: `Close-rate ${s.rate}%`, icon: CircleCheck, warn: false },
    { label: 'Updated today', value: s.today, note: 'Active in last 24h', icon: Clock, warn: false },
    { label: `Stale > ${staleDays}d`, value: s.stale, note: 'Needs attention', icon: CircleAlert, warn: true },
  ];
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
      {items.map(({ label, value, note, icon: Icon, warn }) => (
        <div
          key={label}
          className={cx(
            'rounded-card p-5 shadow-[0_1px_2px_rgba(16,19,17,0.04),0_12px_32px_rgba(16,19,17,0.06)]',
            warn && value > 0 ? 'bg-[#fff1ec]' : 'bg-surface',
          )}
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-wider text-muted">{label}</p>
            <span
              className={cx(
                'grid size-8 shrink-0 place-items-center rounded-full',
                warn && value > 0 ? 'bg-ember/15 text-ember' : 'bg-surface-2 text-ink',
              )}
            >
              <Icon size={16} />
            </span>
          </div>
          <p className="mt-4 text-4xl font-semibold tracking-tight">{value}</p>
          <p className={cx('mt-1 text-xs', warn && value > 0 ? 'text-ember' : 'text-muted')}>{note}</p>
        </div>
      ))}
    </div>
  );
}
