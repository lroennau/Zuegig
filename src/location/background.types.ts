/**
 * Can this build share the position while the app is in the background?
 * - `available`: development or store build with the location background mode
 * - `expo-go`: Expo Go has no background location
 * - `web`: browsers pause pages in the background
 * - `unavailable`: anything else (no task manager, background mode missing)
 */
export type BackgroundSupport = 'available' | 'expo-go' | 'web' | 'unavailable';
