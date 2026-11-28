import { useReport } from '../state/ReportContext';
import { cx } from '../lib/cx';
import type { RangeKey } from '../lib/types';

const TABS: RangeKey[] = ['TODAY', '3D', '7D', 'ALL'];

export default function RangeTabs() {
  const { range, setRange } = useReport();
  return (
    <div role="tablist" aria-label="Time range" className="inline-flex rounded-full bg-surface p-1 shadow-sm">
      {TABS.map((t) => (
        <button
          key={t}
          role="tab"
          aria-selected={range === t}
          onClick={() => setRange(t)}
          className={cx(
            'rounded-full px-3.5 py-1.5 text-xs font-semibold tracking-wide transition-colors',
            range === t ? 'bg-ink text-white' : 'text-muted hover:text-ink',
          )}
        >
          {t}
        </button>
      ))}
    </div>
  );
}
