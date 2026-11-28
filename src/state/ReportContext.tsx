import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { RangeKey, Ticket } from '../lib/types';
import { inRange, parseWorkbook } from '../lib/report';

type Source = { rows: Ticket[]; name: string; now: number };
type Notice = { kind: 'error' | 'ok'; text: string } | null;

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
  reset: () => void;
};

const Ctx = createContext<ReportCtx | null>(null);

export function ReportProvider({ children }: { children: ReactNode }) {
  const [source, setSource] = useState<Source | null>(null);
  const [range, setRange] = useState<RangeKey>('ALL');
  const [staleDays, setStaleDays] = useState(3);
  const [notice, setNotice] = useState<Notice>(null);

  const loadFile = useCallback(async (file: File) => {
    try {
      const rows = await parseWorkbook(file);
      if (!rows.length) {
        setNotice({ kind: 'error', text: 'No ticket rows found. Check that the column names match the report format.' });
        return;
      }
      setSource({ rows, name: file.name, now: Date.now() });
      setNotice({ kind: 'ok', text: `Loaded ${rows.length} tickets from ${file.name}.` });
    } catch {
      setNotice({ kind: 'error', text: 'Could not read this file. Use the .xlsx report made by the scraper.' });
    }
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
    () => ({ source, rows, now, range, setRange, staleDays, setStaleDays, notice, setNotice, loadFile, reset }),
    [source, rows, now, range, staleDays, notice, loadFile, reset],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useReport() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useReport must be used inside ReportProvider');
  return v;
}
