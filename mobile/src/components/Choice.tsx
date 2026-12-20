import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  BORDER_WIDTH,
  FONT_SIZE,
  FONTS,
  ICON_SIZE,
  RADIUS,
  SPACING,
  TOUCH_MIN,
  useTheme,
} from '../theme/theme';
import { Icon, type IconName } from './Icon';

export interface ChoiceOption<T extends string> {
  value: T;
  label: string;
  icon?: IconName;
}

interface Props<T extends string> {
  label: string;
  options: ChoiceOption<T>[];
  value: T | null;
  onChange: (value: T) => void;
  layout?: 'chips' | 'segments';
}

export function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
  layout = 'chips',
}: Props<T>) {
  const { colors } = useTheme();
  const segments = layout === 'segments';

  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.muted }]}>{label}</Text>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        style={segments ? styles.segments : styles.chips}
      >
        {options.map((option) => {
          const checked = option.value === value;
          const color = checked ? colors.onAccent : colors.text;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{ checked }}
              accessibilityLabel={option.label}
              onPress={() => onChange(option.value)}
              style={[
                styles.option,
                segments && styles.segment,
                {
                  backgroundColor: checked ? colors.accent : colors.surface,
                  borderColor: checked ? colors.accent : colors.border,
                },
              ]}
            >
              {option.icon ? (
                <Icon name={option.icon} size={ICON_SIZE.md} color={color} />
              ) : null}
              <Text numberOfLines={1} style={[styles.text, { color }]}>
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
  label: {
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZE.label,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING[2],
  },
  segments: {
    flexDirection: 'row',
    gap: SPACING[1],
  },
  option: {
    minHeight: TOUCH_MIN,
    paddingHorizontal: SPACING[5],
    borderWidth: BORDER_WIDTH,
    borderRadius: RADIUS.control,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING[1],
  },
  segment: {
    flex: 1,
    paddingHorizontal: SPACING[1],
  },
  text: {
    flexShrink: 1,
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZE.body,
  },
});
