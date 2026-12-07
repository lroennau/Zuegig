import AsyncStorage from '@react-native-async-storage/async-storage';
import type { FirebaseApp } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import { getAuth, initializeAuth, type Auth, type Persistence } from 'firebase/auth';

type AsyncStorageLike = Pick<typeof AsyncStorage, 'getItem' | 'setItem' | 'removeItem'>;

// Exported by Firebase's React Native build (which Metro picks on iOS/Android),
// but missing from the default type declarations.
const { getReactNativePersistence } = FirebaseAuth as unknown as {
  getReactNativePersistence: (storage: AsyncStorageLike) => Persistence;
};

let auth: Auth | null = null;

/**
 * Keeps the anonymous login across app restarts, so a rider keeps the same id
 * (and doesn't show up twice in the group after reopening the app).
 */
export function getFirebaseAuth(app: FirebaseApp): Auth {
  if (auth) return auth;
  try {
    auth = initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
  } catch {
    auth = getAuth(app); // already initialised (e.g. after a fast refresh)
  }
  return auth;
}
