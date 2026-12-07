import { haversine } from '../geo/geo';
import { decodePolyline, encodePolyline } from '../geo/polylineCodec';
import type { Fix, LatLon } from '../types';
import type { Standstill } from './standstill';

/**
 * A ride in the travel diary. Stays on this device only (never uploaded):
 * derived from my own GPS fixes, without timetable or geocoding services.
 */
export type Trip = {
  id: string;
  /** Train key, e.g. "ICE123". */
  train: string;
  startedAt: number;
  endedAt: number;
  /** Track as Encoded Polyline (precision 5 ≈ 1 m). */
  polyline: string;
  distanceM: number;
  /** m/s */
  maxSpeed: number | null;
  standstills: Standstill[];
  /** Recorded in the demo. */
  demo: boolean;
  /** The app was closed during the ride; saved from the last snapshot. */
  interrupted?: boolean;
};

/** Track points closer than this to the previous one are skipped (keeps the diary small). */
export const TRACK_MIN_STEP_M = 40;
/** Jumps faster than this (m/s, ≈ 500 km/h) are GPS glitches and don't count as distance. */
const MAX_PLAUSIBLE_SPEED = 140;
/** Fixes worse than this are not recorded. */
const MAX_ACCURACY_M = 100;

/** Collects my fixes during a ride. */
export class TripRecorder {
  readonly id: string;
  readonly train: string;
  readonly startedAt: number;
  readonly demo: boolean;
  private points: LatLon[] = [];
  private last: Fix | null = null;
  private distance = 0;
  private maxSpeed: number | null = null;
  private stops: Standstill[] = [];

  constructor(init: { id: string; train: string; startedAt: number; demo: boolean }) {
    this.id = init.id;
    this.train = init.train;
    this.startedAt = init.startedAt;
    this.demo = init.demo;
  }

  push(fix: Fix): void {
    if (fix.accuracy !== null && fix.accuracy > MAX_ACCURACY_M) return;
    if (fix.speed !== null) this.maxSpeed = Math.max(this.maxSpeed ?? 0, fix.speed);
    const last = this.last;
    if (last) {
      const d = haversine(last, fix);
      const dt = (fix.t - last.t) / 1000;
      if (dt <= 0) return;
      if (d / dt > MAX_PLAUSIBLE_SPEED) return; // glitch: keep the previous fix as reference
      this.distance += d;
    }
    this.last = fix;
    const prev = this.points[this.points.length - 1];
    if (!prev || haversine(prev, fix) >= TRACK_MIN_STEP_M) this.points.push({ lat: fix.lat, lon: fix.lon });
  }

  addStandstill(stop: Standstill): void {
    this.stops.push(stop);
  }

  get distanceM(): number {
    return this.distance;
  }

  get track(): LatLon[] {
    const last = this.last;
    const prev = this.points[this.points.length - 1];
    return last && prev && (prev.lat !== last.lat || prev.lon !== last.lon) ? [...this.points, last] : this.points;
  }

  /** The trip as stored in the diary, ending now (or at the last fix). */
  finish(endedAt: number, current: Standstill | null = null, interrupted = false): Trip {
    const standstills = current ? [...this.stops, { ...current, until: current.until ?? endedAt }] : [...this.stops];
    return {
      id: this.id,
      train: this.train,
      startedAt: this.startedAt,
      endedAt,
      polyline: encodePolyline(this.track),
      distanceM: Math.round(this.distance),
      maxSpeed: this.maxSpeed,
      standstills,
      demo: this.demo,
      ...(interrupted ? { interrupted } : null),
    };
  }
}

export function tripTrack(trip: Trip): LatLon[] {
  try {
    return decodePolyline(trip.polyline);
  } catch {
    return [];
  }
}

export function averageSpeed(trip: Pick<Trip, 'distanceM' | 'startedAt' | 'endedAt'>): number | null {
  const s = (trip.endedAt - trip.startedAt) / 1000;
  return s > 0 && trip.distanceM > 0 ? trip.distanceM / s : null;
}

export function standstillTotalMs(trip: Pick<Trip, 'standstills' | 'endedAt'>): number {
  return trip.standstills.reduce((sum, s) => sum + ((s.until ?? trip.endedAt) - s.since), 0);
}

/** Validates a stored trip (storage may hold data from older versions). */
export function decodeTrip(raw: unknown): Trip | null {
  if (!raw || typeof raw !== 'object') return null;
  const t = raw as Record<string, unknown>;
  if (typeof t.id !== 'string' || typeof t.train !== 'string' || typeof t.polyline !== 'string') return null;
  if (typeof t.startedAt !== 'number' || typeof t.endedAt !== 'number') return null;
  const standstills = Array.isArray(t.standstills)
    ? t.standstills.filter(
        (s): s is Standstill =>
          !!s && typeof s === 'object' && typeof (s as Standstill).since === 'number' && typeof (s as Standstill).lat === 'number',
      )
    : [];
  return {
    id: t.id,
    train: t.train,
    startedAt: t.startedAt,
    endedAt: t.endedAt,
    polyline: t.polyline,
    distanceM: typeof t.distanceM === 'number' ? t.distanceM : 0,
    maxSpeed: typeof t.maxSpeed === 'number' ? t.maxSpeed : null,
    standstills,
    demo: t.demo === true,
    ...(t.interrupted === true ? { interrupted: true } : null),
  };
}

/** Bounding box of several tracks (for the coverage map), null if empty. */
export function boundsOf(tracks: LatLon[][]): { sw: LatLon; ne: LatLon } | null {
  let south = 90;
  let north = -90;
  let west = 180;
  let east = -180;
  let any = false;
  for (const track of tracks) {
    for (const p of track) {
      any = true;
      south = Math.min(south, p.lat);
      north = Math.max(north, p.lat);
      west = Math.min(west, p.lon);
      east = Math.max(east, p.lon);
    }
  }
  return any ? { sw: { lat: south, lon: west }, ne: { lat: north, lon: east } } : null;
}
