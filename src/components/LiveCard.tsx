import type { LiveChange } from '../lib/types';
import { DECISION_LABEL, FLAG_INFO, GROUP_STYLE, flagsOf, fmtLead, groupOf, prettyName, stamp } from '../lib/live';
import { cx } from '../lib/cx';

const SHOWN = ['problem_reported', 'generation_unconfirmed', 'slow', 'fix', 'redeploy', 'front_end_update', 'dev_link', 'taken_back', 'passed_on'];
const WARN = ['problem_reported', 'generation_unconfirmed', 'dev_link'];

export default function LiveCard({ change: c, onOpen }: { change: LiveChange; onOpen: (c: LiveChange) => void }) {
  const g = groupOf(c);
  const flags = flagsOf(c).filter((f) => SHOWN.includes(f));
  const kinds = c.kind.split(',').map((k) => k.trim()).filter(Boolean);
  const files = c.files ? c.files.split(';').filter(Boolean).length : 0;

  return (
    <button
      type="button"
      onClick={() => onOpen(c)}
      className={cx(
        'w-full rounded-2xl bg-surface p-4 text-left shadow-[0_1px_2px_rgba(16,19,17,0.04),0_8px_24px_rgba(16,19,17,0.05)] transition hover:-translate-y-px hover:shadow-[0_12px_28px_rgba(16,19,17,0.1)]',
        g === 'ignored' && 'opacity-60',
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold">
            #{c.ticketNo} <span className="font-normal">{c.title}</span>
          </p>
          <p className="mt-1 text-xs text-muted">
            {prettyName(c.requestedBy)} asked {stamp(c.requestedAt)} ·{' '}
            {c.liveAt ? (
              <>
                {prettyName(c.deployer)} reported {c.status === 'live' ? 'live' : 'done'} {stamp(c.liveAt)} ({fmtLead(c.leadMinutes)})
              </>
            ) : (
              <>waiting for {prettyName(c.deployer)}</>
            )}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          <span className={cx('rounded-full px-2.5 py-1 text-xs font-semibold', GROUP_STYLE[g].cls)}>{GROUP_STYLE[g].label}</span>
          {c.review ? (
            <span className="rounded-full bg-ink px-2 py-1 text-[11px] font-medium text-white" title={DECISION_LABEL[c.review.decision]}>
              Reviewed
            </span>
          ) : (
            <span className="text-[11px] text-muted">auto · {c.confidence}</span>
          )}
        </div>
      </div>

      {c.reason && <p className="mt-2 text-sm text-ink/80">{c.reason}</p>}

      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
        {kinds.map((k) => (
          <span key={k} className="rounded-full bg-surface-2 px-2 py-0.5 font-medium capitalize">
            {k}
          </span>
        ))}
        {files > 0 && <span className="rounded-full bg-surface-2 px-2 py-0.5">{files} {files === 1 ? 'file' : 'files'}</span>}
        {c.revisions && <span className="rounded-full bg-surface-2 px-2 py-0.5">rev {c.revisions}</span>}
        {flags.map((f) => (
          <span key={f} className={cx('rounded-full px-2 py-0.5 font-semibold', WARN.includes(f) ? 'bg-[#ffd9cc] text-[#8a2a0c]' : 'bg-[#dfe9fb] text-[#1f3a73]')}>
            {FLAG_INFO[f]?.[0] ?? f}
          </span>
        ))}
      </div>
    </button>
  );
}
