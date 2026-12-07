// Web version. iOS/Android use notify.native.ts.

/** Asks the browser for permission to show notifications (if supported). */
export async function prepareAlarmNotifications(): Promise<boolean> {
  if (typeof Notification === 'undefined') return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;
  try {
    return (await Notification.requestPermission()) === 'granted';
  } catch {
    return false;
  }
}

/**
 * Rings the alarm: browser notification where allowed, plus vibration where supported.
 * The page must stay open – browsers pause hidden pages (see the hint in the ride).
 */
export async function ringAlarm(title: string, body: string): Promise<void> {
  try {
    navigator.vibrate?.([600, 300, 600, 300, 600]);
  } catch {
    // not supported
  }
  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    try {
      new Notification(title, { body });
    } catch {
      // iOS Safari only allows notifications from home screen apps
    }
  }
}
