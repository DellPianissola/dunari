import { useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { mixed } from '../../../brand/contrast';
import { CATEGORY_TINT } from '../../../brand/theme';
import { SCREENS, type ScreenKey } from '@dunari/core/lib/screens';
import {
  BORDER_WIDTH,
  FONT_SIZE,
  FONTS,
  ICON_SIZE,
  SPACING,
  useTheme,
} from '../theme/theme';
import { useGlide } from '../motion';
import { Icon, type IconName } from './Icon';

const PILL_HEIGHT = SPACING[8];
const PILL_WIDTH = PILL_HEIGHT * 2;

const SCREEN_ICONS: Record<ScreenKey, { rest: IconName; active: IconName }> = {
  month: { rest: 'calendar-month-outline', active: 'calendar-month' },
  entries: { rest: 'receipt-text-outline', active: 'receipt-text' },
  year: { rest: 'chart-box-outline', active: 'chart-box' },
  goals: { rest: 'piggy-bank-outline', active: 'piggy-bank' },
};

interface Props {
  active: ScreenKey;
  onSelect: (screen: ScreenKey) => void;
}

function Marker({ at, step }: { at: number; step: number }) {
  const { colors } = useTheme();
  const place = useGlide(at);

  return (
    <Animated.View
      style={[
        styles.marker,
        {
          width: step,
          transform: [{ translateX: Animated.multiply(place, step) }],
        },
      ]}
    >
      <View
        style={[
          styles.pill,
          {
            backgroundColor: mixed(
              colors.accent,
              colors.sidebar,
              CATEGORY_TINT,
            ),
          },
        ]}
      />
    </Animated.View>
  );
}

export function TabBar({ active, onSelect }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);

  return (
    <View
      accessibilityRole="tablist"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={[
        styles.bar,
        {
          backgroundColor: colors.sidebar,
          borderColor: colors.border,
          paddingBottom: insets.bottom,
        },
      ]}
    >
      <Marker
        at={SCREENS.findIndex((screen) => screen.key === active)}
        step={width / SCREENS.length}
      />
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
            <View style={styles.icon}>
              <Icon
                name={SCREEN_ICONS[screen.key][selected ? 'active' : 'rest']}
                size={ICON_SIZE.xxl}
                color={color}
              />
            </View>
            <Text
              numberOfLines={1}
              style={[
                styles.label,
                {
                  color: selected ? colors.text : colors.muted,
                  fontFamily: selected ? FONTS.semibold : FONTS.medium,
                },
              ]}
            >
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
  marker: {
    position: 'absolute',
    top: SPACING[2],
    left: 0,
    alignItems: 'center',
  },
  pill: {
    width: PILL_WIDTH,
    height: PILL_HEIGHT,
    borderRadius: PILL_HEIGHT / 2,
  },
  icon: {
    height: PILL_HEIGHT,
    justifyContent: 'center',
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    gap: SPACING[0] / 2,
    paddingVertical: SPACING[2],
  },
  label: {
    fontSize: FONT_SIZE.caption,
  },
});
