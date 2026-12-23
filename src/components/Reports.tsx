import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState, type ComponentProps } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { TRIP } from '../config';
import { describeError } from '../lib/errors';
import { formatAge, formatClock } from '../lib/format';
import { CATEGORY_INFO, REPORT_LIMITS, type ReportGroup } from '../lib/reports';
import type { TripReport } from '../lib/trip';
import { colors, radius } from '../theme';
import { REPORT_CATEGORIES, type ReportCategory, type ReportInput, type StatusReport } from '../types';
import { Button } from './Button';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** How long reports are shown, for texts. */
export const REPORT_MINUTES = Math.round(TRIP.reportMaxAgeMs / 60_000);

/** The current reports of one train, newest first. My own can be deleted and marked for the diary. */
export function ReportList({
  groups,
  now,
  empty,
  onDelete,
  diary,
}: {
  groups: ReportGroup[];
  now: number;
  empty: string;
  onDelete: (report: StatusReport) => Promise<void>;
  /** Only on my own ride: which of my reports go into the diary. */
  diary?: { ids: string[]; onChange: (report: StatusReport, keep: boolean) => void };
}) {
  if (groups.length === 0) return <Text style={styles.empty}>{empty}</Text>;
  return (
    <View style={styles.list}>
      {groups.map((g) => {
        const info = CATEGORY_INFO[g.category];
        return (
          <View key={g.key} style={styles.item}>
            <View style={styles.iconWrap}>
              <Ionicons name={info.icon as IconName} size={18} color={colors.primary} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.itemTitle}>
                {info.label}
                {g.coach ? <Text style={styles.coach}> · Wagen {g.coach}</Text> : null}
              </Text>
              {g.notes.map((n, i) => (
                <Text key={i} style={styles.note}>
                  „{n}“
                </Text>
              ))}
              <Text style={styles.meta}>
                {g.count === 1 ? '1 Meldung' : `${g.count} Meldungen`} · {formatAge(now - g.t)}
              </Text>
              {g.own.map((r) => (
                <OwnReport
                  key={r.id}
                  report={r}
                  now={now}
                  showNote={r.note !== null && !g.notes.includes(r.note)}
                  onDelete={onDelete}
                  inDiary={diary ? diary.ids.includes(r.id) : null}
                  onDiary={(keep) => diary?.onChange(r, keep)}
                />
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}

function OwnReport({
  report,
  now,
  showNote,
  onDelete,
  inDiary,
  onDiary,
}: {
  report: StatusReport;
  now: number;
  showNote: boolean;
  onDelete: (report: StatusReport) => Promise<void>;
  /** null = not on this ride, no diary button. */
  inDiary: boolean | null;
  onDiary: (keep: boolean) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  return (
    <View style={styles.own}>
      <Text style={styles.ownText}>
        Von dir · {formatAge(now - report.t)}
        {showNote ? ` · „${report.note}“` : ''}
      </Text>
      <View style={styles.ownActions}>
        {inDiary !== null ? (
          <Pressable
            onPress={() => onDiary(!inDiary)}
            style={[styles.action, inDiary && styles.actionActive]}
            hitSlop={6}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: inDiary }}
            accessibilityLabel="Ins Reisetagebuch übernehmen"
          >
            <Ionicons name={inDiary ? 'checkmark-circle' : 'book-outline'} size={16} color={inDiary ? '#FFFFFF' : colors.primary} />
            <Text style={[styles.actionText, inDiary && styles.chipTextActive]}>{inDiary ? 'Im Tagebuch' : 'Ins Tagebuch'}</Text>
          </Pressable>
        ) : null}
        <DeleteButton
          label="Löschen"
          accessibilityLabel="Meldung für alle löschen"
          onDelete={() => {
            setError(null);
            onDelete(report).catch((e: unknown) => setError(describeError(e)));
          }}
        />
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

/** Deletes on the second tap; the first one asks. */
function DeleteButton({ label, accessibilityLabel, onDelete }: { label: string; accessibilityLabel: string; onDelete: () => void }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(timer);
  }, [armed]);
  return (
    <Pressable
      onPress={() => {
        setArmed(!armed);
        if (armed) onDelete();
      }}
      style={[styles.action, styles.actionDelete, armed && styles.actionDeleteArmed]}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={armed ? 'Wirklich löschen?' : accessibilityLabel}
    >
      <Ionicons name="trash-outline" size={16} color={armed ? '#FFFFFF' : colors.danger} />
      <Text style={[styles.actionText, { color: armed ? '#FFFFFF' : colors.danger }]}>{armed ? 'Wirklich?' : label}</Text>
    </Pressable>
  );
}

/** My own reports of a ride in the diary. */
export function TripReportList({ reports, onRemove }: { reports: TripReport[]; onRemove: (id: string) => Promise<void> }) {
  return (
    <View style={styles.list}>
      {reports.map((r) => {
        const info = CATEGORY_INFO[r.category];
        return (
          <View key={r.id} style={styles.item}>
            <View style={styles.iconWrap}>
              <Ionicons name={info.icon as IconName} size={18} color={colors.primary} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.itemTitle}>
                {info.label}
                {r.coach ? <Text style={styles.coach}> · Wagen {r.coach}</Text> : null}
              </Text>
              {r.note ? <Text style={styles.note}>„{r.note}“</Text> : null}
              <Text style={styles.meta}>{formatClock(r.t)} Uhr</Text>
            </View>
            <DeleteButton label="Entfernen" accessibilityLabel="Meldung aus dem Tagebuch entfernen" onDelete={() => void onRemove(r.id)} />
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
  compact,
  onSend,
  onCancel,
}: {
  trainLabel: string;
  initialCategory?: ReportCategory;
  /** While the keyboard is open: categories in one row, no hint, so the text stays visible. */
  compact: boolean;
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

  // In the single row, the chosen category comes first, so it is always in view.
  const categories = compact && category ? [category, ...REPORT_CATEGORIES.filter((c) => c !== category)] : REPORT_CATEGORIES;
  const chips = categories.map((c) => {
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
  });

  return (
    <View style={styles.form}>
      <View style={styles.formHeader}>
        <Text style={styles.formTitle}>Meldung für {trainLabel}</Text>
        <Pressable onPress={onCancel} accessibilityRole="button" accessibilityLabel="Abbrechen" hitSlop={10}>
          <Ionicons name="close" size={24} color={colors.muted} />
        </Pressable>
      </View>
      {compact ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.chipRow}>
          {chips}
        </ScrollView>
      ) : (
        <View style={styles.grid}>{chips}</View>
      )}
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
        style={[styles.input, styles.noteInput]}
        multiline
        submitBehavior="blurAndSubmit"
        returnKeyType="done"
        maxLength={REPORT_LIMITS.noteMax}
        accessibilityLabel="Hinweis"
      />
      {compact ? null : (
        <Text style={styles.hint}>
          Meldungen sind für alle sichtbar und verschwinden nach {REPORT_MINUTES} Minuten. Du kannst sie vorher löschen. Bitte keine Namen oder
          persönlichen Daten.
        </Text>
      )}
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
  own: { marginTop: 8, gap: 6 },
  ownText: { fontSize: 13, fontWeight: '600', color: colors.primary },
  ownActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: colors.primarySoft,
  },
  actionActive: { backgroundColor: colors.primary },
  actionDelete: { backgroundColor: '#FDECEC', alignSelf: 'flex-start' },
  actionDeleteArmed: { backgroundColor: colors.danger },
  actionText: { fontSize: 13, fontWeight: '600', color: colors.primary },
  form: { gap: 12 },
  formHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  formTitle: { fontSize: 18, fontWeight: '800', color: colors.text },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chipRow: { gap: 8 },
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
  /** Room for three lines, so the whole hint stays readable. */
  noteInput: { minHeight: 84, textAlignVertical: 'top' },
  hint: { fontSize: 12, color: colors.muted, lineHeight: 17 },
  error: { fontSize: 14, color: colors.danger },
});
