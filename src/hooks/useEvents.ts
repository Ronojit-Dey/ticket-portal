import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchEvents, fromEventRow } from '../lib/api';
import type { ActivityEvent } from '../lib/types';
import { useReport } from '../state/ReportContext';

type State = {
  status: 'locked' | 'loading' | 'ok' | 'error';
  events: ActivityEvent[];
  latest: string | null;
  error: string;
};

/** Loads saved activity for [from, to) (YYYY-MM-DD, IST days). Needs the view password. */
export function useEvents(from: string, to: string) {
  const { getViewPassword, setViewPassword } = useReport();
  const [state, setState] = useState<State>({ status: 'loading', events: [], latest: null, error: '' });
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
      const res = await fetchEvents(pw, from, to);
      if (id !== req.current) return 'ok'; // a newer request replaced this one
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
      setState({ status: 'ok', events: res.data.events.map(fromEventRow), latest: res.data.latest, error: '' });
      return 'ok';
    },
    [from, to, getViewPassword, setViewPassword],
  );

  useEffect(() => {
    void run();
  }, [run]);

  return { ...state, run };
}
