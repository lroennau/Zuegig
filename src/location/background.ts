import type { BackgroundSupport } from './background.types';

/**
 * Web version: browsers pause pages in the background, so there is no background location.
 * Same API as `background.native.ts`.
 */
export const LOCATION_TASK = 'zuegig-location';

export async function backgroundSupport(): Promise<BackgroundSupport> {
  return 'web';
}

export async function hasBackgroundPermission(): Promise<boolean> {
  return false;
}

export async function ensureBackgroundPermission(): Promise<boolean> {
  return false;
}

export async function startBackgroundUpdates(): Promise<(() => Promise<void>) | null> {
  return null;
}

export async function openLocationSettings(): Promise<void> {}
