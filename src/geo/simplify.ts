import type { LatLon } from '../types';
import { haversine, toLocal } from './geo';

type XY = { x: number; y: number };

/**
 * Douglas–Peucker line simplification with a tolerance in metres (iterative, so very
 * long tracks don't overflow the stack). Keeps first and last point.
 */
export function simplify(points: LatLon[], toleranceM: number): LatLon[] {
  const n = points.length;
  if (n <= 2) return points.slice();
  const origin = points[0];
  const xy = points.map((p) => toLocal(origin, p));
  const keep = new Uint8Array(n);
  keep[0] = 1;
  keep[n - 1] = 1;
  const stack: [number, number][] = [[0, n - 1]];
  while (stack.length > 0) {
    const [a, b] = stack.pop()!;
    let maxDistance = -1;
    let index = -1;
    for (let i = a + 1; i < b; i++) {
      const d = distanceToSegment(xy[i], xy[a], xy[b]);
      if (d > maxDistance) {
        maxDistance = d;
        index = i;
      }
    }
    if (index > 0 && maxDistance > toleranceM) {
      keep[index] = 1;
      stack.push([a, index], [index, b]);
    }
  }
  return points.filter((_, i) => keep[i] === 1);
}

/** Drops points that are closer than `minStepM` to the previously kept point. */
export function dedupe(points: LatLon[], minStepM = 1): LatLon[] {
  const out: LatLon[] = [];
  for (const p of points) {
    const last = out[out.length - 1];
    if (!last || haversine(last, p) >= minStepM) out.push(p);
  }
  const end = points[points.length - 1];
  if (end && out[out.length - 1] !== end && out.length > 0 && haversine(out[out.length - 1], end) > 0) {
    out[out.length - 1] = end; // keep the exact end point
  }
  return out;
}

function distanceToSegment(p: XY, a: XY, b: XY): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2)) : 0;
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}
