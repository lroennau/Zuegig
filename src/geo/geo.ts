import type { LatLon } from '../types';

export const EARTH_RADIUS_M = 6_371_008.8;
const DEG = Math.PI / 180;

/** Great-circle distance ("Luftlinie") in metres. */
export function haversine(a: LatLon, b: LatLon): number {
  const dLat = (b.lat - a.lat) * DEG;
  const dLon = (b.lon - a.lon) * DEG;
  const s =
    Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * DEG) * Math.cos(b.lat * DEG) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(s)));
}

/** Initial bearing from a to b in degrees (0 = north, clockwise). */
export function bearing(a: LatLon, b: LatLon): number {
  const p1 = a.lat * DEG;
  const p2 = b.lat * DEG;
  const dl = (b.lon - a.lon) * DEG;
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return (Math.atan2(y, x) / DEG + 360) % 360;
}

/** Equirectangular projection to local metres around `origin` – accurate enough for a few km. */
export function toLocal(origin: LatLon, p: LatLon): { x: number; y: number } {
  return {
    x: (p.lon - origin.lon) * DEG * Math.cos(origin.lat * DEG) * EARTH_RADIUS_M,
    y: (p.lat - origin.lat) * DEG * EARTH_RADIUS_M,
  };
}

/** Inverse of {@link toLocal}. */
export function fromLocal(origin: LatLon, x: number, y: number): LatLon {
  return {
    lat: origin.lat + y / EARTH_RADIUS_M / DEG,
    lon: origin.lon + x / (EARTH_RADIUS_M * Math.cos(origin.lat * DEG)) / DEG,
  };
}

export type SegmentProjection = {
  /** Position along the segment, unclamped (0 = a, 1 = b, >1 = beyond b). */
  tRaw: number;
  /** Position along the segment, clamped to [0, 1]. */
  t: number;
  /** Distance from p to the closest point of the segment in metres. */
  offset: number;
  /** Segment length in metres. */
  length: number;
};

/** Projects point p onto the segment a→b. */
export function projectOnSegment(p: LatLon, a: LatLon, b: LatLon): SegmentProjection {
  const B = toLocal(a, b);
  const P = toLocal(a, p);
  const len2 = B.x * B.x + B.y * B.y;
  const tRaw = len2 > 0 ? (P.x * B.x + P.y * B.y) / len2 : 0;
  const t = Math.max(0, Math.min(1, tRaw));
  return { tRaw, t, offset: Math.hypot(P.x - t * B.x, P.y - t * B.y), length: Math.sqrt(len2) };
}
