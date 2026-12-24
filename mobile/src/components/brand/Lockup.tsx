import { StyleSheet, Text, View } from 'react-native';
import { APP_TEXTS } from '../../texts';
import { FONTS, SPACING, useTheme } from '../../theme/theme';
import { BrandMark } from './BrandMark';

export const LOCKUP_SIZE = { regular: 34, splash: 44 } as const;
const WORDMARK_RATIO = 0.62;
const WORDMARK_TRACKING = 3.4;

export function Lockup({ size = LOCKUP_SIZE.regular }: { size?: number }) {
  const { name, colors } = useTheme();

  return (
    <View style={styles.lockup}>
      <BrandMark size={size} theme={name} />
      <Text
        style={[
          styles.wordmark,
          { color: colors.text, fontSize: size * WORDMARK_RATIO },
        ]}
      >
        {APP_TEXTS.wordmark}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  lockup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING[4],
  },
  wordmark: {
    fontFamily: FONTS.display,
    letterSpacing: WORDMARK_TRACKING,
  },
});
