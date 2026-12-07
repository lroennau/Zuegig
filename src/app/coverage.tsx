import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenHeader } from '../components/ScreenHeader';
import TrainMap from '../components/TrainMap';
import { DEFAULT_CENTER } from '../config';
import { formatDistance } from '../lib/format';
import { boundsOf, tripTrack } from '../lib/trip';
import { useDiary } from '../state/diary';
import { colors, radius, shadow } from '../theme';

/** All recorded trips on one map: the lines I have travelled ("Streckenabdeckung"). */
export default function CoverageScreen() {
  const { trips } = useDiary();
  const insets = useSafeAreaInsets();
  const tracks = useMemo(() => trips.map(tripTrack), [trips]);
  const bounds = useMemo(() => boundsOf(tracks), [tracks]);
  const total = trips.reduce((sum, t) => sum + t.distanceM, 0);
  const headerHeight = insets.top + 110;

  return (
    <View style={styles.screen}>
      <TrainMap
        tracks={tracks}
        camera="fit"
        fitBounds={bounds}
        cameraNonce={0}
        insets={{ top: headerHeight, bottom: 0 }}
        initialCenter={DEFAULT_CENTER}
        initialZoom={6}
      />
      <View style={[styles.header, shadow, { paddingTop: insets.top + 12 }]}>
        <ScreenHeader title="Streckenabdeckung" />
        <Text style={styles.muted}>
          {trips.length === 0
            ? 'Noch keine Fahrten im Tagebuch.'
            : `${trips.length} ${trips.length === 1 ? 'Fahrt' : 'Fahrten'} · ${formatDistance(total)} – alle selbst gefahrenen Strecken.`}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#E5E7EB' },
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.card,
    paddingHorizontal: 20,
    paddingBottom: 12,
    gap: 4,
    borderBottomLeftRadius: radius.lg,
    borderBottomRightRadius: radius.lg,
  },
  muted: { fontSize: 14, color: colors.muted, lineHeight: 19 },
});
