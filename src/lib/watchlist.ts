import { TRIP } from '../config';
import { isValidTrainKey } from './trainNumber';

/** Trains I follow on the map, and the minimum number of riders for a train to be shown. */
export type WatchSettings = {
  /** Train keys, in the order they were added (at most TRIP.maxWatched). */
  watched: string[];
  minRiders: number;
};

export const DEFAULT_WATCH_SETTINGS: WatchSettings = { watched: [], minRiders: TRIP.minRidersToShow };

export type AddResult = { ok: true; settings: WatchSettings } | { ok: false; reason: 'invalid' | 'duplicate' | 'full' };

export function addWatched(settings: WatchSettings, key: string): AddResult {
  if (!isValidTrainKey(key)) return { ok: false, reason: 'invalid' };
  if (settings.watched.includes(key)) return { ok: false, reason: 'duplicate' };
  if (settings.watched.length >= TRIP.maxWatched) return { ok: false, reason: 'full' };
  return { ok: true, settings: { ...settings, watched: [...settings.watched, key] } };
}

export function removeWatched(settings: WatchSettings, key: string): WatchSettings {
  return { ...settings, watched: settings.watched.filter((k) => k !== key) };
}

/** Reads stored settings; anything broken falls back to the defaults. */
export function decodeWatchSettings(raw: unknown): WatchSettings {
  if (!raw || typeof raw !== 'object') return DEFAULT_WATCH_SETTINGS;
  const r = raw as Record<string, unknown>;
  const watched = Array.isArray(r.watched)
    ? [...new Set(r.watched.filter((k): k is string => typeof k === 'string' && isValidTrainKey(k)))].slice(0, TRIP.maxWatched)
    : [];
  const minRiders =
    typeof r.minRiders === 'number' && (TRIP.minRidersChoices as readonly number[]).includes(r.minRiders) ? r.minRiders : TRIP.minRidersToShow;
  return { watched, minRiders };
}
