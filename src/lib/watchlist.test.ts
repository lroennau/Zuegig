import { describe, expect, it } from 'vitest';
import { TRIP } from '../config';
import { addWatched, decodeWatchSettings, DEFAULT_WATCH_SETTINGS, removeWatched } from './watchlist';

describe('watchlist', () => {
  it('adds valid trains once, up to the limit', () => {
    let s = DEFAULT_WATCH_SETTINGS;
    const r = addWatched(s, 'ICE123');
    expect(r.ok && r.settings.watched).toEqual(['ICE123']);
    if (r.ok) s = r.settings;
    expect(addWatched(s, 'ICE123')).toEqual({ ok: false, reason: 'duplicate' });
    expect(addWatched(s, 'ICE 1')).toEqual({ ok: false, reason: 'invalid' });
    for (let i = 1; s.watched.length < TRIP.maxWatched; i++) {
      const next = addWatched(s, `RE${i}`);
      if (next.ok) s = next.settings;
    }
    expect(s.watched).toHaveLength(10);
    expect(addWatched(s, 'S7')).toEqual({ ok: false, reason: 'full' });
    expect(removeWatched(s, 'ICE123').watched).toHaveLength(9);
  });

  it('decodes stored settings defensively', () => {
    expect(decodeWatchSettings(null)).toEqual(DEFAULT_WATCH_SETTINGS);
    expect(decodeWatchSettings({ watched: ['ICE1', 'ICE1', 'kaputt!', 5], minRiders: 3 })).toEqual({ watched: ['ICE1'], minRiders: 3 });
    expect(decodeWatchSettings({ watched: Array.from({ length: 20 }, (_, i) => `RE${i}`), minRiders: 99 })).toEqual({
      watched: Array.from({ length: 10 }, (_, i) => `RE${i}`),
      minRiders: TRIP.minRidersToShow,
    });
  });
});
