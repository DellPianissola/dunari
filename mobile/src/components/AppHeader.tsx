import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@dunari/core/auth/AuthContext';
import { firstName } from '@dunari/core/lib/account';
import { ASSISTANT_TEXTS } from '@dunari/core/lib/assistantChat';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { APP_TEXTS } from '../texts';
import {
  FONT_SIZE,
  FONTS,
  ICON_SIZE,
  SPACING,
  TOUCH_MIN,
  useTheme,
} from '../theme/theme';
import { Avatar } from './Avatar';
import { BrandMark } from './brand/BrandMark';
import { HideValues } from './HideValues';
import { Traveler } from './brand/Traveler';

interface Props {
  onAccount: () => void;
  onGuide?: () => void;
  eye: boolean;
}

export function AppHeader({ onAccount, onGuide, eye }: Props) {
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
      {eye ? <HideValues /> : null}
      {onGuide ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={ASSISTANT_TEXTS.open}
          onPress={onGuide}
        >
          <Traveler size={TOUCH_MIN} />
        </Pressable>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={APP_TEXTS.account}
        onPress={onAccount}
      >
        <Avatar person={userName} />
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
});
