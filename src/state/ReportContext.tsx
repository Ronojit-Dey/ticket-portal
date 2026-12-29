import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import type { ActivityEvent, LiveChange, RangeKey, Ticket } from '../lib/types';
import { inRange, parseWorkbook } from '../lib/report';
import { fetchSnapshot, fromSnapshotRow } from '../lib/api';

export type Source = {
  rows: Ticket[];
  events: ActivityEvent[]; // activity from the uploaded file (empty for saved reports)
  live: LiveChange[]; // live changes from the uploaded file (empty for saved reports)
  name: string;
  now: number;
  origin: 'file' | 'saved';
  day: string; // YYYY-MM-DD the report belongs to
};
type Notice = { kind: 'error' | 'ok'; text: string } | null;
export type LoadResult = 'ok' | 'unauthorized' | 'empty' | 'error';

type ReportCtx = {
  source: Source | null;
  rows: Ticket[]; // rows inside the selected range
  now: number;
  range: RangeKey;
  setRange: (r: RangeKey) => void;
  staleDays: number;
  setStaleDays: (n: number) => void;
  notice: Notice;
  setNotice: (n: Notice) => void;
  loadFile: (f: File) => Promise<void>;
  loadSaved: (date?: string, password?: string) => Promise<LoadResult>;
  hasViewPassword: boolean;
  getViewPassword: () => string;
  setViewPassword: (pw: string) => void;
  savedDates: string[];
  reset: () => void;
};

const Ctx = createContext<ReportCtx | null>(null);

export function ReportProvider({ children }: { children: ReactNode }) {
  const [source, setSource] = useState<Source | null>(null);
  const [range, setRange] = useState<RangeKey>('ALL');
  const [staleDays, setStaleDays] = useState(3);
  const [notice, setNotice] = useState<Notice>(null);
  const [savedDates, setSavedDates] = useState<string[]>([]);
  const [hasViewPassword, setHasViewPassword] = useState(false);
  const viewPw = useRef(''); // kept in memory only, never stored

  const loadFile = useCallback(async (file: File) => {
    try {
      const { tickets: rows, events, live } = await parseWorkbook(file);
      if (!rows.length) {
        setNotice({ kind: 'error', text: 'No ticket rows found. Check that the column names match the report format.' });
        return;
      }
      const day = rows.find((r) => r.date)?.date ?? '';
      setSource({ rows, events, live, name: file.name, now: Date.now(), origin: 'file', day });
      const extra = [
        events.length ? `${events.length} activity events` : '',
        live.length ? `${live.length} live changes` : '',
      ].filter(Boolean);
      setNotice({
        kind: 'ok',
        text: `Loaded ${rows.length} tickets${extra.length ? ` and ${extra.join(' and ')}` : ''} from ${file.name}.`,
      });
    } catch {
      setNotice({ kind: 'error', text: 'Could not read this file. Use the .xlsx report made by the scraper.' });
    }
  }, []);

  const loadSaved = useCallback(async (date?: string, password?: string): Promise<LoadResult> => {
    const pw = password ?? viewPw.current;
    const res = await fetchSnapshot(pw, date);
    if (!res.ok) {
      if (res.status === 401) {
        viewPw.current = '';
        setHasViewPassword(false);
        return 'unauthorized';
      }
      setNotice({ kind: 'error', text: res.error });
      return 'error';
    }
    viewPw.current = pw;
    setHasViewPassword(true);
    setSavedDates(res.data.dates);
    const day = res.data.date ?? '';
    if (!res.data.rows.length) {
      setNotice({
        kind: 'error',
        text: date ? `No saved report for ${date}.` : 'Nothing has been saved yet.',
      });
      return 'empty';
    }
    // Idle times are measured from the end of that day (IST), not from today
    const endOfDay = new Date(`${day}T23:59:59+05:30`).getTime();
    setSource({
      rows: res.data.rows.map(fromSnapshotRow),
      events: [],
      live: [],
      name: `Saved report ${day}`,
      now: Math.min(endOfDay, Date.now()),
      origin: 'saved',
      day,
    });
    setNotice({ kind: 'ok', text: `Loaded ${res.data.rows.length} tickets saved for ${day}.` });
    return 'ok';
  }, []);

  const getViewPassword = useCallback(() => viewPw.current, []);
  const setViewPassword = useCallback((pw: string) => {
    viewPw.current = pw;
    setHasViewPassword(Boolean(pw));
  }, []);

  const reset = useCallback(() => {
    setSource(null);
    setNotice(null);
  }, []);

  const now = source?.now ?? 0;
  const rows = useMemo(
    () => (source ? source.rows.filter((t) => inRange(t, source.now, range)) : []),
    [source, range],
  );

  const value = useMemo(
    () => ({
      source, rows, now, range, setRange, staleDays, setStaleDays, notice, setNotice,
      loadFile, loadSaved, hasViewPassword, getViewPassword, setViewPassword, savedDates, reset,
    }),
    [source, rows, now, range, staleDays, notice, loadFile, loadSaved, hasViewPassword, getViewPassword, setViewPassword, savedDates, reset],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useReport() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useReport must be used inside ReportProvider');
  return v;
}
