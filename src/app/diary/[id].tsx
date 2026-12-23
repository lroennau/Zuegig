import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../components/Button';
import { TripReportList } from '../../components/Reports';
import { ScreenHeader } from '../../components/ScreenHeader';
import TrainMap from '../../components/TrainMap';
import { DEFAULT_CENTER } from '../../config';
import { formatClock, formatDate, formatDistance, formatDuration, formatKmh } from '../../lib/format';
import { trainLabel } from '../../lib/trainNumber';
import { averageSpeed, boundsOf, standstillTotalMs, tripTrack } from '../../lib/trip';
import { useDiary } from '../../state/diary';
import { colors, radius, shadow } from '../../theme';

export default function TripDetailScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { ready, trips, removeTrip, removeTripReport } = useDiary();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [deleteArmed, setDeleteArmed] = useState(false);
  const trip = trips.find((t) => t.id === id) ?? null;
  const track = useMemo(() => (trip ? tripTrack(trip) : []), [trip]);
  const bounds = useMemo(() => boundsOf([track]), [track]);

  if (!ready) return null;
  if (!trip) return <Redirect href="/diary" />;

  const rows: [string, string][] = [
    ['Datum', formatDate(trip.startedAt)],
    ['Zeit', `${formatClock(trip.startedAt)}–${formatClock(trip.endedAt)} Uhr`],
    ['Dauer', formatDuration(trip.endedAt - trip.startedAt)],
    ['Strecke', formatDistance(trip.distanceM)],
    ['Ø Tempo', formatKmh(averageSpeed(trip))],
    ['Höchsttempo', formatKmh(trip.maxSpeed)],
    ['Stillstand', trip.standstills.length ? `${trip.standstills.length}× · ${formatDuration(standstillTotalMs(trip))}` : 'keiner'],
  ];

  return (
    <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 24 }]}>
      <ScreenHeader title={`${trainLabel(trip.train)}${trip.demo ? ' (Demo)' : ''}`} />
      <View style={[styles.mapBox, { height: Math.min(380, height * 0.42) }]}>
        <TrainMap
          tracks={[track]}
          stops={trip.standstills}
          camera="fit"
          fitBounds={bounds}
          cameraNonce={0}
          insets={{ top: 0, bottom: 0 }}
          initialCenter={bounds ? { lat: (bounds.sw.lat + bounds.ne.lat) / 2, lon: (bounds.sw.lon + bounds.ne.lon) / 2 } : DEFAULT_CENTER}
          initialZoom={bounds ? 8 : 6}
        />
      </View>
      {trip.interrupted ? (
        <Text style={styles.warn}>Die App wurde während der Fahrt beendet. Gespeichert ist der Stand bis dahin.</Text>
      ) : null}
      <View style={[styles.card, shadow]}>
        {rows.map(([label, value]) => (
          <View key={label} style={styles.row}>
            <Text style={styles.label}>{label}</Text>
            <Text style={styles.value}>{value}</Text>
          </View>
        ))}
      </View>
      {trip.standstills.length > 0 ? (
        <View style={[styles.card, shadow]}>
          <Text style={styles.cardTitle}>Stillstände</Text>
          {trip.standstills.map((s, i) => (
            <View key={i} style={styles.row}>
              <Text style={styles.label}>ab {formatClock(s.since)} Uhr</Text>
              <Text style={styles.value}>{formatDuration((s.until ?? trip.endedAt) - s.since)}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {trip.reports.length > 0 ? (
        <View style={[styles.card, shadow]}>
          <Text style={styles.cardTitle}>Meine Meldungen</Text>
          <TripReportList reports={trip.reports} onRemove={(reportId) => removeTripReport(trip.id, reportId)} />
        </View>
      ) : null}
      <Button
        title={deleteArmed ? 'Wirklich löschen?' : 'Fahrt löschen'}
        icon="trash-outline"
        variant="ghost"
        onPress={async () => {
          if (!deleteArmed) {
            setDeleteArmed(true);
            setTimeout(() => setDeleteArmed(false), 3000);
            return;
          }
          await removeTrip(trip.id);
          router.replace('/diary');
        }}
      />
      <Pressable onPress={() => router.replace('/')} style={styles.home} accessibilityRole="link">
        <Text style={styles.homeText}>Zur Startseite</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, gap: 14, maxWidth: 640, width: '100%', alignSelf: 'center' },
  mapBox: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: '#E5E7EB' },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, gap: 8 },
  cardTitle: { fontSize: 17, fontWeight: '800', color: colors.text },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  label: { fontSize: 15, color: colors.muted },
  value: { fontSize: 15, fontWeight: '700', color: colors.text },
  warn: { fontSize: 14, color: colors.warn, lineHeight: 19 },
  home: { alignItems: 'center', paddingVertical: 6 },
  homeText: { fontSize: 14, fontWeight: '600', color: colors.muted, textDecorationLine: 'underline' },
});
