import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CalendarDays, ChevronDown, Download, Send } from 'lucide-react';
import { useReport } from '../state/ReportContext';
import { sendSnapshot } from '../lib/api';
import { exportReport } from '../lib/exporter';
import UploadButton from './UploadButton';
import Modal, { fieldClass, ghostBtn, primaryBtn } from './Modal';

function ViewForm({ date, onClose }: { date: string; onClose: () => void }) {
  const { loadSaved } = useReport();
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!pw) return setErr('Enter the view password.');
    setBusy(true);
    setErr('');
    const r = await loadSaved(date || undefined, pw);
    setBusy(false);
    if (r === 'unauthorized') {
      setPw('');
      setErr('Wrong password.');
    } else onClose();
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <p className="text-sm text-muted">
        {date ? `Load the report saved for ${date}.` : 'Load the latest saved report.'}
      </p>
      <input
        type="password"
        value={pw}
        onChange={(e) => setPw(e.target.value)}
        placeholder="View password"
        autoComplete="new-password"
        autoFocus
        className={fieldClass}
      />
      <p role="alert" className="min-h-5 text-sm text-[#c2410c]">
        {err}
      </p>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className={ghostBtn}>
          Cancel
        </button>
        <button type="submit" disabled={busy} className={primaryBtn}>
          {busy ? 'Loading...' : 'View'}
        </button>
      </div>
    </form>
  );
}

function SendForm({ onClose }: { onClose: () => void }) {
  const { source } = useReport();
  const [name, setName] = useState(() => {
    try {
      return localStorage.getItem('tc_name') ?? '';
    } catch {
      return '';
    }
  });
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  if (!source) return null;

  const extras = (ev: number, lv: number) =>
    [ev ? `${ev} activity events` : '', lv ? `${lv} live changes` : ''].filter(Boolean).join(' and ');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (msg?.ok) return onClose();
    if (!source.day) return setMsg({ ok: false, text: 'The Date column is empty, so this report cannot be saved.' });
    if (name.trim().length < 2 || !pw) return setMsg({ ok: false, text: 'Enter your name and the upload password.' });
    setBusy(true);
    setMsg(null);
    const res = await sendSnapshot(name.trim(), pw, source.day, source.rows, source.events, source.live, source.name);
    setBusy(false);
    setPw('');
    if (!res.ok) return setMsg({ ok: false, text: res.status === 401 ? 'Wrong password.' : res.error });
    try {
      localStorage.setItem('tc_name', name.trim());
    } catch {
      /* ignore */
    }
    const more = extras(res.data.events, res.data.live);
    setMsg({ ok: true, text: `Saved ${res.data.saved} tickets${more ? ` and ${more}` : ''} for ${source.day}.` });
  };

  const more = extras(source.events.length, source.live.length);
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <p className="text-sm text-muted">
        Send {source.rows.length} tickets{more ? ` and ${more}` : ''} dated {source.day || '(no date)'}? Sending the same
        date again replaces that day.
      </p>
      {!msg?.ok && (
        <>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" autoComplete="name" className={fieldClass} />
          <input
            type="password"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            placeholder="Upload password"
            autoComplete="new-password"
            className={fieldClass}
          />
        </>
      )}
      <p role="status" className={`min-h-5 text-sm ${msg?.ok ? 'text-[#3d6b00]' : 'text-[#c2410c]'}`}>
        {msg?.text}
      </p>
      <div className="flex justify-end gap-2">
        {!msg?.ok && (
          <button type="button" onClick={onClose} className={ghostBtn}>
            Cancel
          </button>
        )}
        <button type="submit" disabled={busy} className={primaryBtn}>
          {msg?.ok ? 'Close' : busy ? 'Sending...' : 'Send'}
        </button>
      </div>
    </form>
  );
}

function ExportMenu() {
  const { source } = useReport();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', away);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  if (!source) return null;
  const go = async (fmt: 'xlsx' | 'csv') => {
    setOpen(false);
    await exportReport(source.rows, source.day, fmt);
  };
  const item = 'block w-full rounded-xl px-3 py-2 text-left text-sm hover:bg-surface-2';

  return (
    <div ref={ref} className="relative">
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={`${ghostBtn} inline-flex items-center gap-2`}>
        <Download size={16} />
        Export
        <ChevronDown size={14} />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-40 mt-2 min-w-[170px] rounded-2xl bg-surface p-1.5 shadow-xl ring-1 ring-line">
          <button role="menuitem" className={item} onClick={() => go('xlsx')}>
            Excel (.xlsx)
          </button>
          <button role="menuitem" className={item} onClick={() => go('csv')}>
            CSV (.csv)
          </button>
        </div>
      )}
    </div>
  );
}

export default function ReportActions() {
  const { source, savedDates, loadSaved, hasViewPassword } = useReport();
  const [date, setDate] = useState('');
  const [viewOpen, setViewOpen] = useState(false);
  const [sendOpen, setSendOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (source?.origin === 'saved') setDate(source.day);
  }, [source]);

  const load = async () => {
    if (!hasViewPassword) return setViewOpen(true);
    setBusy(true);
    const r = await loadSaved(date || undefined);
    setBusy(false);
    if (r === 'unauthorized') setViewOpen(true);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex items-center gap-1 rounded-full bg-surface p-1 pl-3.5 shadow-sm">
        <CalendarDays size={16} className="text-muted" />
        <input
          type="date"
          aria-label="Saved report date"
          value={date}
          max={savedDates[0]}
          onChange={(e) => setDate(e.target.value)}
          className="bg-transparent px-1 py-1.5 text-sm outline-none"
        />
        <button type="button" onClick={load} disabled={busy} className="rounded-full bg-lime px-3.5 py-1.5 text-sm font-semibold text-ink hover:brightness-95 disabled:opacity-60">
          {busy ? 'Loading...' : 'Load saved'}
        </button>
      </div>

      <UploadButton />

      {source?.origin === 'file' && (
        <button type="button" onClick={() => setSendOpen(true)} className={`${ghostBtn} inline-flex items-center gap-2`}>
          <Send size={16} />
          Send to database
        </button>
      )}
      <ExportMenu />

      <Modal open={viewOpen} onClose={() => setViewOpen(false)} title="View saved reports">
        <ViewForm date={date} onClose={() => setViewOpen(false)} />
      </Modal>
      <Modal open={sendOpen} onClose={() => setSendOpen(false)} title="Send to database">
        <SendForm onClose={() => setSendOpen(false)} />
      </Modal>
    </div>
  );
}
