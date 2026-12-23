import { haversine } from '../geo/geo';
import { decodePolyline, encodePolyline } from '../geo/polylineCodec';
import type { Fix, LatLon, StatusReport } from '../types';
import { decodeReport } from './reports';
import type { Standstill } from './standstill';

/** One of my own status reports, kept with the ride. */
export type TripReport = Pick<StatusReport, 'id' | 'category' | 'coach' | 'note' | 't'>;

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
  /** My own reports during the ride, oldest first. */
  reports: TripReport[];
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
  private ownReports = new Map<string, TripReport>();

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

  /** Keeps one of my reports for the diary. */
  addReport({ id, category, coach, note, t }: TripReport): void {
    this.ownReports.set(id, { id, category, coach, note, t });
  }

  removeReport(id: string): void {
    this.ownReports.delete(id);
  }

  /** Ids of the reports that go into the diary. */
  get reportIds(): string[] {
    return [...this.ownReports.keys()];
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
      reports: [...this.ownReports.values()].sort((a, b) => a.t - b.t),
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
    reports: Array.isArray(t.reports) ? t.reports.map(decodeTripReport).filter((r): r is TripReport => r !== null) : [],
    demo: t.demo === true,
    ...(t.interrupted === true ? { interrupted: true } : null),
  };
}

/** Diary entries from before reports were kept have none; broken ones are dropped. */
function decodeTripReport(raw: unknown): TripReport | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string') return null;
  const report = decodeReport(r.id, '', { cat: r.category, coach: r.coach, note: r.note, ts: r.t, by: '' });
  return report && { id: report.id, category: report.category, coach: report.coach, note: report.note, t: report.t };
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
