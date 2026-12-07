import type { RiderPosition } from '../types';
import { isValidTrainKey } from './trainNumber';

/** Positions from the backend are untrusted: invalid entries are dropped. */
export function decodePositions(raw: unknown): RiderPosition[] {
  const result: RiderPosition[] = [];
  if (!raw || typeof raw !== 'object') return result;
  for (const [train, riders] of Object.entries(raw as Record<string, unknown>)) {
    if (!isValidTrainKey(train) || !riders || typeof riders !== 'object') continue;
    for (const [id, value] of Object.entries(riders as Record<string, unknown>)) {
      const l = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
      const lat = num(l.lat);
      const lon = num(l.lon);
      const ts = num(l.ts);
      if (lat === null || lon === null || ts === null || Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;
      result.push({ id, train, fix: { lat, lon, t: ts, speed: num(l.v), heading: num(l.h), accuracy: num(l.acc) } });
    }
  }
  return result;
}

function num(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

