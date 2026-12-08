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
 * Shows the alarm as a silent browser notification where allowed (the alarm sound in
 * alarm/sound.ts starts quietly). The page must stay open – browsers pause hidden pages.
 */
export async function ringAlarm(title: string, body: string): Promise<void> {
  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    try {
      new Notification(title, { body, silent: true });
    } catch {
      // iOS Safari only allows notifications from home screen apps
    }
  }
}
