import type { Ref } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { mixed } from '../../../brand/contrast';
import { CATEGORY_TINT } from '../../../brand/theme';
import {
  BORDER_WIDTH,
  FONT_SIZE,
  FONTS,
  ICON_SIZE,
  OPACITY,
  RADIUS,
  SPACING,
  TOUCH_MIN,
  useTheme,
} from '../theme/theme';
import { Icon, type IconName } from './Icon';
import type { ViewRef } from './layer';

export interface SelectOption<T extends string> {
  value: T;
  label: string;
  icon?: IconName;
  tone?: string;
}

interface Props {
  option: SelectOption<string>;
  many?: boolean;
  grid?: boolean;
  pill?: boolean;
  checked: boolean;
  ref?: Ref<ViewRef>;
  onPress: () => void;
}

export function Option({
  option,
  many = false,
  grid = false,
  pill = false,
  checked,
  ref,
  onPress,
}: Props) {
  const { colors } = useTheme();
  const tone = option.tone ?? colors.text;
  const centred = grid || pill;
  const outline = checked ? colors.accent : colors.border;

  return (
    <Pressable
      ref={ref}
      accessibilityRole={many ? 'checkbox' : 'radio'}
      accessibilityLabel={option.label}
      accessibilityState={{ checked }}
      onPress={onPress}
      style={({ pressed }) => [
        pill ? styles.pill : grid ? styles.cell : styles.option,
        {
          backgroundColor: checked ? colors.surfaceRaised : 'transparent',
          borderColor: pill ? outline : checked && grid ? tone : 'transparent',
          opacity: pressed ? OPACITY.pressedRow : 1,
        },
      ]}
    >
      {option.icon && grid ? (
        <Icon name={option.icon} size={ICON_SIZE.xl} color={tone} />
      ) : null}
      {option.icon && !grid ? (
        <View
          style={[
            styles.badge,
            { backgroundColor: mixed(tone, colors.surface, CATEGORY_TINT) },
          ]}
        >
          <Icon name={option.icon} size={ICON_SIZE.md} color={tone} />
        </View>
      ) : null}
      {centred && !option.icon ? (
        <Text
          style={[
            styles.optionText,
            styles.cellText,
            {
              color: colors.text,
              fontFamily: checked ? FONTS.semibold : FONTS.medium,
            },
          ]}
        >
          {option.label}
        </Text>
      ) : null}
      {centred ? null : (
        <>
          <Text
            numberOfLines={1}
            style={[
              styles.optionText,
              {
                color: colors.text,
                fontFamily: checked ? FONTS.semibold : FONTS.medium,
              },
            ]}
          >
            {option.label}
          </Text>
          {checked ? (
            <Icon name="check" size={ICON_SIZE.lg} color={colors.accent} />
          ) : null}
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  option: {
    minHeight: TOUCH_MIN,
    paddingHorizontal: SPACING[2],
    borderRadius: RADIUS.control,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING[3],
  },
  badge: {
    width: SPACING[8],
    height: SPACING[8],
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionText: {
    flex: 1,
    fontSize: FONT_SIZE.input,
  },
  cellText: {
    flex: 0,
  },
  pill: {
    flex: 1,
    minHeight: TOUCH_MIN,
    paddingHorizontal: SPACING[3],
    borderWidth: BORDER_WIDTH,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cell: {
    width: TOUCH_MIN,
    height: TOUCH_MIN,
    borderWidth: BORDER_WIDTH,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
