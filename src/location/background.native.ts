import { isRunningInExpoGo } from 'expo';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { Alert, Linking, Platform } from 'react-native';
import { colors } from '../theme';
import type { BackgroundSupport } from './background.types';
import { BACKGROUND_DISCLOSURE } from './disclosure';
import { emitLocationError, emitLocations } from './locationBus';
import { createTrackingController } from './trackingController';

/**
 * Background location (development and store builds only).
 *
 * This module is imported at the top of `src/app/_layout.tsx`: the task has to be defined
 * when the JS bundle loads, before iOS or Android deliver the first location.
 */
export const LOCATION_TASK = 'zuegig-location';

const TASK_OPTIONS: Location.LocationTaskOptions = {
  // High instead of Highest: rides take hours, and a few metres don't matter on a train.
  accuracy: Location.Accuracy.High,
  // Updates also while standing still: the standstill detector needs them, and the tacho
  // would otherwise freeze at the last speed.
  distanceInterval: 0,
  timeInterval: 2000, // Android only
  activityType: Location.ActivityType.OtherNavigation,
  // iOS would otherwise stop updates during a long stop – and resume only in the foreground.
  pausesUpdatesAutomatically: false,
  // Blue status bar pill on iOS: the rider always sees that the position is being shared.
  showsBackgroundLocationIndicator: true,
  foregroundService: {
    notificationTitle: 'Zügig',
    notificationBody: 'Deine Zugfahrt wird aufgezeichnet und anonym geteilt.',
    notificationColor: colors.primary,
    killServiceOnDestroy: true,
  },
};

const isExpoGo = isRunningInExpoGo();

if (!isExpoGo) {
  try {
    TaskManager.defineTask<{ locations?: Location.LocationObject[] }>(LOCATION_TASK, async ({ data, error }) => {
      if (error) {
        emitLocationError(error.message);
        return;
      }
      if (data?.locations?.length) emitLocations(data.locations);
    });
  } catch (e) {
    console.warn('Zügig: background location task unavailable', e);
  }
}

const tracking = createTrackingController<Location.LocationTaskOptions>({
  isRunning: () => Location.hasStartedLocationUpdatesAsync(LOCATION_TASK),
  start: (options) => Location.startLocationUpdatesAsync(LOCATION_TASK, options),
  stop: () => Location.stopLocationUpdatesAsync(LOCATION_TASK),
});

// A task left over from an earlier run (app killed mid-ride) would keep the GPS busy –
// stop it, unless a ride asks for updates first.
if (!isExpoGo) void tracking.stopUnowned();

export async function backgroundSupport(): Promise<BackgroundSupport> {
  if (isExpoGo) return 'expo-go';
  try {
    if (!(await TaskManager.isAvailableAsync())) return 'unavailable';
    if (!(await Location.isBackgroundLocationAvailableAsync())) return 'unavailable';
    return 'available';
  } catch {
    return 'unavailable';
  }
}

export async function hasBackgroundPermission(): Promise<boolean> {
  if (isExpoGo) return false;
  return (await Location.getBackgroundPermissionsAsync().catch(() => null))?.granted ?? false;
}

let askedThisSession = false;

/**
 * Makes sure background access ("Always" on iOS, "Allow all the time" on Android) is granted,
 * asking at most once per app session. On Android the prominent disclosure that Google Play
 * requires comes first; the request then opens the system settings.
 */
export async function ensureBackgroundPermission(): Promise<boolean> {
  const current = await Location.getBackgroundPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain || askedThisSession) return false;
  askedThisSession = true;
  if (Platform.OS === 'android' && !(await showAndroidDisclosure())) return false;
  return (await Location.requestBackgroundPermissionsAsync()).granted;
}

/**
 * Starts the location task for the current ride. Resolves with a function that stops it again
 * (and does nothing if a newer ride has taken over), or `null` if a newer start superseded this
 * one. Rejects if the task could not be started.
 */
export async function startBackgroundUpdates(): Promise<(() => Promise<void>) | null> {
  const token = await tracking.acquire(TASK_OPTIONS);
  return token === null ? null : () => tracking.release(token);
}

/** Opens the app's page in the system settings (to switch location access to "Always"). */
export function openLocationSettings(): Promise<void> {
  return Linking.openSettings();
}

/** Resolves `true` only if the rider actively agrees; dismissing counts as a no. */
function showAndroidDisclosure(): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      BACKGROUND_DISCLOSURE.title,
      BACKGROUND_DISCLOSURE.message,
      [
        { text: BACKGROUND_DISCLOSURE.decline, style: 'cancel', onPress: () => resolve(false) },
        { text: BACKGROUND_DISCLOSURE.accept, onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}
