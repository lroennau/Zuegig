import { StyleSheet, Text, View } from 'react-native';
import { formatDistance, formatDuration, formatSpeed } from '../lib/format';
import { colors, radius, shadow, tabular } from '../theme';

type Props = {
  speed: number | null;
  distanceM: number;
  durationMs: number;
};

/** Speed of my train, plus distance and time of this ride. */
export function Tacho({ speed, distanceM, durationMs }: Props) {
  return (
    <View style={[styles.card, shadow]} accessibilityLabel={`Geschwindigkeit: ${formatSpeed(speed)} Kilometer pro Stunde`}>
      <View style={styles.row}>
        <Text style={[styles.speed, tabular]}>{formatSpeed(speed)}</Text>
        <Text style={styles.unit}>km/h</Text>
      </View>
      <Text style={[styles.sub, tabular]}>
        {formatDistance(distanceM)} · {formatDuration(durationMs)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, paddingHorizontal: 16, paddingVertical: 8, minWidth: 128 },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  speed: { fontSize: 44, lineHeight: 50, fontWeight: '800', color: colors.text, letterSpacing: -1 },
  unit: { fontSize: 15, fontWeight: '700', color: colors.muted, marginBottom: 8 },
  sub: { fontSize: 13, fontWeight: '600', color: colors.muted, marginTop: -2 },
});
