import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../components/Button';
import { InstallHint } from '../components/InstallHint';
import { LegalLinks } from '../components/LegalLinks';
import { isFirebaseConfigured } from '../config';
import { formatDate, formatDistance } from '../lib/format';
import { isValidTrainKey, normalizeTrainNumber, trainLabel } from '../lib/trainNumber';
import { useDiary } from '../state/diary';
import { colors, radius, shadow } from '../theme';

export default function StartScreen() {
  const { ready, trips, lastTrain, rememberTrain } = useDiary();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!ready) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  const startTrip = (key: string) => {
    void rememberTrain(key);
    router.push({ pathname: '/trip', params: { zug: key } });
  };
  const onStart = () => {
    const key = normalizeTrainNumber(input);
    if (!isValidTrainKey(key)) {
      setError('Bitte die Zugnummer eingeben, zum Beispiel ICE 123, RE 1 oder S 7.');
      return;
    }
    setError(null);
    startTrip(key);
  };
  const latest = trips[0] ?? null;

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.brand}>
          <Image source={require('../../assets/logo.png')} style={styles.logo} accessibilityRole="image" accessibilityLabel="Zügig-Logo" />
          <View>
            <Text style={styles.title}>Zügig</Text>
            <Text style={styles.subtitle}>Wo ist mein Zug – und was ist los an Bord?</Text>
          </View>
        </View>

        {!isFirebaseConfigured ? (
          <View style={[styles.card, styles.notice]}>
            <Ionicons name="information-circle" size={22} color={colors.warn} />
            <Text style={[styles.noticeText, styles.flex]}>
              Der Live-Modus ist noch nicht eingerichtet: Es fehlen die Firebase-Zugangsdaten in <Text style={styles.mono}>.env.local</Text>{' '}
              (Anleitung: docs/SETUP-FIREBASE.md). Die Demo funktioniert sofort.
            </Text>
          </View>
        ) : null}

        <View style={[styles.card, shadow]}>
          <Text style={styles.cardTitle}>Ich fahre mit</Text>
          <Text style={styles.cardText}>
            Gib deine Zugnummer ein. Zügig zeigt deinen Zug für alle auf der Karte, zählt die Mitreisenden und zeichnet die Fahrt für dein
            Tagebuch auf.
          </Text>
          <TextInput
            value={input}
            onChangeText={(t) => {
              setInput(t.toUpperCase());
              setError(null);
            }}
            placeholder="Zugnummer, z. B. ICE 123"
            placeholderTextColor={colors.faint}
            autoCapitalize="characters"
            autoCorrect={false}
            autoComplete="off"
            maxLength={16}
            returnKeyType="go"
            onSubmitEditing={onStart}
            style={[styles.input, input ? styles.inputFilled : null]}
            accessibilityLabel="Zugnummer"
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Button title="Fahrt starten" icon="train" onPress={onStart} disabled={!isFirebaseConfigured} />
          {lastTrain && isFirebaseConfigured ? (
            <Pressable onPress={() => startTrip(lastTrain)} style={styles.lastTrain}>
              <Ionicons name="time-outline" size={16} color={colors.muted} />
              <Text style={styles.muted}>
                Zuletzt: <Text style={styles.bold}>{trainLabel(lastTrain)}</Text> – erneut starten
              </Text>
            </Pressable>
          ) : null}
        </View>

        <View style={[styles.card, shadow]}>
          <Text style={styles.cardTitle}>Live-Karte und Zugsuche</Text>
          <Text style={styles.cardText}>
            Alle Züge, die gerade jemand mit Zügig teilt, und ihre Meldungen – ohne selbst mitzufahren. Suche bis zu 10 Züge, um nur diese zu
            verfolgen.
          </Text>
          <Button
            title="Karte öffnen"
            icon="map"
            variant="secondary"
            onPress={() => router.push({ pathname: '/trip', params: { watch: '1' } })}
            disabled={!isFirebaseConfigured}
          />
        </View>

        <Pressable style={[styles.card, styles.diary, shadow]} onPress={() => router.push('/diary')} accessibilityRole="button">
          <Ionicons name="book" size={26} color={colors.primary} />
          <View style={styles.flex}>
            <Text style={styles.cardTitle}>Reisetagebuch</Text>
            <Text style={styles.muted}>
              {latest
                ? `${trips.length} ${trips.length === 1 ? 'Fahrt' : 'Fahrten'} · zuletzt ${trainLabel(latest.train)}, ${formatDate(latest.startedAt)}, ${formatDistance(latest.distanceM)}`
                : 'Noch keine Fahrten. Das Tagebuch bleibt nur auf diesem Gerät.'}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.faint} />
        </Pressable>

        <View style={[styles.card, shadow]}>
          <Text style={styles.cardTitle}>Ausprobieren</Text>
          <Text style={styles.cardText}>
            Fünf simulierte Züge mit Mitreisenden und Meldungen, laufend kommen neue dazu. Du fährst im ICE 1001 von Berlin nach München mit –
            ganz ohne Server.
          </Text>
          <Button title="Demo starten" icon="play" variant="secondary" onPress={() => router.push({ pathname: '/trip', params: { demo: '1' } })} />
        </View>

        <InstallHint />

        <Text style={styles.privacy}>
          Während einer Fahrt teilt Zügig deine Position anonym zusammen mit der Zugnummer. Beim Beenden wird sie gelöscht. Dein Reisetagebuch
          verlässt dieses Gerät nie.
        </Text>
        <LegalLinks />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: 20, gap: 16, maxWidth: 560, width: '100%', alignSelf: 'center' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 4 },
  logo: { width: 56, height: 56, borderRadius: 14 },
  title: { fontSize: 28, fontWeight: '800', color: colors.text, letterSpacing: -0.5 },
  subtitle: { fontSize: 15, color: colors.muted, marginTop: 1 },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 18, gap: 12 },
  diary: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  cardTitle: { fontSize: 18, fontWeight: '800', color: colors.text },
  cardText: { fontSize: 15, color: colors.muted, lineHeight: 21, marginTop: -4 },
  muted: { fontSize: 14, color: colors.muted, lineHeight: 19 },
  bold: { fontWeight: '700', color: colors.text },
  input: {
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 54,
    fontSize: 17,
    color: colors.text,
    backgroundColor: colors.bg,
  },
  inputFilled: { fontSize: 22, fontWeight: '700', letterSpacing: 1 },
  error: { color: colors.danger, fontSize: 14, marginTop: -4 },
  lastTrain: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 2 },
  mono: { fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }), fontWeight: '700' },
  notice: { flexDirection: 'row', gap: 10, backgroundColor: '#FFF7E6', alignItems: 'flex-start' },
  noticeText: { fontSize: 14, color: colors.text, lineHeight: 20 },
  privacy: { fontSize: 13, color: colors.muted, lineHeight: 19, textAlign: 'center', paddingHorizontal: 8 },
});
