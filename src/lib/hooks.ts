'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { errorText } from '@/lib/format';

const LIVE_REFRESH_MS = 20_000;

/** Runs [refresh] every 20 seconds while the tab is visible, and as soon as someone returns to it. */
export function useLiveRefresh(refresh: () => void, enabled = true) {
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  useEffect(() => {
    if (!enabled) return;
    const run = () => {
      if (document.visibilityState === 'visible') refreshRef.current();
    };
    const timer = setInterval(run, LIVE_REFRESH_MS);
    document.addEventListener('visibilitychange', run);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', run);
    };
  }, [enabled]);
}

/**
 * Loads data when a page opens and lets the page reload it later.
 * With `live`, it also keeps itself up to date in the background.
 */
export function useAsync<T>(loader: () => Promise<T>, deps: unknown[] = [], options: { live?: boolean } = {}) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  const latest = useRef(0); // only the newest request may change what is shown
  const inFlight = useRef(0);

  const run = useCallback(async (silent: boolean, background: boolean) => {
    const request = ++latest.current;
    inFlight.current++;
    if (!silent) setLoading(true);
    try {
      const next = await loaderRef.current();
      if (request !== latest.current) return;
      setData(next);
      setError(null);
    } catch (e) {
      // A failed background refresh keeps the current data; the next one tries again.
      if (request === latest.current && !background) setError(errorText(e));
    } finally {
      inFlight.current--;
      if (request === latest.current) setLoading(false);
    }
  }, []);

  const reload = useCallback((silent = false) => run(silent, false), [run]);

  useLiveRefresh(() => {
    if (inFlight.current === 0) run(true, true);
  }, options.live ?? false);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { reload(); }, deps);

  return { data, loading, error, reload, setData };
}
