import type { RawLocation } from './fixProcessor';

export type ForegroundPermission = 'granted' | 'denied';

export interface ForegroundWatchHandlers {
  onLocation: (location: RawLocation) => void;
  /** `denied`: the rider or the system refused location access; otherwise a GPS problem. */
  onError: (message: string, denied: boolean) => void;
}
