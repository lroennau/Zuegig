import * as Notifications from 'expo-notifications';
import { Vibration } from 'react-native';

// Show the alarm as a banner with sound even while the app is open.
try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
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

/** Rings the alarm: local notification (also in the background) plus vibration. */
export async function ringAlarm(title: string, body: string): Promise<void> {
  Vibration.vibrate([0, 600, 300, 600, 300, 600]);
  try {
    await Notifications.scheduleNotificationAsync({ content: { title, body, sound: true }, trigger: null });
  } catch (e) {
    console.warn('[zuegig] alarm notification', e);
  }
}
