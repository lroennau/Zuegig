import Constants from 'expo-constants';
import { Link } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';

/** Footer with the privacy policy, the imprint and the app version – required by both stores. */
export function LegalLinks() {
  const version = Constants.expoConfig?.version;
  return (
    <View style={styles.row}>
      <Link href="/datenschutz" style={styles.link}>
        Datenschutz
      </Link>
      <Text style={styles.dot}>·</Text>
      <Link href="/impressum" style={styles.link}>
        Impressum
      </Link>
      {version ? (
        <>
          <Text style={styles.dot}>·</Text>
          <Text style={styles.version}>Version {version}</Text>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 8 },
  link: { fontSize: 13, fontWeight: '600', color: colors.muted, textDecorationLine: 'underline' },
  dot: { fontSize: 13, color: colors.faint },
  version: { fontSize: 13, color: colors.faint },
});
