import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { decodeTrip, type Trip } from '../lib/trip';

/**
 * The travel diary. Stored only on this device (AsyncStorage: app storage on iOS/Android,
 * localStorage in the browser) – it is never sent to the backend.
 */
const TRIPS_KEY = 'zuegig.diary.v1';
/** Snapshot of the ride in progress, so an app crash doesn't lose it. */
const ACTIVE_KEY = 'zuegig.activeTrip.v1';
/** Last train number entered on the start screen. */
const LAST_TRAIN_KEY = 'zuegig.lastTrain';

type DiaryContextValue = {
  ready: boolean;
  trips: Trip[];
  lastTrain: string | null;
  addTrip: (trip: Trip) => Promise<void>;
  removeTrip: (id: string) => Promise<void>;
  /** Takes one of my reports out of a stored ride. */
  removeTripReport: (tripId: string, reportId: string) => Promise<void>;
  rememberTrain: (train: string) => Promise<void>;
};

const DiaryContext = createContext<DiaryContextValue | null>(null);

export function DiaryProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [lastTrain, setLastTrain] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [stored, active, last] = await Promise.all([
        AsyncStorage.getItem(TRIPS_KEY),
        AsyncStorage.getItem(ACTIVE_KEY),
        AsyncStorage.getItem(LAST_TRAIN_KEY),
      ]);
      let list = parseTrips(stored);
      // A ride that was still running when the app was closed: keep it as "unterbrochen".
      const recovered = active ? decodeTrip(safeParse(active)) : null;
      if (recovered && !list.some((t) => t.id === recovered.id)) {
        list = sortTrips([...list, { ...recovered, interrupted: true }]);
        await AsyncStorage.setItem(TRIPS_KEY, JSON.stringify(list));
      }
      if (active) await AsyncStorage.removeItem(ACTIVE_KEY);
      if (cancelled) return;
      setTrips(list);
      setLastTrain(last);
      setReady(true);
    })().catch((e) => {
      console.warn('[zuegig] diary', e);
      if (!cancelled) setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const tripsRef = useRef<Trip[]>([]);
  useEffect(() => {
    tripsRef.current = trips;
  }, [trips]);

  const persist = useCallback(async (update: (list: Trip[]) => Trip[]) => {
    const next = update(tripsRef.current);
    tripsRef.current = next;
    setTrips(next);
    await AsyncStorage.setItem(TRIPS_KEY, JSON.stringify(next));
  }, []);

  const addTrip = useCallback(
    async (trip: Trip) => {
      await persist((list) => sortTrips([...list.filter((t) => t.id !== trip.id), trip]));
      await AsyncStorage.removeItem(ACTIVE_KEY);
    },
    [persist],
  );
  const removeTrip = useCallback((id: string) => persist((list) => list.filter((t) => t.id !== id)), [persist]);
  const removeTripReport = useCallback(
    (tripId: string, reportId: string) =>
      persist((list) => list.map((t) => (t.id === tripId ? { ...t, reports: t.reports.filter((r) => r.id !== reportId) } : t))),
    [persist],
  );
  const rememberTrain = useCallback(async (train: string) => {
    setLastTrain(train);
    await AsyncStorage.setItem(LAST_TRAIN_KEY, train);
  }, []);

  const value = useMemo(
    () => ({ ready, trips, lastTrain, addTrip, removeTrip, removeTripReport, rememberTrain }),
    [ready, trips, lastTrain, addTrip, removeTrip, removeTripReport, rememberTrain],
  );
  return <DiaryContext.Provider value={value}>{children}</DiaryContext.Provider>;
}

export function useDiary(): DiaryContextValue {
  const ctx = useContext(DiaryContext);
  if (!ctx) throw new Error('useDiary outside DiaryProvider');
  return ctx;
}

/** Saves the ride in progress (called every 30 s during a ride). */
export function saveActiveSnapshot(trip: Trip): Promise<void> {
  return AsyncStorage.setItem(ACTIVE_KEY, JSON.stringify(trip)).catch(() => undefined);
}

/** Discards the snapshot (ride ended without saving). */
export function clearActiveSnapshot(): Promise<void> {
  return AsyncStorage.removeItem(ACTIVE_KEY).catch(() => undefined);
}

function parseTrips(stored: string | null): Trip[] {
  const raw = safeParse(stored);
  if (!Array.isArray(raw)) return [];
  return sortTrips(raw.map(decodeTrip).filter((t): t is Trip => t !== null));
}

function sortTrips(list: Trip[]): Trip[] {
  return [...list].sort((a, b) => b.startedAt - a.startedAt);
}

function safeParse(s: string | null): unknown {
  if (!s) return null;
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}
