import type { RawLocation } from './fixProcessor';

export interface LocationListener {
  onLocations: (locations: RawLocation[]) => void;
  onError?: (message: string) => void;
}

const listeners = new Set<LocationListener>();

/**
 * Hands locations from the background task (defined at module level, outside React) to the
 * ride that is running right now. Returns how many listeners got them – 0 means nobody is
 * riding, e.g. a task left over from an earlier app run.
 */
export function emitLocations(locations: RawLocation[]): number {
  const current = [...listeners];
  for (const listener of current) {
    try {
      listener.onLocations(locations);
    } catch (e) {
      console.warn('Zügig: location listener failed', e);
    }
  }
  return current.length;
}

/** Forwards an error reported by the background task. */
export function emitLocationError(message: string): void {
  for (const listener of [...listeners]) listener.onError?.(message);
}

/** Subscribes to background locations; call the returned function to unsubscribe. */
export function subscribeLocations(listener: LocationListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
