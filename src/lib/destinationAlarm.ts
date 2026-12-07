import { haversine } from '../geo/geo';
import type { LatLon } from '../types';

export const ALARM_RADII_M = [500, 1000, 2000, 5000, 10000] as const;

export type DestinationAlarm = {
  destination: LatLon;
  radiusM: number;
  /** Already rang for this destination. */
  triggered: boolean;
};

export type AlarmCheck = {
  distanceM: number;
  /** Estimated arrival in ms from now (null without usable speed). */
  etaMs: number | null;
  /** Ring now (first time inside the radius). */
  ring: boolean;
};

/** Below this speed no arrival time is estimated (standing or creeping). */
const MIN_ETA_SPEED = 2;

/**
 * Checks my position against the alarm. The destination is picked on the map (no station
 * search and no geocoding service): the alarm rings once when I get within the radius.
 */
export function checkAlarm(alarm: DestinationAlarm, me: LatLon, speed: number | null): AlarmCheck {
  const distanceM = haversine(me, alarm.destination);
  const etaMs = speed !== null && speed >= MIN_ETA_SPEED ? (distanceM / speed) * 1000 : null;
  return { distanceM, etaMs, ring: !alarm.triggered && distanceM <= alarm.radiusM };
}
