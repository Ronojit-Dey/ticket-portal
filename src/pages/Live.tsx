import { useMemo, useState, type FormEvent } from 'react';
import { Search } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import Card from '../components/Card';
import LiveCard from '../components/LiveCard';
import LiveDetail from '../components/LiveDetail';
import { fieldClass, primaryBtn } from '../components/Modal';
import { useLive } from '../hooks/useLive';
import { dayOf, fmtLead, groupOf, whenOf, wentLive, type Group } from '../lib/live';
import { dayLabel } from '../lib/week';
import { cx } from '../lib/cx';
import type { LiveChange } from '../lib/types';

type Tab = 'all' | Exclude<Group, 'ignored'>;
const TABS: Array<[Tab, string]> = [['all', 'All'], ['going', 'Going live'], ['live', 'Went live'], ['attention', 'Needs attention']];
const RANGES = [7, 14, 30, 90];

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-2xl bg-surface-2 px-4 py-3">
      <p className="text-[11px] uppercase tracking-wider text-muted">{label}</p>
      <p className="text-2xl font-semibold">{value}</p>
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}

function Unlock({ onSubmit }: { onSubmit: (pw: string) => Promise<string> }) {
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!pw) return setErr('Enter the view password.');
    setBusy(true);
    const r = await onSubmit(pw);
    setBusy(false);
    setPw('');
    setErr(r === 'unauthorized' ? 'Wrong password.' : r === 'error' ? 'Could not load live changes. Try again.' : '');
  };
  return (
    <Card title="Enter the view password" subtitle="Live changes are stored in the database and are protected.">
      <form onSubmit={submit} className="flex max-w-sm flex-col gap-3">
        <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="View password" autoComplete="new-password" className={fieldClass} />
        <p role="alert" className="min-h-5 text-sm text-[#c2410c]">
          {err}
        </p>
        <button type="submit" disabled={busy} className={`${primaryBtn} self-start`}>
          {busy ? 'Loading...' : 'View live changes'}
        </button>
      </form>
    </Card>
  );
}

export default function Live() {
  const [days, setDays] = useState(14);
  const { status, changes, error, run } = useLive(days);
  const [tab, setTab] = useState<Tab>('all');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<LiveChange | null>(null);

  const stats = useMemo(() => {
    const leads = changes.filter(wentLive).map((c) => c.leadMinutes).filter((n): n is number => n !== null).sort((a, b) => a - b);
    return {
      going: changes.filter((c) => groupOf(c) === 'going').length,
      went: changes.filter(wentLive).length,
      attention: changes.filter((c) => groupOf(c) === 'attention').length,
      median: leads.length ? leads[Math.floor(leads.length / 2)] : null,
    };
  }, [changes]);

  const days_ = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = changes.filter(
      (c) =>
        (tab === 'all' || groupOf(c) === tab) &&
        (!needle || `${c.ticketNo} ${c.title} ${c.requestedBy} ${c.deployer} ${c.files} ${c.reason} ${c.revisions}`.toLowerCase().includes(needle)),
    );
    const map = new Map<string, LiveChange[]>();
    for (const c of list.sort((a, b) => whenOf(b).localeCompare(whenOf(a)))) {
      const k = dayOf(c);
      map.set(k, [...(map.get(k) ?? []), c]);
    }
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [changes, tab, q]);

  const range = (
    <div role="group" aria-label="Range" className="inline-flex rounded-full bg-surface p-1 shadow-sm">
      {RANGES.map((d) => (
        <button
          key={d}
          type="button"
          onClick={() => setDays(d)}
          aria-pressed={days === d}
          className={cx('rounded-full px-3.5 py-1.5 text-xs font-semibold', days === d ? 'bg-ink text-white' : 'text-muted hover:text-ink')}
        >
          {d}D
        </button>
      ))}
    </div>
  );

  return (
    <>
      <PageHeader title="Live changes" subtitle="What went live, when, and what needed attention" actions={range} />

      {status === 'locked' && <Unlock onSubmit={run} />}
      {status === 'error' && (
        <div role="alert" className="mb-4 rounded-2xl bg-[#ffe9e2] px-4 py-3 text-sm text-[#9a2a0c]">
          {error}{' '}
          <button type="button" className="font-semibold underline" onClick={() => run()}>
            Retry
          </button>
        </div>
      )}

      {(status === 'ok' || status === 'loading') && (
        <div className={status === 'loading' ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Going live" value={stats.going} hint="waiting for the deployer" />
            <Stat label="Went live" value={stats.went} hint={`last ${days} days`} />
            <Stat label="Needs attention" value={stats.attention} hint="problems or unclear" />
            <Stat label="Median time to live" value={fmtLead(stats.median)} />
          </div>

          <div className="mb-4 flex flex-wrap items-center gap-2">
            <div role="tablist" className="inline-flex rounded-full bg-surface p-1 shadow-sm">
              {TABS.map(([key, label]) => (
                <button
                  key={key}
                  role="tab"
                  aria-selected={tab === key}
                  onClick={() => setTab(key)}
                  className={cx('rounded-full px-3.5 py-1.5 text-xs font-semibold', tab === key ? 'bg-ink text-white' : 'text-muted hover:text-ink')}
                >
                  {label}
                </button>
              ))}
            </div>
            <label className="relative min-w-[200px] flex-1 sm:max-w-sm">
              <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search ticket, person, file, reason..." className={cx(fieldClass, 'pl-10')} />
            </label>
          </div>

          {days_.length === 0 && status === 'ok' && (
            <Card className="py-14 text-center text-sm text-muted">
              No live changes in this range yet. They appear after the daily report is uploaded with the “Send to database” button.
            </Card>
          )}

          <div className="flex flex-col gap-6">
            {days_.map(([day, list]) => (
              <section key={day}>
                <h2 className="mb-2 flex items-baseline gap-2 text-sm font-semibold">
                  {day === 'unknown' ? 'Unknown date' : dayLabel(day)}
                  <span className="text-xs font-normal text-muted">{list.length} {list.length === 1 ? 'change' : 'changes'}</span>
                </h2>
                <div className="flex flex-col gap-2.5">
                  {list.map((c) => (
                    <LiveCard key={`${c.ticketNo}:${c.requestComment}`} change={c} onOpen={setOpen} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>
      )}

      <LiveDetail
        change={open}
        onClose={() => setOpen(null)}
        onSaved={() => {
          setOpen(null);
          void run();
        }}
      />
    </>
  );
}
