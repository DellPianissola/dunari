import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MOTION } from '../../../brand/theme';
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
import { useReducedMotion } from '../motion';
import { Icon, type IconName } from './Icon';
import { EASE_OUT } from './Turn';

const MARKER_HEIGHT = BORDER_WIDTH * 3;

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

function Marker({ at, step }: { at: number; step: number }) {
  const { colors } = useTheme();
  const still = useReducedMotion();
  const [place] = useState(() => new Animated.Value(at));

  useEffect(() => {
    const moving = Animated.timing(place, {
      toValue: at,
      duration: still ? 0 : MOTION.duration.slow,
      easing: EASE_OUT,
      useNativeDriver: true,
    });
    moving.start();
    return () => moving.stop();
  }, [at, place, still]);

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
      <View style={[styles.line, { backgroundColor: colors.accent }]} />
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
  marker: {
    position: 'absolute',
    top: 0,
    left: 0,
    alignItems: 'center',
  },
  line: {
    width: ICON_SIZE.mark,
    height: MARKER_HEIGHT,
    borderRadius: MARKER_HEIGHT,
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
