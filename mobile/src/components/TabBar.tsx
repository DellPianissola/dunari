import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SCREENS, type ScreenKey } from '@dunari/core/lib/screens';
import {
  BORDER_WIDTH,
  FONT_SIZE,
  FONTS,
  ICON_SIZE,
  SPACING,
  TOUCH_MIN,
  useTheme,
} from '../theme/theme';
import { Icon, type IconName } from './Icon';

const SCREEN_ICONS: Record<ScreenKey, IconName> = {
  month: 'calendar-month-outline',
  entries: 'format-list-bulleted',
  year: 'chart-bar',
  goals: 'piggy-bank-outline',
};

interface Props {
  active: ScreenKey;
  onSelect: (screen: ScreenKey) => void;
}

export function TabBar({ active, onSelect }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.bar,
        {
          backgroundColor: colors.sidebar,
          borderColor: colors.border,
          paddingBottom: insets.bottom,
        },
      ]}
    >
      {SCREENS.map((screen) => {
        const selected = screen.key === active;
        const color = selected ? colors.accent : colors.muted;
        return (
          <Pressable
            key={screen.key}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={screen.label}
            onPress={() => onSelect(screen.key)}
            style={styles.tab}
          >
            <Icon
              name={SCREEN_ICONS[screen.key]}
              size={ICON_SIZE.xxl}
              color={color}
            />
            <Text numberOfLines={1} style={[styles.label, { color }]}>
              {screen.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    borderTopWidth: BORDER_WIDTH,
  },
  tab: {
    flex: 1,
    minHeight: TOUCH_MIN + SPACING[4],
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING[0],
    paddingVertical: SPACING[1],
  },
  label: {
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZE.caption,
  },
});
