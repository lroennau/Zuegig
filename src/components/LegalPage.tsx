import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import Head from 'expo-router/head';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { LegalDocument } from '../legal/content';
import { colors, radius } from '../theme';

/** Renders the imprint or the privacy policy; shows a warning while operator data is missing. */
export function LegalPage({ doc, missing }: { doc: LegalDocument; missing: string[] }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 32 }]}
    >
      {Platform.OS === 'web' ? (
        <Head>
          <title>{`${doc.title} – Zügig`}</title>
        </Head>
      ) : null}

      <Pressable onPress={back} style={styles.back} accessibilityRole="button" accessibilityLabel="Zurück">
        <Ionicons name="chevron-back" size={20} color={colors.primary} />
        <Text style={styles.backText}>Zurück</Text>
      </Pressable>

      <Text style={styles.title} accessibilityRole="header">
        {doc.title}
      </Text>

      {missing.length > 0 ? (
        <View style={styles.warning}>
          <Ionicons name="warning-outline" size={18} color={colors.warn} />
          <Text style={styles.warningText}>
            Angaben fehlen: {missing.join(', ')}. Bitte in src/legal/operator.ts eintragen, bevor die App veröffentlicht
            wird.
          </Text>
        </View>
      ) : null}

      {doc.intro.map((line) => (
        <Text key={line} style={styles.p}>
          {line}
        </Text>
      ))}

      {doc.sections.map((section) => (
        <View key={section.title} style={styles.section}>
          <Text style={styles.h2} accessibilityRole="header">
            {section.title}
          </Text>
          {section.blocks.map((block, i) =>
            block.kind === 'p' ? (
              <Text key={i} style={styles.p}>
                {block.text}
              </Text>
            ) : (
              <View key={i} style={styles.list}>
                {block.items.map((item) => (
                  <View key={item} style={styles.item}>
                    <Text style={styles.bullet}>•</Text>
                    <Text style={[styles.p, styles.itemText]}>{item}</Text>
                  </View>
                ))}
              </View>
            ),
          )}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, gap: 12, maxWidth: 720, width: '100%', alignSelf: 'center' },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, alignSelf: 'flex-start', paddingVertical: 6 },
  backText: { fontSize: 16, fontWeight: '600', color: colors.primary },
  title: { fontSize: 28, fontWeight: '800', color: colors.text, letterSpacing: -0.5 },
  warning: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
    backgroundColor: '#FFF7E6',
    borderRadius: radius.md,
    padding: 12,
  },
  warningText: { flex: 1, fontSize: 14, color: colors.text, lineHeight: 20 },
  section: { gap: 8, marginTop: 8 },
  h2: { fontSize: 18, fontWeight: '800', color: colors.text },
  p: { fontSize: 15, color: colors.text, lineHeight: 22 },
  list: { gap: 6 },
  item: { flexDirection: 'row', gap: 8 },
  bullet: { fontSize: 15, lineHeight: 22, color: colors.muted },
  itemText: { flex: 1 },
});
