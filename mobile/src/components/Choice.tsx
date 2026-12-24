import { Pressable, StyleSheet, Text, View } from 'react-native';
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

export function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
}: Props<T>) {
  const { colors } = useTheme();

  return (
    <View style={styles.field}>
      <FieldLabel text={label} />
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        style={styles.segments}
      >
        {options.map((option) => {
          const checked = option.value === value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{ checked }}
              accessibilityLabel={option.label}
              onPress={() => onChange(option.value)}
              style={[
                styles.segment,
                {
                  backgroundColor: checked ? colors.accent : colors.surface,
                  borderColor: checked ? colors.accent : colors.border,
                },
              ]}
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
    gap: SPACING[1],
  },
  segment: {
    flex: 1,
    minHeight: TOUCH_MIN,
    paddingHorizontal: SPACING[1],
    borderWidth: BORDER_WIDTH,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flexShrink: 1,
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZE.body,
  },
});
