import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import {
  backgroundSupport,
  ensureBackgroundPermission,
  hasBackgroundPermission,
  startBackgroundUpdates,
} from '../location/background';
import { createFixProcessor, type RawLocation } from '../location/fixProcessor';
import { requestForegroundPermission, watchForeground } from '../location/foreground';
import { subscribeLocations } from '../location/locationBus';
import type { Fix } from '../types';

export type LocationStatus = 'off' | 'requesting' | 'denied' | 'active' | 'error';

/**
 * Does my position keep flowing while the app is in the background?
 * - `active`: yes (background location task)
 * - `pending`: not decided yet
 * - `expo-go` / `web` / `unavailable`: not possible in this build or browser
 * - `denied`: possible, but location access is not set to "Always"
 * - `error`: starting the background task failed
 * In every case but `active`, the position is only shared while the app is open.
 */
export type BackgroundMode = 'active' | 'pending' | 'expo-go' | 'web' | 'unavailable' | 'denied' | 'error';

type State = { status: LocationStatus; background: BackgroundMode; error?: string };

/** `retry`: ask for the location again, e.g. after the rider allowed it in the settings. */
export type OwnLocation = State & { retry: () => void };

/**
 * Follows the device position while `enabled` and hands every fix to `onFix`.
 *
 * In a development or store build with location access "Always", the position comes from a
 * background location task and keeps flowing with the screen locked. Otherwise (Expo Go, web,
 * access only "while using") it falls back to watching in the foreground (`location/foreground`),
 * which stops when the app goes to the background. If the rider changes the access in the
 * settings during the ride ("Always", or allowed at all), the hook starts again when the app or
 * page comes back.
 */
export function useOwnLocation(enabled: boolean, onFix: (fix: Fix) => void): OwnLocation {
  const [state, setState] = useState<State>({ status: 'requesting', background: 'pending' });
  const [attempt, setAttempt] = useState(0);
  const onFixRef = useRef(onFix);
  useEffect(() => {
    onFixRef.current = onFix;
  }, [onFix]);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let stop: (() => void) | null = null;
    let failed = false;
    const toFix = createFixProcessor();

    const deliver = (location: RawLocation) => {
      if (cancelled) return;
      const fix = toFix(location);
      if (!fix) return;
      if (failed) {
        failed = false; // a transient GPS error is over once fixes arrive again
        setState((s) => ({ ...s, status: 'active', error: undefined }));
      }
      onFixRef.current(fix);
    };
    const fail = (message: string) => {
      if (cancelled) return;
      failed = true;
      setState((s) => ({ ...s, status: 'error', error: message }));
    };
    let refused = false;
    const deny = () => {
      if (cancelled) return;
      refused = true;
      stop?.();
      stop = null;
      setState({ status: 'denied', background: 'pending' });
    };

    (async () => {
      const permission = await requestForegroundPermission();
      if (cancelled) return;
      if (permission === 'denied') {
        deny();
        return;
      }

      let background: BackgroundMode;
      const support = await backgroundSupport();
      const granted = support === 'available' && (await ensureBackgroundPermission().catch(() => false));
      if (cancelled) return;
      if (support !== 'available') {
        background = support;
      } else if (!granted) {
        background = 'denied';
      } else {
        const unsubscribe = subscribeLocations({ onLocations: (list) => list.forEach(deliver), onError: fail });
        const release = await startBackgroundUpdates().catch((e: unknown) => {
          console.warn('Zügig: background location failed to start', e);
          return null;
        });
        if (release) {
          background = 'active';
          stop = () => {
            unsubscribe();
            void release();
          };
        } else {
          unsubscribe();
          background = 'error';
        }
      }
      if (cancelled) {
        stop?.();
        return;
      }

      if (background !== 'active') {
        const stopWatch = await watchForeground({
          onLocation: deliver,
          onError: (message, denied) => (denied ? deny() : fail(message)),
        });
        if (cancelled || refused) {
          stopWatch();
          return;
        }
        stop = stopWatch;
      }
      setState({ status: 'active', background });
    })().catch((e: unknown) => fail(e instanceof Error ? e.message : String(e)));

    return () => {
      cancelled = true;
      stop?.();
    };
  }, [enabled, attempt]);

  // Back from the settings app with "Always" granted: restart on the background task.
  const waitingForPermission = enabled && state.status === 'active' && state.background === 'denied';
  useEffect(() => {
    if (!waitingForPermission) return;
    const subscription = AppState.addEventListener('change', (next) => {
      if (next !== 'active') return;
      void hasBackgroundPermission().then((granted) => {
        if (granted) setAttempt((n) => n + 1);
      });
    });
    return () => subscription.remove();
  }, [waitingForPermission]);

  // Location refused: when the rider comes back (from the settings app, or to the browser tab),
  // try again. On the web, AppState follows the page visibility.
  const denied = enabled && state.status === 'denied';
  useEffect(() => {
    if (!denied) return;
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') setAttempt((n) => n + 1);
    });
    return () => subscription.remove();
  }, [denied]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return enabled ? { ...state, retry } : { status: 'off', background: 'pending', retry };
}
