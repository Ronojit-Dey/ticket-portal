import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchLive, fromLiveRow } from '../lib/api';
import type { LiveChange } from '../lib/types';
import { useReport } from '../state/ReportContext';

type State = { status: 'locked' | 'loading' | 'ok' | 'error'; changes: LiveChange[]; error: string };

/** Loads saved live changes for the last `days` days. Needs the view password. */
export function useLive(days: number) {
  const { getViewPassword, setViewPassword } = useReport();
  const [state, setState] = useState<State>({ status: 'loading', changes: [], error: '' });
  const req = useRef(0);

  const run = useCallback(
    async (password?: string): Promise<'ok' | 'unauthorized' | 'error' | 'locked'> => {
      const pw = password ?? getViewPassword();
      if (!pw) {
        setState((s) => ({ ...s, status: 'locked' }));
        return 'locked';
      }
      const id = ++req.current;
      // Stay on the unlock card while checking a typed password, so a wrong one can show its message
      setState((s) => (s.status === 'locked' ? { ...s, error: '' } : { ...s, status: 'loading', error: '' }));
      const res = await fetchLive(pw, days);
      if (id !== req.current) return 'ok';
      if (!res.ok) {
        if (res.status === 401) {
          setViewPassword('');
          setState((s) => ({ ...s, status: 'locked' }));
          return 'unauthorized';
        }
        setState((s) => ({ ...s, status: 'error', error: res.error }));
        return 'error';
      }
      setViewPassword(pw);
      setState({ status: 'ok', changes: res.data.changes.map(fromLiveRow), error: '' });
      return 'ok';
    },
    [days, getViewPassword, setViewPassword],
  );

  useEffect(() => {
    void run();
  }, [run]);

  return { ...state, run };
}
