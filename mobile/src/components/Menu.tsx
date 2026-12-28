import { type ReactNode, type RefObject, useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MOTION } from '../../../brand/theme';
import { SCENES } from '../../../brand/scene';
import { EASE_IN_OUT, useReducedMotion } from '../motion';
import { BORDER_WIDTH, RADIUS, SPACING, useTheme } from '../theme/theme';
import { frameOf } from '../viewport';
import type { ViewRef } from './layer';
import { menuPlacement, type Placement } from './menuPlacement';

const KEYBOARD_WAIT_MS = 650;
const SHADOW_ROOM = SPACING[7];
const SHADOW = {
  shadowOffset: { width: 0, height: SPACING[2] },
  shadowRadius: SPACING[6],
  shadowOpacity: 0.25,
  elevation: SPACING[4],
};

interface Props {
  label: string;
  many: boolean;
  anchor: RefObject<ViewRef | null>;
  room: RefObject<ViewRef | null>;
  landing: RefObject<ViewRef | null>;
  leaving: boolean;
  minWidth?: number;
  onDismiss: () => void;
  onGone: () => void;
  children: ReactNode;
}

export function Menu({
  label,
  many,
  anchor,
  room,
  landing,
  leaving,
  minWidth,
  onDismiss,
  onGone,
  children,
}: Props) {
  const { name, colors } = useTheme();
  const { bottom } = useSafeAreaInsets();
  const still = useReducedMotion();
  const [place, setPlace] = useState<Placement | null>(null);
  const [height, setHeight] = useState(0);
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    let alive = true;
    const measure = async () => {
      const [field, space] = await Promise.all([
        frameOf(anchor),
        frameOf(room),
      ]);
      if (!alive) return;
      const usable = { ...space, height: space.height - bottom };
      const next = menuPlacement(field, usable, minWidth);
      setPlace(
        next.bottom === undefined
          ? next
          : { ...next, bottom: next.bottom + bottom },
      );
    };
    let frame = 0;
    let late: ReturnType<typeof setTimeout> | undefined;
    // The sheet only drops to its new place a frame after the keyboard leaves.
    const settle = () => {
      clearTimeout(late);
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => void measure());
      });
    };
    const hidden = Keyboard.addListener('keyboardDidHide', settle);
    if (Keyboard.isVisible()) {
      late = setTimeout(settle, KEYBOARD_WAIT_MS);
      Keyboard.dismiss();
    } else void measure();
    return () => {
      alive = false;
      hidden.remove();
      clearTimeout(late);
      cancelAnimationFrame(frame);
    };
  }, [anchor, room, bottom, minWidth]);

  useEffect(() => {
    if (still) {
      progress.setValue(1);
      if (leaving) onGone();
      return;
    }
    if (!place || !height) {
      if (leaving) onGone();
      return;
    }
    const moving = Animated.timing(progress, {
      toValue: leaving ? 0 : 1,
      duration: leaving ? MOTION.duration.base : MOTION.duration.slow,
      easing: EASE_IN_OUT,
      useNativeDriver: true,
    });
    if (leaving) {
      moving.start(({ finished }) => {
        if (finished) onGone();
      });
      return () => moving.stop();
    }
    // Starting while a long grid is still being laid out drops the first frames.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => moving.start());
    });
    return () => {
      cancelAnimationFrame(frame);
      moving.stop();
    };
  }, [place, height, leaving, onGone, progress, still]);

  useEffect(() => {
    if (place && landing.current) {
      AccessibilityInfo.sendAccessibilityEvent(landing.current, 'focus');
    }
  }, [place, landing]);

  const upward = place?.bottom !== undefined;

  return (
    <View
      accessibilityViewIsModal
      pointerEvents={leaving ? 'none' : 'auto'}
      onAccessibilityEscape={onDismiss}
      style={StyleSheet.absoluteFill}
    >
      <Pressable
        accessible={false}
        importantForAccessibility="no"
        onPress={onDismiss}
        style={StyleSheet.absoluteFill}
      />
      <View
        pointerEvents="box-none"
        style={[
          styles.window,
          upward ? styles.above : styles.below,
          place && {
            ...place,
            left: place.left - SHADOW_ROOM,
            width: place.width + SHADOW_ROOM * 2,
            maxHeight: place.maxHeight + SHADOW_ROOM,
          },
        ]}
      >
        <Animated.View
          testID="menu"
          onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
          style={[
            styles.menu,
            {
              maxHeight: place?.maxHeight,
              backgroundColor: colors.surface,
              borderColor: colors.border,
              shadowColor: SCENES[name].duneNearShade,
              opacity: place && (height || still) ? 1 : 0,
              transform: [
                {
                  translateY: progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [upward ? height : -height, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <ScrollView
            accessibilityRole={many ? undefined : 'radiogroup'}
            accessibilityLabel={label}
            contentContainerStyle={styles.list}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  window: {
    position: 'absolute',
    overflow: 'hidden',
    paddingHorizontal: SHADOW_ROOM,
  },
  below: {
    paddingBottom: SHADOW_ROOM,
  },
  above: {
    paddingTop: SHADOW_ROOM,
  },
  menu: {
    borderWidth: BORDER_WIDTH,
    borderRadius: RADIUS.card,
    ...SHADOW,
  },
  list: {
    padding: SPACING[1],
  },
});
