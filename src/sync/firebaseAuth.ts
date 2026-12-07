// Web version. iOS/Android use firebaseAuth.native.ts (Metro picks the right file).
import type { FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';

/** In the browser, Firebase keeps the (anonymous) login in IndexedDB by default. */
export function getFirebaseAuth(app: FirebaseApp): Auth {
  return getAuth(app);
}
