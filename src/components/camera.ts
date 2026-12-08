import type { LatLon } from '../types';
import type { Bounds, CameraMode } from './TrainMap.types';

export type CameraTarget = { kind: 'center'; center: LatLon } | { kind: 'bounds'; sw: LatLon; ne: LatLon };

const DEG = Math.PI / 180;
/** Minimum span when fitting several points (≈ 5 km), so we don't zoom in to street level. */
const MIN_SPAN_DEG = 0.05;
/** Span used when following me (≈ 15 km – trains are fast). */
export const FOLLOW_SPAN_DEG = 0.14;
/** Web zoom level that roughly matches FOLLOW_SPAN_DEG. */
export const FOLLOW_ZOOM = 12;

/** What the camera should show for the given mode. */
export function cameraTarget(
  mode: CameraMode,
  me: LatLon | null,
  points: LatLon[],
  fitBounds: Bounds | null,
): CameraTarget | null {
  if (mode === 'free') return null;
  if (mode === 'fit') return fitBounds ? padBounds(fitBounds) : null;
  if (mode === 'follow') return me ? { kind: 'center', center: me } : null;
  const all = me ? [...points, me] : points;
  if (all.length === 0) return null;
  if (all.length === 1) return { kind: 'center', center: all[0] };
  return padBounds(boundsOfPoints(all));
}

export function boundsOfPoints(points: LatLon[]): Bounds {
  let south = 90;
  let north = -90;
  let west = 180;
  let east = -180;
  for (const p of points) {
    south = Math.min(south, p.lat);
    north = Math.max(north, p.lat);
    west = Math.min(west, p.lon);
    east = Math.max(east, p.lon);
  }
  return { sw: { lat: south, lon: west }, ne: { lat: north, lon: east } };
}

function padBounds(b: Bounds): CameraTarget {
  const cLat = (b.sw.lat + b.ne.lat) / 2;
  const cLon = (b.sw.lon + b.ne.lon) / 2;
  const halfLat = Math.max((b.ne.lat - b.sw.lat) / 2, MIN_SPAN_DEG / 2);
  const halfLon = Math.max((b.ne.lon - b.sw.lon) / 2, MIN_SPAN_DEG / 2 / Math.cos(cLat * DEG));
  return {
    kind: 'bounds',
    sw: { lat: cLat - halfLat, lon: cLon - halfLon },
    ne: { lat: cLat + halfLat, lon: cLon + halfLon },
  };
}

/**
 * Converts a target into a react-native-maps region whose visible part (between the top
 * bar and the bottom panel) contains the target.
 */
export function toRegion(
  target: CameraTarget,
  view: { width: number; height: number; top: number; bottom: number },
): { latitude: number; longitude: number; latitudeDelta: number; longitudeDelta: number } {
  let center: LatLon;
  let spanLat: number;
  let spanLon: number;
  if (target.kind === 'center') {
    center = target.center;
    spanLat = FOLLOW_SPAN_DEG;
    spanLon = FOLLOW_SPAN_DEG / Math.cos(center.lat * DEG);
  } else {
    center = { lat: (target.sw.lat + target.ne.lat) / 2, lon: (target.sw.lon + target.ne.lon) / 2 };
    spanLat = (target.ne.lat - target.sw.lat) * 1.2;
    spanLon = (target.ne.lon - target.sw.lon) * 1.2;
  }
  if (view.height <= 0 || view.width <= 0) {
    return { latitude: center.lat, longitude: center.lon, latitudeDelta: spanLat, longitudeDelta: spanLon };
  }
  const visibleFraction = Math.max(0.35, 1 - (view.top + view.bottom) / view.height);
  const latitudeDelta = spanLat / visibleFraction;
  const shownLat = Math.max(latitudeDelta, spanLon * Math.cos(center.lat * DEG) * (view.height / view.width));
  const shift = ((view.bottom - view.top) / view.height / 2) * shownLat;
  return { latitude: center.lat - shift, longitude: center.lon, latitudeDelta, longitudeDelta: spanLon };
}

/** Rough react-native-maps span for a web zoom level. */
export function spanForZoom(zoom: number): number {
  return 360 / 2 ** zoom;
}

/**
 * Marker placement that puts the lower left corner of a marker view (the tip of the train
 * badge's tail) on the coordinate: Apple Maps centres views on the coordinate and moves them by
 * `centerOffset` (points, +x right, +y down); Google Maps uses the `anchor` fraction.
 */
export function tipPlacement(size: { width: number; height: number } | null): {
  centerOffset: { x: number; y: number };
  anchor: { x: number; y: number };
} {
  if (!size || size.width <= 0 || size.height <= 0) return { centerOffset: { x: 0, y: 0 }, anchor: { x: 0, y: 1 } };
  return { centerOffset: { x: size.width / 2, y: -size.height / 2 }, anchor: { x: 0, y: 1 } };
}
