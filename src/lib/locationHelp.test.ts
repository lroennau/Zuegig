import { describe, expect, it } from 'vitest';
import { locationHelp, type LocationHelpEnvironment } from './locationHelp';

const UA = {
  iphoneSafari:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1',
  iphoneChrome:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143.0.0.0 Mobile/15E148 Safari/604.1',
  android:
    'Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36',
  macSafari:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15',
  macChrome:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
  windowsEdge:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0',
};

const env = (userAgent: string, overrides: Partial<LocationHelpEnvironment> = {}): LocationHelpEnvironment => ({
  userAgent,
  platform: 'Linux',
  maxTouchPoints: 0,
  standalone: false,
  host: 'windschatten.example',
  ...overrides,
});

describe('location help', () => {
  it('points iPhone Safari to the Safari websites setting', () => {
    const steps = locationHelp(env(UA.iphoneSafari, { platform: 'iPhone', maxTouchPoints: 5 }));
    expect(steps).toHaveLength(2);
    expect(steps[0]).toContain('„Safari-Websites“');
  });

  it('offers Safari as a way out for the home screen app on iOS', () => {
    const steps = locationHelp(env(UA.iphoneSafari, { platform: 'iPhone', maxTouchPoints: 5, standalone: true }));
    expect(steps).toHaveLength(3);
    expect(steps[0]).toContain('windschatten.example in Safari');
  });

  it('treats an iPad (reported as a Mac with touch) like iOS', () => {
    expect(locationHelp(env(UA.macSafari, { platform: 'MacIntel', maxTouchPoints: 5 }))[0]).toContain('Safari-Websites');
  });

  it('names the app for other browsers on iOS', () => {
    expect(locationHelp(env(UA.iphoneChrome, { platform: 'iPhone', maxTouchPoints: 5 }))[0]).toContain('„Chrome“');
  });

  it('covers Chrome on Android', () => {
    expect(locationHelp(env(UA.android)).join(' ')).toContain('Apps → Chrome → Berechtigungen');
  });

  it('covers Safari and Chrome on the Mac', () => {
    expect(locationHelp(env(UA.macSafari, { platform: 'MacIntel' }))[0]).toContain('Safari → Einstellungen → Websites');
    const chrome = locationHelp(env(UA.macChrome, { platform: 'MacIntel' }));
    expect(chrome[1]).toContain('Google Chrome erlauben');
  });

  it('covers Edge on Windows and unknown browsers', () => {
    const edge = locationHelp(env(UA.windowsEdge, { platform: 'Win32' }));
    expect(edge[1]).toContain('Windows-Einstellungen');
    expect(locationHelp(env('SomeBrowser/1.0'))).toHaveLength(1);
  });
});
