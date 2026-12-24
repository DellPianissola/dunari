import { Pressable, StyleSheet, View } from 'react-native';
import {
  CATEGORY_COLORS,
  type CategoryColor,
  customColorOf,
  isCustomColor,
} from '@dunari/core/lib/categories';
import { CATEGORY_TEXTS, COLOR_LABELS } from '@dunari/core/lib/categoryForms';
import { useSettle } from '../motion';
import {
  BORDER_WIDTH,
  categoryHex,
  ICON_SIZE,
  PILL_RADIUS,
  SPACING,
  TOUCH_MIN,
  useTheme,
} from '../theme/theme';
import { ColorPicker } from './ColorPicker';
import { FieldLabel } from './FieldLabel';
import { Icon } from './Icon';

const DOT = SPACING[8];

interface Props {
  value: CategoryColor;
  onChange: (color: CategoryColor) => void;
}

export function ColorField({ value, onChange }: Props) {
  const { name: theme, colors } = useTheme();
  const settle = useSettle();
  const custom = isCustomColor(value) ? customColorOf(value) : null;
  const swatches = [
    ...CATEGORY_COLORS.map((color) => ({
      key: color as string,
      label: COLOR_LABELS[color],
      hex: categoryHex(color, theme),
      checked: color === value,
      pick: () => onChange(color),
    })),
    {
      key: 'custom',
      label: CATEGORY_TEXTS.customColor,
      hex: custom ? categoryHex(custom, theme) : null,
      checked: custom !== null,
      pick: () => {
        const start = customColorOf(categoryHex(value, theme));
        if (!custom && start) onChange(start);
      },
    },
  ];

  return (
    <View style={styles.field}>
      <FieldLabel text={CATEGORY_TEXTS.color} />
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={CATEGORY_TEXTS.color}
        style={styles.swatches}
      >
        {swatches.map(({ key, label, hex, checked, pick }) => (
          <Pressable
            key={key}
            accessibilityRole="radio"
            accessibilityLabel={label}
            accessibilityState={{ checked }}
            onPress={() => {
              settle();
              pick();
            }}
            style={[
              styles.swatch,
              { borderColor: checked ? colors.text : 'transparent' },
            ]}
          >
            <View
              style={[
                styles.dot,
                { backgroundColor: hex ?? colors.surfaceRaised },
              ]}
            >
              {hex ? null : (
                <Icon
                  name="palette-outline"
                  size={ICON_SIZE.sm}
                  color={colors.text}
                />
              )}
            </View>
          </Pressable>
        ))}
      </View>
      {custom ? <ColorPicker value={custom} onChange={onChange} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: SPACING[1],
  },
  swatches: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING[0],
  },
  swatch: {
    width: TOUCH_MIN,
    height: TOUCH_MIN,
    borderWidth: BORDER_WIDTH * 2,
    borderRadius: PILL_RADIUS,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
