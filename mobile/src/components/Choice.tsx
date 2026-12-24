import { useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useGlide } from '../motion';
import {
  BORDER_WIDTH,
  FONT_SIZE,
  FONTS,
  RADIUS,
  SPACING,
  TOUCH_MIN,
  useTheme,
} from '../theme/theme';
import { FieldLabel } from './FieldLabel';

interface Props<T extends string> {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

export const THUMB_ID = 'choice-thumb';

function Thumb({ at, step }: { at: number; step: number }) {
  const { colors } = useTheme();
  const place = useGlide(at);
  return (
    <Animated.View
      testID={THUMB_ID}
      style={[
        styles.thumb,
        {
          width: step,
          backgroundColor: colors.accent,
          transform: [{ translateX: Animated.multiply(place, step) }],
        },
      ]}
    />
  );
}

export function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
}: Props<T>) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const step = Math.max(0, width - 2 * BORDER_WIDTH) / options.length;
  const chosen = options.findIndex((option) => option.value === value);

  return (
    <View style={styles.field}>
      <FieldLabel text={label} />
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        style={[
          styles.segments,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        {step > 0 && chosen >= 0 ? <Thumb at={chosen} step={step} /> : null}
        {options.map((option) => {
          const checked = option.value === value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{ checked }}
              accessibilityLabel={option.label}
              onPress={() => onChange(option.value)}
              style={styles.segment}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.text,
                  { color: checked ? colors.onAccent : colors.text },
                ]}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: SPACING[1],
  },
  segments: {
    flexDirection: 'row',
    borderWidth: BORDER_WIDTH,
    borderRadius: RADIUS.control,
    overflow: 'hidden',
  },
  thumb: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    borderRadius: RADIUS.control,
  },
  segment: {
    flex: 1,
    minHeight: TOUCH_MIN,
    paddingHorizontal: SPACING[1],
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flexShrink: 1,
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZE.body,
  },
});
