import { fromLocal, toLocal } from '../geo/geo';
import type { Fix, LatLon, RiderPosition } from '../types';

/** A train as shown on the map: what the devices on board report, combined on this device. */
export type TrainSummary = LatLon & {
  /** Train key, e.g. "ICE123". */
  key: string;
  /** Devices that form the train: same direction, within one train length (including me). */
  riders: number;
  /** All devices with a fresh position under this train number (riders + those that don't fit). */
  reporting: number;
  /** Median speed in m/s of the riders that report one, null if none. */
  speed: number | null;
  /** Direction of travel in degrees (0 = north), null if the train stands or nobody reports one. */
  heading: number | null;
  /** Time of the newest report (epoch ms). */
  t: number;
  /** I am on this train. */
  mine: boolean;
};

/** Rules for which devices count as one train (see docs/ARCHITEKTUR.md, "Zugposition"). */
export type LocateRules = {
  /** Devices further apart than this (along the track) can't be in the same train. */
  trainLengthM: number;
  /** Sideways tolerance (GPS scatter) around the line of the train. */
  lateralM: number;
  /** Moving devices count as "same direction" within this angle of the train's heading. */
  headingToleranceDeg: number;
  /** Below this speed (m/s) a device counts as standing – its course is meaningless then. */
  movingSpeed: number;
  /** Older fixes are moved forward along their course, but at most this long. */
  maxExtrapolateMs: number;
};

export type AggregateOptions = LocateRules & {
  now: number;
  /** Reports older than this are ignored. */
  maxAgeMs: number;
  /** A train is shown once at least this many riders form it (my own train is always shown). */
  minRiders: number;
  myId?: string | null;
};

/**
 * Where each train is, from the positions of all devices – one entry per train number that has
 * fresh positions, regardless of `minRiders` (use {@link aggregateTrains} for the map).
 *
 * Only devices that plausibly sit in the same train count: they move (mostly) in the same
 * direction and lie within one train length of each other. The largest such group wins; devices
 * with a mistyped train number, a forgotten app on the platform or a train going the other way
 * don't move the marker. Its position is the centre of that group.
 */
export function locateTrains(positions: RiderPosition[], opts: Omit<AggregateOptions, 'minRiders'>): TrainSummary[] {
  const byTrain = new Map<string, Map<string, RiderPosition>>();
  for (const p of positions) {
    if (opts.now - p.fix.t > opts.maxAgeMs) continue;
    let list = byTrain.get(p.train);
    if (!list) byTrain.set(p.train, (list = new Map()));
    const prev = list.get(p.id);
    if (!prev || prev.fix.t < p.fix.t) list.set(p.id, p);
  }

  const result: TrainSummary[] = [];
  for (const [key, devices] of byTrain) {
    const list = [...devices.values()];
    const group = largestGroup(
      list.map((p) => p.fix),
      opts,
    );
    const members = group.indices.map((i) => list[i]);
    const center = group.center;
    const speeds = members.map((p) => p.fix.speed).filter((v): v is number => v !== null);
    result.push({
      key,
      lat: center.lat,
      lon: center.lon,
      riders: members.length,
      reporting: list.length,
      speed: speeds.length > 0 ? median(speeds) : null,
      heading: group.heading,
      t: Math.max(...members.map((p) => p.fix.t)),
      mine: opts.myId ? list.some((p) => p.id === opts.myId) : false,
    });
  }
  return result.sort((a, b) => a.key.localeCompare(b.key));
}

/** The trains for the map: located trains with at least `minRiders` riders, plus my own. */
export function aggregateTrains(positions: RiderPosition[], opts: AggregateOptions): TrainSummary[] {
  return locateTrains(positions, opts).filter((t) => t.mine || t.riders >= opts.minRiders);
}

/** How many other devices report the same train as me ("Mitfahrer"). */
export function fellowRiders(positions: RiderPosition[], train: string, myId: string | null, opts: Pick<AggregateOptions, 'now' | 'maxAgeMs'>): number {
  const ids = new Set<string>();
  for (const p of positions) {
    if (p.train === train && p.id !== myId && opts.now - p.fix.t <= opts.maxAgeMs) ids.add(p.id);
  }
  return ids.size;
}

type Group = { indices: number[]; center: LatLon; heading: number | null; spanM: number };

/**
 * The largest set of fixes that fits in one train. Moving fixes are first carried forward to the
 * newest fix's time (a train at 250 km/h covers 350 m between two 5-second updates). Then, for each
 * candidate direction of travel, the fixes are laid out along that direction and a window of one
 * train length slides over them.
 */
export function largestGroup(fixes: Fix[], rules: LocateRules): Group {
  if (fixes.length === 0) return { indices: [], center: { lat: NaN, lon: NaN }, heading: null, spanM: 0 };
  const refT = Math.max(...fixes.map((f) => f.t));
  const origin = fixes[0];
  const isMoving = (f: Fix) => f.heading !== null && f.speed !== null && f.speed >= rules.movingSpeed;
  const pts = fixes.map((f) => {
    const local = toLocal(origin, f);
    if (isMoving(f)) {
      const dt = Math.min(refT - f.t, rules.maxExtrapolateMs) / 1000;
      const d = f.speed! * dt;
      const h = (f.heading! * Math.PI) / 180;
      local.x += d * Math.sin(h);
      local.y += d * Math.cos(h);
    }
    return { ...local, moving: isMoving(f), heading: f.heading };
  });

  // Candidate directions: the courses of moving devices (rounded to 10°), or "standing".
  const refs = new Set<number | null>();
  for (const p of pts) refs.add(p.moving ? (Math.round(p.heading! / 10) * 10) % 360 : null);

  let best: Group | null = null;
  for (const ref of refs) {
    // Standing or course unknown: fits any direction. Moving: within the tolerance of `ref`.
    const fits = pts
      .map((p, i) => ({ ...p, i }))
      .filter((p) => (ref === null ? !p.moving : !p.moving || angleDiff(p.heading!, ref) <= rules.headingToleranceDeg));
    if (fits.length === 0) continue;
    const axis = ref !== null ? (ref * Math.PI) / 180 : principalAxis(fits);
    const ux = Math.sin(axis);
    const uy = Math.cos(axis);
    const laid = fits
      .map((p) => ({ i: p.i, x: p.x, y: p.y, along: p.x * ux + p.y * uy, side: p.x * uy - p.y * ux }))
      .sort((a, b) => a.along - b.along);
    for (let start = 0; start < laid.length; start++) {
      const window = [];
      for (let j = start; j < laid.length && laid[j].along - laid[start].along <= rules.trainLengthM; j++) window.push(laid[j]);
      const side = median(window.map((p) => p.side));
      const members = window.filter((p) => Math.abs(p.side - side) <= rules.lateralM);
      if (members.length === 0) continue;
      const spanM = members[members.length - 1].along - members[0].along;
      if (best && (members.length < best.indices.length || (members.length === best.indices.length && spanM >= best.spanM))) continue;
      const cx = members.reduce((s, p) => s + p.x, 0) / members.length;
      const cy = members.reduce((s, p) => s + p.y, 0) / members.length;
      best = {
        indices: members.map((p) => p.i).sort((a, b) => a - b),
        center: fromLocal(origin, cx, cy),
        heading: ref === null ? null : circularMean(members.map((p) => pts[p.i]).filter((p) => p.moving).map((p) => p.heading!)),
        spanM,
      };
    }
  }
  return best!;
}

/** Direction of the largest spread of the points (radians, 0 = north), for a standing train. */
function principalAxis(points: { x: number; y: number }[]): number {
  if (points.length < 2) return 0;
  const mx = points.reduce((s, p) => s + p.x, 0) / points.length;
  const my = points.reduce((s, p) => s + p.y, 0) / points.length;
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (const p of points) {
    sxx += (p.x - mx) ** 2;
    syy += (p.y - my) ** 2;
    sxy += (p.x - mx) * (p.y - my);
  }
  // Angle of the main axis measured from east, converted to a compass angle from north.
  const fromEast = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  return Math.PI / 2 - fromEast;
}

/** Smallest difference between two compass angles in degrees (0…180). */
export function angleDiff(a: number, b: number): number {
  const d = Math.abs((((a - b) % 360) + 360) % 360);
  return d > 180 ? 360 - d : d;
}

function circularMean(degrees: number[]): number | null {
  if (degrees.length === 0) return null;
  let x = 0;
  let y = 0;
  for (const d of degrees) {
    x += Math.sin((d * Math.PI) / 180);
    y += Math.cos((d * Math.PI) / 180);
  }
  return ((Math.atan2(x, y) * 180) / Math.PI + 360) % 360;
}

export function median(values: number[]): number {
  if (values.length === 0) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}
