import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ENTRY_TEXTS } from '@dunari/core/lib/entry';
import { SCENES } from '../../brand/scene';
import { BrandMark } from '../src/components/brand/BrandMark';
import { DuneScene } from '../src/components/brand/DuneScene';
import { FONTS, useTheme } from '../src/theme/theme';

export default function Home() {
  const { name, colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.screen, { backgroundColor: SCENES[name].skyTop }]}>
      <DuneScene theme={name} />
      <View style={[styles.content, { paddingTop: insets.top + 20 }]}>
        <View style={styles.lockup}>
          <BrandMark size={34} theme={name} />
          <Text style={[styles.wordmark, { color: colors.text }]}>DUNARI</Text>
        </View>
        <Text style={[styles.headline, { color: colors.text }]}>
          {ENTRY_TEXTS.headline}
        </Text>
        <Text style={[styles.lead, { color: colors.muted }]}>
          {ENTRY_TEXTS.lead}
        </Text>
        <View style={styles.status}>
          <View style={[styles.dot, { backgroundColor: colors.accent }]} />
          <Text style={[styles.statusText, { color: colors.text }]}>
            {ENTRY_TEXTS.status}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 24,
  },
  lockup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  wordmark: {
    fontFamily: FONTS.display,
    fontSize: 21,
    letterSpacing: 3.4,
  },
  headline: {
    marginTop: 44,
    fontFamily: FONTS.display,
    fontSize: 40,
    lineHeight: 43,
  },
  lead: {
    marginTop: 18,
    fontFamily: FONTS.regular,
    fontSize: 17,
    lineHeight: 25,
  },
  status: {
    marginTop: 22,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    fontFamily: FONTS.medium,
    fontSize: 15,
  },
});
