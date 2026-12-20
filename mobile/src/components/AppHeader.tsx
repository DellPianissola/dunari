import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@dunari/core/auth/AuthContext';
import { firstName, initials } from '@dunari/core/lib/account';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { APP_TEXTS } from '../texts';
import {
  BORDER_WIDTH,
  FONT_SIZE,
  FONTS,
  ICON_SIZE,
  PILL_RADIUS,
  SPACING,
  TOUCH_MIN,
  useTheme,
} from '../theme/theme';
import { BrandMark } from './brand/BrandMark';

export function AppHeader({ onAccount }: { onAccount: () => void }) {
  const { name, colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { space } = useSpace();
  const userName = user?.name ?? '';

  return (
    <View style={[styles.header, { paddingTop: insets.top + SPACING[2] }]}>
      <BrandMark size={ICON_SIZE.mark} theme={name} />
      <View style={styles.texts}>
        <Text
          numberOfLines={1}
          style={[styles.greeting, { color: colors.muted }]}
        >
          {APP_TEXTS.greeting(firstName(userName))}
        </Text>
        <Text numberOfLines={1} style={[styles.space, { color: colors.text }]}>
          {space.name}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={APP_TEXTS.account}
        onPress={onAccount}
        style={[
          styles.account,
          { backgroundColor: colors.surfaceRaised, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.initials, { color: colors.text }]}>
          {initials(userName)}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING[4],
    paddingHorizontal: SPACING[5],
    paddingBottom: SPACING[2],
  },
  texts: {
    flex: 1,
  },
  greeting: {
    fontFamily: FONTS.regular,
    fontSize: FONT_SIZE.small,
  },
  space: {
    fontFamily: FONTS.semibold,
    fontSize: FONT_SIZE.lead,
  },
  account: {
    width: TOUCH_MIN,
    height: TOUCH_MIN,
    borderRadius: PILL_RADIUS,
    borderWidth: BORDER_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    fontFamily: FONTS.semibold,
    fontSize: FONT_SIZE.body,
  },
});
