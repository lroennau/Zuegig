import { describe, expect, it } from 'vitest';
import { installMode, isIos, type InstallEnvironment } from './install';

const IPHONE_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1';
const ANDROID_CHROME =
  'Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36';
const MAC_SAFARI =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15';

const env = (overrides: Partial<InstallEnvironment>): InstallEnvironment => ({
  standalone: false,
  promptAvailable: false,
  userAgent: ANDROID_CHROME,
  platform: 'Linux armv8l',
  maxTouchPoints: 5,
  ...overrides,
});

describe('install hint', () => {
  it('recognises iPhone and iPad (which reports itself as a Mac with touch)', () => {
    expect(isIos({ userAgent: IPHONE_SAFARI, platform: 'iPhone', maxTouchPoints: 5 })).toBe(true);
    expect(isIos({ userAgent: MAC_SAFARI, platform: 'MacIntel', maxTouchPoints: 5 })).toBe(true);
    expect(isIos({ userAgent: MAC_SAFARI, platform: 'MacIntel', maxTouchPoints: 0 })).toBe(false);
    expect(isIos({ userAgent: ANDROID_CHROME, platform: 'Linux armv8l', maxTouchPoints: 5 })).toBe(false);
  });

  it('offers the install button where the browser supports it', () => {
    expect(installMode(env({ promptAvailable: true }))).toBe('prompt');
  });

  it('explains "Add to Home Screen" on iOS', () => {
    expect(installMode(env({ userAgent: IPHONE_SAFARI, platform: 'iPhone' }))).toBe('ios');
  });

  it('shows nothing once installed or where installing is not possible', () => {
    expect(installMode(env({ standalone: true, promptAvailable: true }))).toBe('none');
    expect(installMode(env({ userAgent: IPHONE_SAFARI, platform: 'iPhone', standalone: true }))).toBe('none');
    expect(installMode(env({ userAgent: MAC_SAFARI, platform: 'MacIntel', maxTouchPoints: 0 }))).toBe('none');
  });
});
