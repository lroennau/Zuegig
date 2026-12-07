import type { LatLon } from '../types';
import { fromLocal } from './geo';
import { Polyline } from './polyline';

export const ORIGIN: LatLon = { lat: 52.5, lon: 13.4 };

/** Polyline from local metre coordinates [x (east), y (north)]. */
export function lineFromMeters(coords: [number, number][], closed = false): Polyline {
  return new Polyline(
    coords.map(([x, y]) => fromLocal(ORIGIN, x, y)),
    closed,
  );
}
