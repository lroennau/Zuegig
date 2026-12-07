import { haversine } from '../geo/geo';
import type { Fix, LatLon } from '../types';

export type StandstillOptions = {
  /** Below this speed (m/s) the train counts as standing. */
  maxSpeed: number;
  /** … and it must not move further than this from where it stopped (m). */
  maxDriftM: number;
  /** A stop is reported once it lasts this long (ms). */
  minDurationMs: number;
};

export type Standstill = LatLon & {
  /** When the train stopped (epoch ms). */
  since: number;
  /** When it moved again (null = still standing). */
  until: number | null;
};

/**
 * Detects unplanned (or planned) stops from the GPS fixes of my own device: slower than
 * `maxSpeed` and within `maxDriftM` of the stop position for at least `minDurationMs`.
 * Station stops count as well – the UI shows them as "Zug steht" and leaves the judgement
 * to the rider (no timetable data).
 */
export class StandstillDetector {
  private candidate: { at: LatLon; since: number } | null = null;
  private active: Standstill | null = null;

  constructor(private readonly opts: StandstillOptions) {}

  /** Feeds one fix. Returns the stop that just ended, if any. */
  push(fix: Fix): Standstill | null {
    const slow = fix.speed !== null ? fix.speed <= this.opts.maxSpeed : false;
    const near = this.candidate ? haversine(this.candidate.at, fix) <= this.opts.maxDriftM : false;

    if (slow && (near || !this.candidate)) {
      if (!this.candidate) this.candidate = { at: { lat: fix.lat, lon: fix.lon }, since: fix.t };
      if (!this.active && fix.t - this.candidate.since >= this.opts.minDurationMs) {
        this.active = { ...this.candidate.at, since: this.candidate.since, until: null };
      }
      return null;
    }

    const ended = this.active ? { ...this.active, until: fix.t } : null;
    this.active = null;
    this.candidate = slow ? { at: { lat: fix.lat, lon: fix.lon }, since: fix.t } : null;
    return ended;
  }

  /** The stop in progress, if the train has been standing long enough. */
  current(): Standstill | null {
    return this.active;
  }

  reset(): void {
    this.candidate = null;
    this.active = null;
  }
}
