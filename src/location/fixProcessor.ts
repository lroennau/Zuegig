import { haversine } from '../geo/geo';
import type { Fix } from '../types';

/**
 * The part of a location we use – the shape expo-location delivers both from
 * `watchPositionAsync` and from the background task.
 */
export interface RawLocation {
  timestamp: number;
  coords: {
    latitude: number;
    longitude: number;
    speed?: number | null;
    heading?: number | null;
    accuracy?: number | null;
  };
}

/** Smoothing factor for the speed (exponential moving average). */
export const SPEED_SMOOTHING = 0.35;
/** Below ~1.8 km/h we show 0 – GPS jitter while standing still. */
export const STANDSTILL_MS = 0.5;
/** Derive a speed from two positions only if they are this far apart in time … */
const MIN_DERIVE_SECONDS = 0.8;
/** … and both positions are at least this accurate. */
const MAX_DERIVE_ACCURACY_M = 30;

/**
 * Creates a converter from raw locations to fixes for one ride.
 *
 * - Speed: the GPS speed reported by the OS, lightly smoothed; if the platform reports none
 *   (often in browsers), it is derived from consecutive positions.
 * - Locations that are not newer than the previous one are dropped (returns `null`): the
 *   background task delivers batches and, after a hiccup, sometimes repeats.
 */
export function createFixProcessor(): (location: RawLocation) => Fix | null {
  let previous: Fix | null = null;
  let smoothed: number | null = null;

  return (location) => {
    const c = location.coords;
    if (!Number.isFinite(c.latitude) || !Number.isFinite(c.longitude) || !Number.isFinite(location.timestamp)) {
      return null;
    }
    if (previous && location.timestamp <= previous.t) return null;

    const position = { lat: c.latitude, lon: c.longitude };
    const accuracy = typeof c.accuracy === 'number' && c.accuracy >= 0 ? c.accuracy : null;
    let raw = typeof c.speed === 'number' && c.speed >= 0 ? c.speed : null;
    if (raw === null && previous) {
      const dt = (location.timestamp - previous.t) / 1000;
      const precise = (accuracy ?? 0) <= MAX_DERIVE_ACCURACY_M && (previous.accuracy ?? 0) <= MAX_DERIVE_ACCURACY_M;
      if (dt >= MIN_DERIVE_SECONDS && precise) raw = haversine(previous, position) / dt;
    }
    if (raw !== null) smoothed = smoothed === null ? raw : smoothed + SPEED_SMOOTHING * (raw - smoothed);

    const next: Fix = {
      ...position,
      t: location.timestamp,
      speed: smoothed === null ? null : smoothed < STANDSTILL_MS ? 0 : smoothed,
      heading: typeof c.heading === 'number' && c.heading >= 0 ? c.heading : null,
      accuracy,
    };
    previous = next;
    return next;
  };
}
