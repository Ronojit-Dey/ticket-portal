import { useState } from 'react';
import { cx } from '../lib/cx';

export type Slice = { key: string; label: string; value: number; color: string };

const R = 96;
const C = 2 * Math.PI * R;

export default function DonutChart({ slices }: { slices: Slice[] }) {
  const [active, setActive] = useState<string | null>(null);
  const total = slices.reduce((a, s) => a + s.value, 0);
  const visible = slices.filter((s) => s.value > 0);
  const gap = visible.length > 1 ? 4 : 0;
  const toggle = (key: string) => setActive((a) => (a === key ? null : key));
  const sel = slices.find((s) => s.key === active);

  let start = 0;
  const arcs = visible.map((s) => {
    const len = (s.value / total) * C;
    const arc = { ...s, dash: Math.max(len - gap, 0.5), start };
    start += len;
    return arc;
  });

  return (
    <div>
      <div className="relative mx-auto aspect-square w-full max-w-[280px]">
        <svg viewBox="0 0 260 260" className="size-full" role="img" aria-label="Ticket status breakdown">
          <circle cx="130" cy="130" r={R} fill="none" stroke="var(--color-surface-2)" strokeWidth="28" />
          {arcs.map((a) => {
            const on = active === a.key;
            return (
              <circle
                key={a.key}
                cx="130"
                cy="130"
                r={R}
                fill="none"
                stroke={a.color}
                strokeWidth={on ? 42 : 28}
                strokeDasharray={`${a.dash} ${C - a.dash}`}
                strokeDashoffset={-a.start}
                transform="rotate(-90 130 130)"
                opacity={active && !on ? 0.3 : 1}
                role="button"
                tabIndex={0}
                aria-label={`${a.label}: ${a.value}`}
                aria-pressed={on}
                className="cursor-pointer outline-none transition-[stroke-width,opacity] duration-300 focus-visible:opacity-80"
                onClick={() => toggle(a.key)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    toggle(a.key);
                  }
                }}
              />
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-widest text-muted">{sel ? sel.label : 'Total'}</p>
            <p className="text-5xl font-semibold tracking-tight">{sel ? sel.value : total}</p>
            {sel && total > 0 && (
              <p className="text-xs text-muted">{Math.round((sel.value / total) * 100)}% of tickets</p>
            )}
          </div>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {slices.map((s) => (
          <button
            key={s.key}
            onClick={() => toggle(s.key)}
            aria-pressed={active === s.key}
            className={cx(
              'inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
              active === s.key ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink hover:bg-surface-2',
            )}
          >
            <span className="size-2.5 rounded-full" style={{ background: s.color }} />
            {s.label} {s.value}
          </button>
        ))}
      </div>
    </div>
  );
}
