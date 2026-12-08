// Defines the background location task. Must load with the bundle, before any screen:
// iOS and Android may deliver locations as soon as the app starts.
import '../location/background';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { DiaryProvider } from '../state/diary';
import { WatchProvider } from '../state/watch';
import { colors } from '../theme';

export default function RootLayout() {
  return (
    <DiaryProvider>
      <WatchProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="index" />
        {/* No swipe-back during a ride: dragging the map near the edge must not end it. */}
        <Stack.Screen name="trip" options={{ gestureEnabled: false }} />
        <Stack.Screen name="diary/index" />
        <Stack.Screen name="diary/[id]" />
        <Stack.Screen name="coverage" />
      </Stack>
      </WatchProvider>
    </DiaryProvider>
  );
}
