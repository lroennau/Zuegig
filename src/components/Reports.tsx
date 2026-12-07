import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { formatAge } from '../lib/format';
import { CATEGORY_INFO, REPORT_LIMITS, type ReportGroup } from '../lib/reports';
import { colors, radius } from '../theme';
import { REPORT_CATEGORIES, type ReportCategory, type ReportInput } from '../types';
import { Button } from './Button';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** The current reports of one train, newest first. */
export function ReportList({ groups, now, empty }: { groups: ReportGroup[]; now: number; empty: string }) {
  if (groups.length === 0) return <Text style={styles.empty}>{empty}</Text>;
  return (
    <View style={styles.list}>
      {groups.map((g) => {
        const info = CATEGORY_INFO[g.category];
        return (
          <View key={g.key} style={styles.item} accessible accessibilityLabel={`${info.label}, ${g.count} Meldungen`}>
            <View style={styles.iconWrap}>
              <Ionicons name={info.icon as IconName} size={18} color={colors.primary} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.itemTitle}>
                {info.label}
                {g.coach ? <Text style={styles.coach}> · Wagen {g.coach}</Text> : null}
              </Text>
              {g.notes.map((n, i) => (
                <Text key={i} style={styles.note} numberOfLines={2}>
                  „{n}“
                </Text>
              ))}
              <Text style={styles.meta}>
                {g.count === 1 ? '1 Meldung' : `${g.count} Meldungen`} · {formatAge(now - g.t)}
                {g.mine ? ' · auch von dir' : ''}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** Form for a new status report. */
export function ReportForm({
  trainLabel,
  initialCategory,
  onSend,
  onCancel,
}: {
  trainLabel: string;
  initialCategory?: ReportCategory;
  onSend: (input: ReportInput) => Promise<void>;
  onCancel: () => void;
}) {
  const [category, setCategory] = useState<ReportCategory | null>(initialCategory ?? null);
  const [coach, setCoach] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    if (!category) return;
    setBusy(true);
    setError(null);
    try {
      await onSend({ category, coach: coach || null, note: note || null });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  return (
    <View style={styles.form}>
      <View style={styles.formHeader}>
        <Text style={styles.formTitle}>Meldung für {trainLabel}</Text>
        <Pressable onPress={onCancel} accessibilityRole="button" accessibilityLabel="Abbrechen" hitSlop={10}>
          <Ionicons name="close" size={24} color={colors.muted} />
        </Pressable>
      </View>
      <View style={styles.grid}>
        {REPORT_CATEGORIES.map((c) => {
          const info = CATEGORY_INFO[c];
          const active = c === category;
          return (
            <Pressable
              key={c}
              onPress={() => setCategory(c)}
              style={[styles.chip, active && styles.chipActive]}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
            >
              <Ionicons name={info.icon as IconName} size={18} color={active ? '#FFFFFF' : colors.primary} />
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{info.label}</Text>
            </Pressable>
          );
        })}
      </View>
      {category && CATEGORY_INFO[category].coach ? (
        <TextInput
          value={coach}
          onChangeText={(t) => setCoach(t.replace(/[^0-9]/g, '').slice(0, REPORT_LIMITS.coachMax))}
          placeholder="Wagennummer (optional)"
          placeholderTextColor={colors.faint}
          keyboardType="number-pad"
          style={styles.input}
          accessibilityLabel="Wagennummer"
        />
      ) : null}
      <TextInput
        value={note}
        onChangeText={(t) => setNote(t.slice(0, REPORT_LIMITS.noteMax))}
        placeholder="Kurzer Hinweis (optional)"
        placeholderTextColor={colors.faint}
        style={styles.input}
        maxLength={REPORT_LIMITS.noteMax}
        accessibilityLabel="Hinweis"
      />
      <Text style={styles.hint}>Meldungen sind für alle sichtbar und verschwinden nach 45 Minuten. Bitte keine Namen oder persönlichen Daten.</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button title="Melden" icon="send" onPress={() => void send()} disabled={!category} busy={busy} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { gap: 10 },
  empty: { fontSize: 14, color: colors.muted, lineHeight: 20 },
  item: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  coach: { fontWeight: '600', color: colors.muted },
  note: { fontSize: 14, color: colors.text, marginTop: 2 },
  meta: { fontSize: 12, color: colors.muted, marginTop: 2 },
  form: { gap: 12 },
  formHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  formTitle: { fontSize: 18, fontWeight: '800', color: colors.text },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: colors.primarySoft,
  },
  chipActive: { backgroundColor: colors.primary },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.primary },
  chipTextActive: { color: '#FFFFFF' },
  input: {
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 16,
    color: colors.text,
    backgroundColor: colors.bg,
  },
  hint: { fontSize: 12, color: colors.muted, lineHeight: 17 },
  error: { fontSize: 14, color: colors.danger },
});
