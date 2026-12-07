import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

/**
 * - `start`: a live ride just started in the browser
 * - `returned`: the page was in the background for a while, so the position was not shared
 */
export type KeepOpenHint = 'start' | 'returned' | null;

/** Background time from which we tell the rider afterwards. */
const NOTICE_AFTER_HIDDEN_MS = 5000;
const SHOW_FOR_MS: Record<'start' | 'returned', number> = { start: 12000, returned: 20000 };

/**
 * Web only: browsers pause hidden pages (display off, other app) and with them the location.
 * Drives the hint "keep the display on" once a live ride is on screen, and again after the page
 * was hidden. `active`: a live ride is visible – the start hint waits for it, so it is not used
 * up while the browser still asks for the location permission.
 */
export function useKeepOpenHint(active: boolean): { hint: KeepOpenHint; dismiss: () => void } {
  const enabled = active && Platform.OS === 'web';
  const [hint, setHint] = useState<KeepOpenHint>(Platform.OS === 'web' ? 'start' : null);

  useEffect(() => {
    if (!enabled || typeof document === 'undefined') return;
    let hiddenAt: number | null = null;
    const onChange = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now();
      } else if (hiddenAt !== null) {
        if (Date.now() - hiddenAt >= NOTICE_AFTER_HIDDEN_MS) setHint('returned');
        hiddenAt = null;
      }
    };
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, [enabled]);

  useEffect(() => {
    if (!enabled || !hint) return;
    const timer = setTimeout(() => setHint(null), SHOW_FOR_MS[hint]);
    return () => clearTimeout(timer);
  }, [enabled, hint]);

  return { hint: enabled ? hint : null, dismiss: () => setHint(null) };
}
