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
import { useReducedMotion } from '../motion';
import { BORDER_WIDTH, RADIUS, SPACING, useTheme } from '../theme/theme';
import { frameOf } from '../viewport';
import type { ViewRef } from './layer';
import { menuPlacement, type Placement } from './menuPlacement';
import { EASE_OUT } from './Turn';

const KEYBOARD_WAIT_MS = 650;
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
  onDismiss: () => void;
  children: ReactNode;
}

export function Menu({
  label,
  many,
  anchor,
  room,
  landing,
  onDismiss,
  children,
}: Props) {
  const { name, colors } = useTheme();
  const { bottom } = useSafeAreaInsets();
  const still = useReducedMotion();
  const [place, setPlace] = useState<Placement | null>(null);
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
      const next = menuPlacement(field, usable);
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
  }, [anchor, room, bottom]);

  useEffect(() => {
    if (!place) return;
    const opening = Animated.timing(progress, {
      toValue: 1,
      duration: still ? 0 : MOTION.duration.base,
      easing: EASE_OUT,
      useNativeDriver: true,
    });
    opening.start();
    return () => opening.stop();
  }, [place, progress, still]);

  useEffect(() => {
    if (place && landing.current) {
      AccessibilityInfo.sendAccessibilityEvent(landing.current, 'focus');
    }
  }, [place, landing]);

  const upward = place?.bottom !== undefined;

  return (
    <View
      accessibilityViewIsModal
      onAccessibilityEscape={onDismiss}
      style={StyleSheet.absoluteFill}
    >
      <Pressable
        accessible={false}
        importantForAccessibility="no"
        onPress={onDismiss}
        style={StyleSheet.absoluteFill}
      />
      <Animated.View
        style={[
          styles.menu,
          place,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            shadowColor: SCENES[name].duneNearShade,
            opacity: progress,
            transformOrigin: upward ? 'bottom' : 'top',
            transform: [
              {
                scale: progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [MOTION.scale.press, 1],
                }),
              },
              {
                translateY: progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [upward ? SPACING[2] : -SPACING[2], 0],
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
  );
}

const styles = StyleSheet.create({
  menu: {
    position: 'absolute',
    borderWidth: BORDER_WIDTH,
    borderRadius: RADIUS.card,
    ...SHADOW,
  },
  list: {
    padding: SPACING[1],
  },
});
