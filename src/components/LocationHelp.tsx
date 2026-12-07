import { StyleSheet, Text, View } from 'react-native';
import { browserEnvironment } from '../lib/browserEnv';
import { locationHelp } from '../lib/locationHelp';
import { colors } from '../theme';

/** Web: numbered steps to allow location access in the current browser. */
export function LocationHelp() {
  const steps = locationHelp(browserEnvironment());
  return (
    <View style={styles.list}>
      {steps.map((step, index) => (
        <View key={step} style={styles.row}>
          <Text style={styles.number}>{index + 1}.</Text>
          <Text style={styles.text}>{step}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8, alignSelf: 'stretch' },
  row: { flexDirection: 'row', gap: 8 },
  number: { fontSize: 15, fontWeight: '800', color: colors.primary, minWidth: 18, lineHeight: 21 },
  text: { flex: 1, fontSize: 15, color: colors.text, lineHeight: 21 },
});
