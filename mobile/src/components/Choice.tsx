import { Pressable, StyleSheet, Text, View } from 'react-native';
import { toggled } from '@dunari/core/lib/lists';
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
  tone?: string;
}

type Layout = 'chips' | 'segments';

interface ChipsProps<T extends string> {
  label: string;
  options: ChoiceOption<T>[];
  role: 'radio' | 'checkbox';
  isChecked: (value: T) => boolean;
  onPress: (value: T) => void;
  layout?: Layout;
}

function Chips<T extends string>({
  label,
  options,
  role,
  isChecked,
  onPress,
  layout = 'chips',
}: ChipsProps<T>) {
  const { colors } = useTheme();
  const segments = layout === 'segments';

  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.muted }]}>{label}</Text>
      <View
        accessibilityRole={role === 'radio' ? 'radiogroup' : undefined}
        accessibilityLabel={label}
        style={segments ? styles.segments : styles.chips}
      >
        {options.map((option) => {
          const checked = isChecked(option.value);
          const filled = checked && !option.tone;
          const color = filled ? colors.onAccent : colors.text;
          return (
            <Pressable
              key={option.value}
              accessibilityRole={role}
              accessibilityState={{ checked }}
              accessibilityLabel={option.label}
              onPress={() => onPress(option.value)}
              style={[
                styles.option,
                segments && styles.segment,
                {
                  backgroundColor: filled ? colors.accent : colors.surface,
                  borderColor: checked ? colors.accent : colors.border,
                },
              ]}
            >
              {option.icon ? (
                <Icon
                  name={option.icon}
                  size={ICON_SIZE.md}
                  color={option.tone ?? color}
                />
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

interface Props<T extends string> {
  label: string;
  options: ChoiceOption<T>[];
  value: T | null;
  onChange: (value: T) => void;
  layout?: Layout;
}

export function Choice<T extends string>({
  value,
  onChange,
  ...chips
}: Props<T>) {
  return (
    <Chips
      {...chips}
      role="radio"
      isChecked={(option) => option === value}
      onPress={onChange}
    />
  );
}

interface ManyProps<T extends string> {
  label: string;
  options: ChoiceOption<T>[];
  values: T[];
  onChange: (values: T[]) => void;
}

export function Choices<T extends string>({
  values,
  onChange,
  ...chips
}: ManyProps<T>) {
  return (
    <Chips
      {...chips}
      role="checkbox"
      isChecked={(option) => values.includes(option)}
      onPress={(option) => onChange(toggled(values, option))}
    />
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
