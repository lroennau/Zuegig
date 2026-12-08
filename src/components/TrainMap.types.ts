import type { LatLon } from '../types';

export type MapTrain = LatLon & {
  key: string;
  /** "ICE 123" */
  label: string;
  riders: number;
  mine: boolean;
  /** A train I follow. */
  watched: boolean;
  selected: boolean;
  /** No fresh report for a while. */
  stale: boolean;
};

/**
 * follow = keep me centred, overview = keep all trains (and me) in view,
 * fit = show `fitBounds` once, free = the user moved the map.
 */
export type CameraMode = 'follow' | 'overview' | 'fit' | 'free';

export type Bounds = { sw: LatLon; ne: LatLon };

export type TrainMapProps = {
  trains?: MapTrain[];
  /** My own position. */
  me?: LatLon | null;
  /** My track of the current ride. */
  myTrack?: LatLon[];
  /** Diary / coverage: recorded tracks. */
  tracks?: LatLon[][];
  /** Diary: where the train stood still. */
  stops?: LatLon[];
  /** Destination alarm. */
  destination?: { point: LatLon; radiusM: number } | null;
  /** Show the railway overlay (OpenRailwayMap). */
  railways?: boolean;
  camera: CameraMode;
  fitBounds?: Bounds | null;
  /** Changes whenever a camera button is pressed, to force a re-fit. */
  cameraNonce: number;
  /** The user dragged the map → switch to 'free'. */
  onUserPan?: () => void;
  /** Tap on the map (not on a train). */
  onPressMap?: (point: LatLon) => void;
  onPressTrain?: (key: string) => void;
  /** Screen space covered by overlays (top bar, bottom panel) in px. */
  insets: { top: number; bottom: number };
  initialCenter: LatLon;
  /** Initial zoom level (web) – the apps derive a span from it. */
  initialZoom: number;
};
