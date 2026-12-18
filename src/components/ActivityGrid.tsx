import { useMemo, useState } from 'react';
import type { ActivityEvent } from '../lib/types';
import { KIND_STYLE, groupWeek, type PersonRow } from '../lib/activity';
import { dayLabel, istTime } from '../lib/week';
import { initials } from '../lib/report';
import { cx } from '../lib/cx';
import Modal from './Modal';

const MAX_CHIPS = 3;
const isWeekend = (d: string) => [0, 6].includes(new Date(`${d}T00:00:00Z`).getUTCDay());

type Open = { person: PersonRow; day: string } | null;

export default function ActivityGrid({ days, events, today }: { days: string[]; events: ActivityEvent[]; today: string }) {
  const people = useMemo(() => groupWeek(events, days), [events, days]);
  const [open, setOpen] = useState<Open>(null);
  const blocks = open ? (open.person.days[open.day] ?? []) : [];

  if (!people.length) {
    return <p className="py-14 text-center text-sm text-muted">No activity recorded for this week.</p>;
  }

  return (
    <>
      <div className="overflow-x-auto">
        <div className="grid min-w-[1020px] grid-cols-[190px_repeat(7,minmax(118px,1fr))] gap-1.5">
          <div />
          {days.map((d) => (
            <div
              key={d}
              className={cx(
                'rounded-xl py-2 text-center text-xs font-semibold',
                d === today ? 'bg-ink text-white' : isWeekend(d) ? 'bg-surface-2 text-muted' : 'bg-surface-2',
              )}
            >
              {dayLabel(d)}
            </div>
          ))}

          {people.map((p) => (
            <PersonLine key={p.username} p={p} days={days} today={today} onOpen={(day) => setOpen({ person: p, day })} />
          ))}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-3 text-xs text-muted">
        {(['comment', 'reassigned', 'closed', 'reopened'] as const).map((k) => (
          <span key={k} className="inline-flex items-center gap-1.5">
            <span className={cx('size-3 rounded', KIND_STYLE[k])} />
            {k === 'comment' ? 'Comment' : k === 'reassigned' ? 'Reassigned' : k === 'closed' ? 'Closed' : 'Reopened'}
          </span>
        ))}
      </div>

      <Modal
        open={open !== null}
        onClose={() => setOpen(null)}
        title={open ? `${open.person.name} · ${dayLabel(open.day)}` : ''}
        size="lg"
      >
        <div className="flex max-h-[65vh] flex-col gap-5 overflow-y-auto pr-1">
          {blocks.map((b) => (
            <section key={b.ticketNo}>
              <h3 className="text-sm font-semibold">
                #{b.ticketNo} <span className="font-normal text-muted">{b.title}</span>
              </h3>
              <ul className="mt-2 flex flex-col gap-2">
                {b.events.map((e) => (
                  <li key={e.commentNo} className="flex items-start gap-3 text-sm">
                    <span className="w-12 shrink-0 pt-0.5 text-xs text-muted">{istTime(e.time)}</span>
                    <span className={cx('rounded-full px-2 py-0.5 text-[11px] font-medium', KIND_STYLE[e.kind] ?? KIND_STYLE.update)}>
                      {e.kind}
                    </span>
                    <span className="min-w-0 whitespace-pre-line break-words text-muted">{e.detail || '-'}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </Modal>
    </>
  );
}

function PersonLine({ p, days, today, onOpen }: { p: PersonRow; days: string[]; today: string; onOpen: (day: string) => void }) {
  return (
    <>
      <div className="flex items-center gap-3 rounded-xl bg-surface-2 p-2.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ink text-[11px] font-semibold text-white">
          {initials(p.name)}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{p.name}</p>
          <p className="text-xs text-muted">
            {p.total} {p.total === 1 ? 'event' : 'events'}
          </p>
        </div>
      </div>
      {days.map((d) => {
        const list = p.days[d] ?? [];
        return (
          <div
            key={d}
            className={cx(
              'flex min-h-[76px] flex-col gap-1 rounded-xl p-1.5',
              isWeekend(d) ? 'hatch bg-surface-2' : d === today ? 'bg-lime/20' : 'bg-surface-2/60',
            )}
          >
            {list.slice(0, MAX_CHIPS).map((b) => (
              <button
                key={b.ticketNo}
                type="button"
                onClick={() => onOpen(d)}
                title={`#${b.ticketNo} ${b.title}`}
                className={cx(
                  'flex w-full items-start justify-between gap-1.5 rounded-lg px-2 py-1 text-left text-[11px] font-medium transition hover:brightness-95',
                  KIND_STYLE[b.kind] ?? KIND_STYLE.update,
                )}
              >
                <span className="line-clamp-2 break-words">
                  #{b.ticketNo} {b.title}
                </span>
                <span className="shrink-0 opacity-60">{b.events.length}</span>
              </button>
            ))}
            {list.length > MAX_CHIPS && (
              <button type="button" onClick={() => onOpen(d)} className="px-1 text-left text-[11px] font-semibold text-muted underline underline-offset-2">
                +{list.length - MAX_CHIPS} more
              </button>
            )}
          </div>
        );
      })}
    </>
  );
}
