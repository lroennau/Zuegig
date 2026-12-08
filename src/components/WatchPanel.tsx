import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { TRIP } from '../config';
import { formatAge, formatKmh } from '../lib/format';
import { normalizeTrainNumber, trainLabel } from '../lib/trainNumber';
import type { TrainSummary } from '../lib/trains';
import type { AddResult } from '../lib/watchlist';
import { colors, radius, tabular } from '../theme';
import { Button } from './Button';

type Props = {
  watched: string[];
  /** All located trains (not filtered by the minimum). */
  located: TrainSummary[];
  minRiders: number;
  now: number;
  onAdd: (key: string) => AddResult;
  onRemove: (key: string) => void;
  onMinRiders: (n: number) => void;
  /** Tap on a followed train: show it on the map. */
  onSelect: (key: string) => void;
  onClose?: () => void;
};

/** "Züge verfolgen": search a train by number, follow up to ten, choose the minimum of riders. */
export function WatchPanel({ watched, located, minRiders, now, onAdd, onRemove, onMinRiders, onSelect, onClose }: Props) {
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const full = watched.length >= TRIP.maxWatched;

  const submit = () => {
    const key = normalizeTrainNumber(input);
    const result = onAdd(key);
    if (result.ok) {
      setInput('');
      setError(null);
      onSelect(key);
      return;
    }
    setError(
      result.reason === 'invalid'
        ? 'Bitte eine Zugnummer eingeben, zum Beispiel ICE 123, RE 1 oder S 7.'
        : result.reason === 'duplicate'
          ? `${trainLabel(key)} verfolgst du schon.`
          : `Du verfolgst schon ${TRIP.maxWatched} Züge. Entferne erst einen.`,
    );
  };

  return (
    <View style={styles.section}>
      <View style={styles.rowBetween}>
        <View style={styles.flex}>
          <Text style={styles.title}>Züge verfolgen</Text>
          <Text style={styles.muted}>
            {watched.length === 0
              ? `Suche bis zu ${TRIP.maxWatched} Züge. Dann zeigt die Karte nur noch diese und deinen eigenen.`
              : `${watched.length} von ${TRIP.maxWatched} · die Karte zeigt nur diese Züge (und deinen eigenen)`}
          </Text>
        </View>
        {onClose ? (
          <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Schließen">
            <Ionicons name="close" size={24} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>

      <View style={styles.searchRow}>
        <TextInput
          value={input}
          onChangeText={(t) => {
            setInput(t.toUpperCase());
            setError(null);
          }}
          placeholder={full ? 'Liste ist voll' : 'Zugnummer, z. B. ICE 578'}
          placeholderTextColor={colors.faint}
          autoCapitalize="characters"
          autoCorrect={false}
          autoComplete="off"
          maxLength={16}
          returnKeyType="search"
          onSubmitEditing={submit}
          editable={!full}
          style={[styles.input, styles.flex]}
          accessibilityLabel="Zugnummer suchen"
        />
        <Button title="Suchen" icon="search" onPress={submit} disabled={full || input.trim() === ''} style={styles.smallButton} />
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}

      {watched.map((key) => {
        const t = located.find((l) => l.key === key) ?? null;
        const shown = t !== null && (t.mine || t.riders >= minRiders);
        const status = !t
          ? 'Teilt gerade niemand'
          : shown
            ? `${t.riders === 1 ? '1 Mitreisende*r' : `${t.riders} Mitreisende`} · ${formatKmh(t.speed)} · ${formatAge(now - t.t)}`
            : `Zu wenige Mitreisende: ${t.riders} von mindestens ${minRiders}`;
        return (
          <View key={key} style={styles.watchRow}>
            <Pressable onPress={() => onSelect(key)} style={[styles.row, styles.flex]} accessibilityRole="button" accessibilityLabel={`${trainLabel(key)} auf der Karte zeigen`}>
              <View style={[styles.dot, { backgroundColor: shown ? colors.watched : colors.faint }]} />
              <View style={styles.flex}>
                <Text style={styles.trainTitle}>{trainLabel(key)}</Text>
                <Text style={[styles.muted, tabular]} numberOfLines={2}>
                  {status}
                  {t && t.reporting > t.riders ? ` (${t.reporting - t.riders} passen nicht dazu)` : ''}
                </Text>
              </View>
            </Pressable>
            <Pressable onPress={() => onRemove(key)} hitSlop={10} accessibilityRole="button" accessibilityLabel={`${trainLabel(key)} nicht mehr verfolgen`}>
              <Ionicons name="trash-outline" size={20} color={colors.muted} />
            </Pressable>
          </View>
        );
      })}

      <View style={styles.minRow}>
        <Text style={styles.muted}>Anzeigen ab</Text>
        {TRIP.minRidersChoices.map((n) => (
          <Pressable
            key={n}
            onPress={() => onMinRiders(n)}
            style={[styles.chip, n === minRiders && styles.chipActive]}
            accessibilityRole="radio"
            accessibilityState={{ selected: n === minRiders }}
            accessibilityLabel={`ab ${n} Mitreisenden`}
          >
            <Text style={[styles.chipText, n === minRiders && { color: '#FFFFFF' }]}>{n}</Text>
          </Pressable>
        ))}
        <Text style={styles.muted}>Mitreisenden</Text>
      </View>
      <Text style={styles.hint}>
        Es zählen nur Mitreisende, die in dieselbe Richtung fahren und höchstens eine Zuglänge (400 m) auseinander sind. Die Zugposition ist
        ihre Mitte.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  section: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowBetween: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  title: { fontSize: 18, fontWeight: '800', color: colors.text },
  muted: { fontSize: 14, color: colors.muted, lineHeight: 19 },
  hint: { fontSize: 12, color: colors.muted, lineHeight: 17 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: {
    minWidth: 0,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    backgroundColor: colors.bg,
  },
  smallButton: { paddingVertical: 10, paddingHorizontal: 14 },
  error: { color: colors.danger, fontSize: 14, marginTop: -4 },
  watchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: radius.sm,
    backgroundColor: colors.watchedSoft,
  },
  dot: { width: 12, height: 12, borderRadius: 6 },
  trainTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  minRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  chip: { minWidth: 34, alignItems: 'center', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5, backgroundColor: colors.primarySoft },
  chipActive: { backgroundColor: colors.primary },
  chipText: { fontSize: 14, fontWeight: '800', color: colors.primary },
});
