import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { firebaseConfig, isFirebaseConfigured } from '../config';

export function getFirebaseApp(): FirebaseApp {
  if (!isFirebaseConfigured) {
    throw new Error('Firebase ist noch nicht eingerichtet (.env.local fehlt) – siehe docs/SETUP-FIREBASE.md.');
  }
  return getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
}
