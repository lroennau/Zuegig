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

/** Volume right at the edge of the radius: barely audible (about −34 dB). */
export const ALARM_MIN_VOLUME = 0.02;
/** Counts as "at the destination" (the picked point is rarely exactly where the train stops). */
export const ALARM_FULL_VOLUME_M = 100;

/**
 * Sound volume for a distance: silent outside the radius, barely audible at its edge, full
 * at the destination. In between it grows evenly in decibels, so every kilometre closer
 * sounds like the same step louder – a linear volume would sound loud almost from the start.
 */
export function alarmVolume(distanceM: number, radiusM: number): number {
  if (!(radiusM > 0) || distanceM > radiusM) return 0;
  const span = radiusM - ALARM_FULL_VOLUME_M;
  if (span <= 0 || distanceM <= ALARM_FULL_VOLUME_M) return 1;
  const remaining = (distanceM - ALARM_FULL_VOLUME_M) / span; // 1 at the edge … 0 at the destination
  return Math.pow(ALARM_MIN_VOLUME, remaining);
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
