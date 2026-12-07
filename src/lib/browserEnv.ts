/** What the install and location hints need to know about the browser. Web only. */
export interface BrowserEnvironment {
  userAgent: string;
  platform: string;
  maxTouchPoints: number;
  /** Started from the home screen as an installed web app. */
  standalone: boolean;
  host: string;
}

export function browserEnvironment(): BrowserEnvironment {
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return {
    userAgent: nav.userAgent,
    platform: nav.platform,
    maxTouchPoints: nav.maxTouchPoints ?? 0,
    standalone: window.matchMedia?.('(display-mode: standalone)').matches === true || nav.standalone === true,
    host: window.location.host,
  };
}
