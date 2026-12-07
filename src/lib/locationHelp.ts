import { isIos } from './install';

export interface LocationHelpEnvironment {
  userAgent: string;
  platform: string;
  maxTouchPoints: number;
  /** Started from the home screen (installed web app). */
  standalone: boolean;
  /** Address of the web version, e.g. zuegig-xxxxx.web.app */
  host: string;
}

const OS_LOCATION_IOS = 'Einstellungen → Datenschutz & Sicherheit → Ortungsdienste';
const OS_LOCATION_MAC = 'Systemeinstellungen → Datenschutz & Sicherheit → Ortungsdienste';

/** Steps to allow location access in the current browser, shown after the browser refused it. */
export function locationHelp(env: LocationHelpEnvironment): string[] {
  const ua = env.userAgent;

  if (isIos(env)) {
    const app = /CriOS/.test(ua) ? 'Chrome' : /FxiOS/.test(ua) ? 'Firefox' : /EdgiOS/.test(ua) ? 'Edge' : null;
    if (app) {
      return [
        `${OS_LOCATION_IOS}: einschalten, dann „${app}“ auf „Beim Verwenden der App“ stellen.`,
        `In ${app} diese Seite neu laden und den Standort erlauben.`,
      ];
    }
    const steps = [
      `${OS_LOCATION_IOS}: einschalten, dann „Safari-Websites“ auf „Beim Verwenden der App“ stellen.`,
      'Einstellungen → Apps → Safari → „Standort“ auf „Fragen“ oder „Erlauben“ stellen.',
    ];
    // Home screen apps on iOS sometimes neither ask nor deliver a position; Safari does.
    if (env.standalone) steps.unshift(`Öffne ${env.host} in Safari statt über das Symbol auf dem Home-Bildschirm.`);
    return steps;
  }

  if (/Android/.test(ua)) {
    return [
      'Tippe links neben der Adresse auf das Symbol und erlaube „Standort“ (oder Chrome → ⋮ → Einstellungen → Website-Einstellungen → Standort).',
      'Prüfe, ob der Standort am Handy an ist und Chrome ihn nutzen darf: Einstellungen → Apps → Chrome → Berechtigungen → Standort.',
    ];
  }

  const mac = /Macintosh|Mac OS X/.test(ua);
  const browser = /Edg\//.test(ua)
    ? 'Microsoft Edge'
    : /Firefox\//.test(ua)
      ? 'Firefox'
      : /Chrome\/|Chromium\//.test(ua)
        ? 'Google Chrome'
        : /Safari\//.test(ua)
          ? 'Safari'
          : null;

  if (browser === 'Safari' && mac) {
    return [
      'Safari → Einstellungen → Websites → Standort: für diese Seite „Erlauben“ wählen.',
      `${OS_LOCATION_MAC}: einschalten und Safari erlauben.`,
    ];
  }
  if (browser) {
    const steps = ['Klicke links neben der Adresse auf das Symbol und erlaube „Standort“.'];
    if (mac) steps.push(`${OS_LOCATION_MAC}: einschalten und ${browser} erlauben.`);
    else if (/Windows/.test(ua)) steps.push('Windows-Einstellungen → Datenschutz und Sicherheit → Position: einschalten.');
    return steps;
  }
  return ['Erlaube den Standortzugriff für diese Seite in den Einstellungen deines Browsers.'];
}
