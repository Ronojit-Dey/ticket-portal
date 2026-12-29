import { useState, type FormEvent } from 'react';
import type { LiveChange, LiveDecision } from '../lib/types';
import { reviewLive } from '../lib/api';
import { DECISION_LABEL, FLAG_INFO, GROUP_STYLE, flagsOf, fmtLead, groupOf, prettyName, stamp, stampFull } from '../lib/live';
import { cx } from '../lib/cx';
import Modal, { fieldClass, ghostBtn, primaryBtn } from './Modal';

const OPTIONS: Array<[LiveDecision | 'clear', string]> = [
  ['confirmed_live', 'Went live'],
  ['verified', 'Verified working'],
  ['problem', 'Problem'],
  ['not_live', 'Not live'],
  ['clear', 'Clear my decision'],
];

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wider text-muted">{label}</dt>
      <dd className="mt-1 text-sm">{children}</dd>
    </div>
  );
}

function ReviewForm({ c, onSaved }: { c: LiveChange; onSaved: () => void }) {
  const [decision, setDecision] = useState<LiveDecision | 'clear' | ''>(c.review?.decision ?? '');
  const [note, setNote] = useState(c.review?.note ?? '');
  const [name, setName] = useState(() => {
    try {
      return localStorage.getItem('tc_name') ?? '';
    } catch {
      return '';
    }
  });
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!decision) return setErr('Choose a decision.');
    if (name.trim().length < 2 || !pw) return setErr('Enter your name and the upload password.');
    setBusy(true);
    setErr('');
    const res = await reviewLive(name.trim(), pw, c.ticketNo, c.requestComment, decision, note);
    setBusy(false);
    setPw('');
    if (!res.ok) return setErr(res.status === 401 ? 'Wrong password.' : res.error);
    try {
      localStorage.setItem('tc_name', name.trim());
    } catch {
      /* ignore */
    }
    onSaved();
  };

  return (
    <form onSubmit={submit} className="mt-1 flex flex-col gap-3 border-t border-line pt-4">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">Your decision</h3>
      {c.review && (
        <p className="text-sm">
          {DECISION_LABEL[c.review.decision]} · {c.review.by}
          {c.review.note ? ` · “${c.review.note}”` : ''}
        </p>
      )}
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Decision">
        {OPTIONS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={decision === key}
            onClick={() => setDecision(key)}
            className={cx(
              'rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors',
              decision === key ? 'border-ink bg-ink text-white' : 'border-line bg-surface hover:bg-surface-2',
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional)" maxLength={500} className={fieldClass} />
      <div className="grid gap-2 sm:grid-cols-2">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" autoComplete="name" className={fieldClass} />
        <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Upload password" autoComplete="new-password" className={fieldClass} />
      </div>
      <p role="alert" className="min-h-5 text-sm text-[#c2410c]">
        {err}
      </p>
      <div className="flex justify-end">
        <button type="submit" disabled={busy} className={primaryBtn}>
          {busy ? 'Saving...' : 'Save decision'}
        </button>
      </div>
    </form>
  );
}

export default function LiveDetail({ change, onClose, onSaved }: { change: LiveChange | null; onClose: () => void; onSaved: () => void }) {
  const c = change;
  const g = c ? groupOf(c) : 'live';
  return (
    <Modal open={c !== null} onClose={onClose} title={c ? `#${c.ticketNo} ${c.title}` : ''} size="lg">
      {c && (
        <div className="flex max-h-[72vh] flex-col gap-5 overflow-y-auto pr-1">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className={cx('rounded-full px-2.5 py-1 font-semibold', GROUP_STYLE[g].cls)}>{GROUP_STYLE[g].label}</span>
            <span className="rounded-full bg-surface-2 px-2.5 py-1">auto-detected · {c.confidence} confidence</span>
            {c.kind && <span className="rounded-full bg-surface-2 px-2.5 py-1 capitalize">{c.kind.replaceAll(',', ', ')}</span>}
          </div>

          <dl className="grid gap-4 sm:grid-cols-2">
            <Row label="Requested">
              {stampFull(c.requestedAt)}
              <br />
              <span className="text-muted">by {prettyName(c.requestedBy)} (comment {c.requestComment})</span>
            </Row>
            <Row label="Reported live">
              {c.liveAt ? stampFull(c.liveAt) : 'Not confirmed yet'}
              <br />
              <span className="text-muted">
                {c.liveAt ? `by ${prettyName(c.deployer)} (comment ${c.confirmComment ?? '-'}) · took ${fmtLead(c.leadMinutes)}` : `waiting for ${prettyName(c.deployer)}`}
              </span>
            </Row>
            {c.revisions && <Row label="Revisions">{c.revisions}</Row>}
            {c.reason && <Row label="Reason">{c.reason}</Row>}
            {c.confirmText && <Row label="Deployer’s reply">“{c.confirmText}”</Row>}
            <Row label="First noticed here">{stamp(c.firstSeen)} IST</Row>
          </dl>

          {c.files && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">Files</h3>
              <ul className="mt-1.5 flex flex-col gap-1 font-mono text-xs">
                {c.files.split(';').filter(Boolean).map((f) => (
                  <li key={f} className="rounded-lg bg-surface-2 px-2.5 py-1.5">
                    {f.trim()}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {c.problemNote && (
            <div className="rounded-2xl bg-[#ffe9e2] px-4 py-3 text-sm text-[#8a2a0c]">
              <p className="text-xs font-semibold uppercase tracking-wider">Possible problem</p>
              <p className="mt-1">{c.problemNote}</p>
            </div>
          )}

          {flagsOf(c).filter((f) => FLAG_INFO[f]).length > 0 && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">Why it is marked this way</h3>
              <ul className="mt-1.5 flex flex-col gap-1.5 text-sm">
                {flagsOf(c).filter((f) => FLAG_INFO[f]).map((f) => (
                  <li key={f}>
                    <span className="font-semibold">{FLAG_INFO[f][0]}.</span> <span className="text-muted">{FLAG_INFO[f][1]}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <ReviewForm key={`${c.ticketNo}:${c.requestComment}`} c={c} onSaved={onSaved} />
          <div className="flex justify-end">
            <button type="button" onClick={onClose} className={ghostBtn}>
              Close
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
