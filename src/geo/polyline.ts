import type { LatLon } from '../types';
import { bearing, haversine } from './geo';

/** A polyline with cumulative distances, used to walk along a route by metres (demo + tests). */
export class Polyline {
  readonly points: LatLon[];
  readonly cum: number[];
  readonly closed: boolean;

  constructor(points: LatLon[], closed = false) {
    if (points.length < 2) throw new Error('Polyline needs at least two points');
    this.points = closed ? [...points, points[0]] : points.slice();
    this.closed = closed;
    this.cum = [0];
    for (let i = 1; i < this.points.length; i++) {
      this.cum.push(this.cum[i - 1] + haversine(this.points[i - 1], this.points[i]));
    }
  }

  get length(): number {
    return this.cum[this.cum.length - 1];
  }

  /** Point and heading at distance s. Wraps around for closed loops, clamps otherwise. */
  at(s: number): { pos: LatLon; heading: number } {
    const L = this.length;
    const d = this.closed ? ((s % L) + L) % L : Math.max(0, Math.min(L, s));
    let lo = 0;
    let hi = this.cum.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (this.cum[mid] <= d) lo = mid;
      else hi = mid;
    }
    const a = this.points[lo];
    const b = this.points[hi];
    const seg = this.cum[hi] - this.cum[lo];
    const f = seg > 0 ? (d - this.cum[lo]) / seg : 0;
    return {
      pos: { lat: a.lat + (b.lat - a.lat) * f, lon: a.lon + (b.lon - a.lon) * f },
      heading: bearing(a, b),
    };
  }
}
