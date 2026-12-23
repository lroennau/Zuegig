import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../components/Button';
import { ScreenHeader } from '../../components/ScreenHeader';
import { formatClock, formatDate, formatDistance, formatDuration } from '../../lib/format';
import { trainLabel } from '../../lib/trainNumber';
import { useDiary } from '../../state/diary';
import { colors, radius, shadow } from '../../theme';

export default function DiaryScreen() {
  const { trips } = useDiary();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const total = trips.reduce((sum, t) => sum + t.distanceM, 0);

  return (
    <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 24 }]}>
      <ScreenHeader title="Reisetagebuch" />
      <Text style={styles.muted}>Nur auf diesem Gerät gespeichert. Es wird nie hochgeladen.</Text>

      {trips.length > 0 ? (
        <View style={[styles.card, styles.summary, shadow]}>
          <View>
            <Text style={styles.big}>{trips.length}</Text>
            <Text style={styles.muted}>{trips.length === 1 ? 'Fahrt' : 'Fahrten'}</Text>
          </View>
          <View>
            <Text style={styles.big}>{formatDistance(total)}</Text>
            <Text style={styles.muted}>gesamt</Text>
          </View>
          <Button title="Abdeckung" icon="map" variant="secondary" onPress={() => router.push('/coverage')} style={styles.small} />
        </View>
      ) : (
        <View style={[styles.card, shadow]}>
          <Text style={styles.cardTitle}>Noch keine Fahrten</Text>
          <Text style={styles.muted}>Starte eine Fahrt oder die Demo. Am Ende kannst du sie hier speichern.</Text>
        </View>
      )}

      {trips.map((t) => (
        <Pressable
          key={t.id}
          style={[styles.card, styles.row, shadow]}
          onPress={() => router.push({ pathname: '/diary/[id]', params: { id: t.id } })}
          accessibilityRole="button"
        >
          <View style={styles.icon}>
            <Ionicons name="train" size={20} color={colors.primary} />
          </View>
          <View style={styles.flex}>
            <Text style={styles.cardTitle}>
              {trainLabel(t.train)}
              {t.demo ? <Text style={styles.tag}>  Demo</Text> : null}
            </Text>
            <Text style={styles.muted}>
              {formatDate(t.startedAt)}, {formatClock(t.startedAt)}–{formatClock(t.endedAt)} Uhr
            </Text>
            <Text style={styles.muted}>
              {formatDistance(t.distanceM)} · {formatDuration(t.endedAt - t.startedAt)}
              {t.standstills.length > 0 ? ` · ${t.standstills.length}× Stillstand` : ''}
              {t.reports.length > 0 ? ` · ${t.reports.length === 1 ? '1 Meldung' : `${t.reports.length} Meldungen`}` : ''}
              {t.interrupted ? ' · unterbrochen' : ''}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.faint} />
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, gap: 14, maxWidth: 640, width: '100%', alignSelf: 'center' },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, gap: 6 },
  summary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  big: { fontSize: 22, fontWeight: '800', color: colors.text },
  cardTitle: { fontSize: 17, fontWeight: '800', color: colors.text },
  tag: { fontSize: 13, fontWeight: '700', color: colors.warn },
  muted: { fontSize: 14, color: colors.muted, lineHeight: 19 },
  small: { paddingVertical: 10, paddingHorizontal: 14 },
});
