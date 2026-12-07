import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { browserEnvironment } from '../lib/browserEnv';
import { installMode } from '../lib/install';
import { colors, radius, shadow } from '../theme';
import { Button } from './Button';

/** Chrome/Edge/Android: fired when the page could be installed; not in the DOM typings yet. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISSED_KEY = 'zuegig.installHint.dismissed.v1';

type InstallState = { prompt: BeforeInstallPromptEvent | null; installed: boolean };

/**
 * Chrome fires `beforeinstallprompt` once per page load – possibly before the start screen is
 * shown. So the event is captured when this module loads and kept across screen changes.
 */
let installState: InstallState = { prompt: null, installed: false };
const listeners = new Set<() => void>();

function updateInstallState(next: Partial<InstallState>) {
  installState = { ...installState, ...next };
  listeners.forEach((listener) => listener());
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault(); // our own button instead of the browser's mini bar
    updateInstallState({ prompt: event as BeforeInstallPromptEvent });
  });
  window.addEventListener('appinstalled', () => updateInstallState({ prompt: null, installed: true }));
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getInstallState = () => installState;

function readDismissed(): boolean {
  try {
    return window.localStorage.getItem(DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * Web only: suggests installing Zügig as an app – with the browser's install dialog where
 * available, with instructions on iPhone/iPad. Hidden once installed or dismissed.
 */
export function InstallHint() {
  const { prompt, installed } = useSyncExternalStore(subscribe, getInstallState, getInstallState);
  const [dismissed, setDismissed] = useState(readDismissed);

  const browser = browserEnvironment();
  const mode = installMode({
    ...browser,
    standalone: installed || browser.standalone,
    promptAvailable: prompt !== null,
  });
  if (dismissed || mode === 'none') return null;

  const dismiss = () => {
    try {
      window.localStorage.setItem(DISMISSED_KEY, '1');
    } catch {
      // private mode: hide for this visit only
    }
    setDismissed(true);
  };

  const install = async () => {
    if (!prompt) return;
    updateInstallState({ prompt: null }); // the event can be used only once
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === 'accepted') updateInstallState({ installed: true });
    } catch {
      // dialog refused – installing stays possible via the browser menu
    }
  };

  return (
    <View style={[styles.card, shadow]}>
      <View style={styles.row}>
        <Ionicons name="phone-portrait-outline" size={22} color={colors.primary} />
        <View style={styles.texts}>
          <Text style={styles.title}>Als App nutzen</Text>
          <Text style={styles.text}>
            {mode === 'prompt'
              ? 'Installiere Zügig: eigenes App-Symbol, Start ohne Browserleiste.'
              : 'Tippe auf „Teilen“ (in Safari ab iOS 26 unter „…“) und dann auf „Zum Home-Bildschirm“. Danach startet Zügig wie eine App.'}
          </Text>
        </View>
      </View>
      <View style={styles.actions}>
        <Button title="Nicht jetzt" variant="ghost" onPress={dismiss} style={styles.action} />
        {mode === 'prompt' ? (
          <Button title="Installieren" icon="download-outline" onPress={() => void install()} style={styles.action} />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, gap: 12 },
  row: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  texts: { flex: 1, gap: 4 },
  title: { fontSize: 16, fontWeight: '800', color: colors.text },
  text: { fontSize: 14, color: colors.muted, lineHeight: 20 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  action: { flexGrow: 0, paddingHorizontal: 16 },
});
