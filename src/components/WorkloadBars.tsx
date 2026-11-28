type Row = { name: string; open: number; closed: number; total: number };

export default function WorkloadBars({ rows }: { rows: Row[] }) {
  if (!rows.length) return <p className="py-16 text-center text-sm text-muted">No data in this range</p>;
  const max = Math.max(1, ...rows.map((r) => r.total));
  return (
    <div>
      <div className="flex h-60 items-stretch gap-3 overflow-x-auto pb-1">
        {rows.map((r) => (
          <div
            key={r.name}
            title={`${r.name}: ${r.open} open, ${r.closed} closed`}
            className="flex min-w-[56px] flex-1 flex-col items-center gap-2"
          >
            <span className="rounded-full border border-line bg-surface px-2.5 py-0.5 text-xs font-semibold">
              {r.total}
            </span>
            <div className="flex min-h-0 w-full max-w-[64px] flex-1 flex-col justify-end rounded-full bg-surface-2">
              <div className="flex flex-col overflow-hidden rounded-full" style={{ height: `${(r.total / max) * 100}%` }}>
                <div className="bg-ink" style={{ flex: r.open }} />
                <div className="bg-lime" style={{ flex: r.closed }} />
              </div>
            </div>
            <span className="max-w-full truncate text-xs text-muted">{r.name.split(' ')[0]}</span>
          </div>
        ))}
      </div>
      <div className="mt-4 flex justify-center gap-4 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-ink" />
          Open
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-lime" />
          Closed
        </span>
      </div>
    </div>
  );
}
