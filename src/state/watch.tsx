import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { addWatched, decodeWatchSettings, DEFAULT_WATCH_SETTINGS, removeWatched, type AddResult, type WatchSettings } from '../lib/watchlist';

/** Followed trains and the "Mindestens … Mitreisende" setting. Stored only on this device. */
const WATCH_KEY = 'zuegig.watch.v1';

type WatchContextValue = WatchSettings & {
  add: (key: string) => AddResult;
  remove: (key: string) => void;
  setMinRiders: (n: number) => void;
};

const WatchContext = createContext<WatchContextValue | null>(null);

export function WatchProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<WatchSettings>(DEFAULT_WATCH_SETTINGS);
  const ref = useRef(settings);

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(WATCH_KEY)
      .then((raw) => {
        if (cancelled || !raw) return;
        const loaded = decodeWatchSettings(safeParse(raw));
        ref.current = loaded;
        setSettings(loaded);
      })
      .catch((e) => console.warn('[zuegig] watch', e));
    return () => {
      cancelled = true;
    };
  }, []);

  const save = useCallback((next: WatchSettings) => {
    ref.current = next;
    setSettings(next);
    AsyncStorage.setItem(WATCH_KEY, JSON.stringify(next)).catch((e) => console.warn('[zuegig] watch', e));
  }, []);

  const add = useCallback(
    (key: string) => {
      const result = addWatched(ref.current, key);
      if (result.ok) save(result.settings);
      return result;
    },
    [save],
  );
  const remove = useCallback((key: string) => save(removeWatched(ref.current, key)), [save]);
  const setMinRiders = useCallback((n: number) => save({ ...ref.current, minRiders: n }), [save]);

  const value = useMemo(() => ({ ...settings, add, remove, setMinRiders }), [settings, add, remove, setMinRiders]);
  return <WatchContext.Provider value={value}>{children}</WatchContext.Provider>;
}

export function useWatch(): WatchContextValue {
  const value = useContext(WatchContext);
  if (!value) throw new Error('useWatch outside WatchProvider');
  return value;
}

function safeParse(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
