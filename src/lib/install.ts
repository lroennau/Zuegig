/**
 * Which "install as app" hint fits the current browser:
 * - `prompt`: the browser offers an install dialog (Chrome, Edge, Android) – show a button
 * - `ios`: Safari on iPhone/iPad – explain "Share → Add to Home Screen"
 * - `none`: already installed, or a browser without either
 */
export type InstallMode = 'none' | 'prompt' | 'ios';

export interface InstallEnvironment {
  /** Running as an installed app (display-mode standalone or navigator.standalone). */
  standalone: boolean;
  /** A `beforeinstallprompt` event was captured. */
  promptAvailable: boolean;
  userAgent: string;
  platform: string;
  maxTouchPoints: number;
}

/** iPhone, iPod or iPad – iPadOS reports itself as a Mac with a touch screen. */
export function isIos(env: Pick<InstallEnvironment, 'userAgent' | 'platform' | 'maxTouchPoints'>): boolean {
  return /iPhone|iPad|iPod/.test(env.userAgent) || (env.platform === 'MacIntel' && env.maxTouchPoints > 1);
}

export function installMode(env: InstallEnvironment): InstallMode {
  if (env.standalone) return 'none';
  if (env.promptAvailable) return 'prompt';
  if (isIos(env)) return 'ios';
  return 'none';
}
