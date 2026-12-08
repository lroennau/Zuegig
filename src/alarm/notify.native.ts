import * as Notifications from 'expo-notifications';

// Show the alarm as a banner even while the app is open. Silent: the alarm sound
// (alarm/sound.ts) starts quietly and gets louder – a notification sound would start loud.
try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
} catch (e) {
  console.warn('[zuegig] notifications unavailable', e);
}

/** Asks for permission to show the destination alarm. Resolves with whether it was granted. */
export async function prepareAlarmNotifications(): Promise<boolean> {
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) return false;
    return (await Notifications.requestPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/** Shows the alarm as a silent local notification (also in the background). */
export async function ringAlarm(title: string, body: string): Promise<void> {
  try {
    await Notifications.scheduleNotificationAsync({ content: { title, body, sound: false }, trigger: null });
  } catch (e) {
    console.warn('[zuegig] alarm notification', e);
  }
}
