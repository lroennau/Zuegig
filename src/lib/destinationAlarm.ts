import { haversine } from '../geo/geo';
import type { LatLon } from '../types';

export const ALARM_RADII_M = [500, 1000, 2000, 5000, 10000] as const;

export type DestinationAlarm = {
  destination: LatLon;
  radiusM: number;
  /** Already got inside the radius once (notification sent, ringing started). */
  triggered: boolean;
  /** Switched off by the rider ("Wecker aus") – stays quiet for this destination and radius. */
  silenced: boolean;
};

export type AlarmCheck = {
  distanceM: number;
  /** Estimated arrival in ms from now (null without usable speed). */
  etaMs: number | null;
  /** First time inside the radius: send the notification. */
  ring: boolean;
  /** Inside the radius: the alarm sound should play at `volume`. */
  inside: boolean;
  /** Suggested sound volume 0…1 for this distance (0 outside the radius). */
  volume: number;
};

/** Below this speed no arrival time is estimated (standing or creeping). */
const MIN_ETA_SPEED = 2;

/** Volume right at the edge of the radius: quiet, but audible. */
export const ALARM_MIN_VOLUME = 0.15;
/** Full volume is reached after this share of the way from the edge to the destination. */
const FULL_VOLUME_AT = 0.8;

/**
 * Sound volume for a distance: silent outside the radius, quiet at its edge, growing
 * linearly to full volume at 20 % of the radius (e.g. 400 m before the destination for 2 km).
 */
export function alarmVolume(distanceM: number, radiusM: number): number {
  if (!(radiusM > 0) || distanceM > radiusM) return 0;
  const progress = Math.min(1, Math.max(0, (1 - distanceM / radiusM) / FULL_VOLUME_AT));
  return ALARM_MIN_VOLUME + (1 - ALARM_MIN_VOLUME) * progress;
}

/**
 * Checks my position against the alarm. The destination is picked on the map (no station
 * search and no geocoding service). Inside the radius the alarm rings, getting louder
 * towards the destination; the notification goes out once.
 */
export function checkAlarm(alarm: DestinationAlarm, me: LatLon, speed: number | null): AlarmCheck {
  const distanceM = haversine(me, alarm.destination);
  const etaMs = speed !== null && speed >= MIN_ETA_SPEED ? (distanceM / speed) * 1000 : null;
  const inside = distanceM <= alarm.radiusM;
  return {
    distanceM,
    etaMs,
    ring: !alarm.triggered && inside,
    inside,
    volume: alarmVolume(distanceM, alarm.radiusM),
  };
}
