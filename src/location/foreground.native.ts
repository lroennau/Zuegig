import * as Location from 'expo-location';
import type { ForegroundPermission, ForegroundWatchHandlers } from './foreground.types';

/** Foreground-only fallback (Expo Go, no "Always" permission). */
const WATCH_OPTIONS: Location.LocationOptions = {
  accuracy: Location.Accuracy.BestForNavigation,
  distanceInterval: 0,
  timeInterval: 1000,
};

export async function requestForegroundPermission(): Promise<ForegroundPermission> {
  const permission = await Location.requestForegroundPermissionsAsync();
  return permission.granted ? 'granted' : 'denied';
}

/** Follows the position while the app is open; returns the function that stops it. */
export async function watchForeground({ onLocation, onError }: ForegroundWatchHandlers): Promise<() => void> {
  const subscription = await Location.watchPositionAsync(WATCH_OPTIONS, onLocation, (reason) =>
    onError(reason, false),
  );
  return () => subscription.remove();
}
