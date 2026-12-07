import { haversine } from '../geo/geo';
import type { LatLon, RiderPosition } from '../types';

/** A train as shown on the map: what all devices on board report, combined on this device. */
export type TrainSummary = LatLon & {
  /** Train key, e.g. "ICE123". */
  key: string;
  /** Devices that reported a fresh position for this train (including me). */
  riders: number;
  /** Median speed in m/s of the fresh reports that have one, null if none. */
  speed: number | null;
  /** Time of the newest report (epoch ms). */
  t: number;
  /** I am on this train. */
  mine: boolean;
};

export type AggregateOptions = {
  now: number;
  /** Reports older than this are ignored. */
  maxAgeMs: number;
  /** A train is shown once at least this many devices report it. */
  minRiders: number;
  /** Reports this far from the median position are treated as outliers (wrong train number). */
  outlierM: number;
  myId?: string | null;
};

/**
 * Combines the positions of all devices into one entry per train. The position is the
 * median of the fresh reports, after dropping reports far away from it: a single device
 * with a mistyped train number must not move the train across the country.
 */
export function aggregateTrains(positions: RiderPosition[], opts: AggregateOptions): TrainSummary[] {
  const byTrain = new Map<string, RiderPosition[]>();
  for (const p of positions) {
    if (opts.now - p.fix.t > opts.maxAgeMs) continue;
    const list = byTrain.get(p.train);
    if (list) list.push(p);
    else byTrain.set(p.train, [p]);
  }

  const result: TrainSummary[] = [];
  for (const [key, list] of byTrain) {
    const center = medianPoint(list.map((p) => p.fix));
    const inliers = list.filter((p) => haversine(center, p.fix) <= opts.outlierM);
    const used = inliers.length > 0 ? inliers : list;
    const mine = opts.myId ? list.some((p) => p.id === opts.myId) : false;
    if (used.length < opts.minRiders && !mine) continue;
    const pos = medianPoint(used.map((p) => p.fix));
    const speeds = used.map((p) => p.fix.speed).filter((v): v is number => v !== null);
    result.push({
      key,
      lat: pos.lat,
      lon: pos.lon,
      riders: used.length,
      speed: speeds.length > 0 ? median(speeds) : null,
      t: Math.max(...used.map((p) => p.fix.t)),
      mine,
    });
  }
  return result.sort((a, b) => a.key.localeCompare(b.key));
}

/** How many other devices report the same train as me ("Mitfahrer"). */
export function fellowRiders(positions: RiderPosition[], train: string, myId: string | null, opts: Pick<AggregateOptions, 'now' | 'maxAgeMs'>): number {
  const ids = new Set<string>();
  for (const p of positions) {
    if (p.train === train && p.id !== myId && opts.now - p.fix.t <= opts.maxAgeMs) ids.add(p.id);
  }
  return ids.size;
}

function medianPoint(points: LatLon[]): LatLon {
  return { lat: median(points.map((p) => p.lat)), lon: median(points.map((p) => p.lon)) };
}

export function median(values: number[]): number {
  if (values.length === 0) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}
