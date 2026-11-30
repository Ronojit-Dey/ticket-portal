import { useMemo, useState, type FormEvent } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import Card from '../components/Card';
import ActivityGrid from '../components/ActivityGrid';
import { fieldClass, ghostBtn, primaryBtn } from '../components/Modal';
import { useEvents } from '../hooks/useEvents';
import { groupWeek, weekStats } from '../lib/activity';
import { addDays, istDay, mondayOf, rangeLabel, todayIST } from '../lib/week';

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl bg-surface-2 px-4 py-2.5">
      <p className="text-[11px] uppercase tracking-wider text-muted">{label}</p>
      <p className="text-xl font-semibold">{value}</p>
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
    setErr(r === 'unauthorized' ? 'Wrong password.' : r === 'error' ? 'Could not load activity. Try again.' : '');
  };
  return (
    <Card title="Enter the view password" subtitle="Activity is stored in the database and is protected.">
      <form onSubmit={submit} className="flex max-w-sm flex-col gap-3">
        <input
          type="password"
          value={pw}
          onChange={(e) => setPw(e.target.value)}
          placeholder="View password"
          autoComplete="new-password"
          className={fieldClass}
        />
        <p role="alert" className="min-h-5 text-sm text-[#c2410c]">
          {err}
        </p>
        <button type="submit" disabled={busy} className={`${primaryBtn} self-start`}>
          {busy ? 'Loading...' : 'View activity'}
        </button>
      </form>
    </Card>
  );
}

export default function Activity() {
  const today = todayIST();
  const [anchor, setAnchor] = useState(today);
  const start = mondayOf(anchor);
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(start, i)), [start]);
  const { status, events, latest, error, run } = useEvents(start, addDays(start, 7));
  const stats = useMemo(() => weekStats(groupWeek(events, days)), [events, days]);
  const latestDay = latest ? istDay(latest) : null;
  const round = 'grid size-10 place-items-center rounded-full bg-surface shadow-sm transition-colors hover:bg-surface-2';

  const controls = (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" aria-label="Previous week" onClick={() => setAnchor(addDays(start, -7))} className={round}>
        <ChevronLeft size={18} />
      </button>
      <button type="button" aria-label="Next week" onClick={() => setAnchor(addDays(start, 7))} className={round}>
        <ChevronRight size={18} />
      </button>
      <button type="button" onClick={() => setAnchor(today)} className={ghostBtn}>
        This week
      </button>
      <input
        type="date"
        aria-label="Jump to date"
        value={anchor}
        onChange={(e) => e.target.value && setAnchor(e.target.value)}
        className="rounded-full bg-surface px-3.5 py-2 text-sm shadow-sm outline-none"
      />
    </div>
  );

  return (
    <>
      <PageHeader title="Activity" subtitle="Who worked on what, day by day" actions={controls} />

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
        <Card
          title="Weekly timeline"
          subtitle={`${rangeLabel(days[0], days[6])}${status === 'loading' ? ' · loading...' : ''}`}
          action={
            <div className="hidden gap-2 md:flex">
              <Stat label="Events" value={stats.events} />
              <Stat label="People" value={stats.people} />
              <Stat label="Tickets" value={stats.tickets} />
              <Stat label="Closed" value={stats.closed} />
            </div>
          }
        >
          <div className={status === 'loading' ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
            <ActivityGrid days={days} events={events} today={today} />
          </div>
          {status === 'ok' && stats.events === 0 && latestDay && latestDay < days[0] && (
            <button type="button" onClick={() => setAnchor(latestDay)} className={`${ghostBtn} mx-auto mt-2 block`}>
              Jump to the latest activity ({latestDay})
            </button>
          )}
        </Card>
      )}
    </>
  );
}
