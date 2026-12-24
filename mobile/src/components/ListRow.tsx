import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatCents } from '@dunari/core/lib/money';
import {
  FONT_SIZE,
  FONTS,
  ICON_SIZE,
  OPACITY,
  SPACING,
  TOUCH_MIN,
  useTheme,
} from '../theme/theme';
import { Icon } from './Icon';

interface Props {
  leading?: ReactNode;
  name: string;
  caption?: string | null;
  cents: number;
  amountColor?: string;
  plain?: boolean;
  onPress: () => void;
}

export function ListRow({
  leading,
  name,
  caption,
  cents,
  amountColor,
  plain = false,
  onPress,
}: Props) {
  const { colors } = useTheme();
  const amount = formatCents(cents);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[name, caption, amount].filter(Boolean).join(', ')}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        plain ? null : styles.divided,
        {
          borderColor: colors.border,
          opacity: pressed ? OPACITY.pressedRow : 1,
        },
      ]}
    >
      {leading}
      <View style={styles.texts}>
        <Text numberOfLines={1} style={[styles.name, { color: colors.text }]}>
          {name}
        </Text>
        {caption ? (
          <Text
            numberOfLines={plain ? 2 : 1}
            style={[styles.caption, { color: colors.muted }]}
          >
            {caption}
          </Text>
        ) : null}
      </View>
      <Text style={[styles.amount, { color: amountColor ?? colors.text }]}>
        {amount}
      </Text>
      <Icon name="chevron-right" size={ICON_SIZE.lg} color={colors.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: TOUCH_MIN + SPACING[4],
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING[3],
    paddingVertical: SPACING[2],
  },
  divided: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  texts: {
    flex: 1,
    gap: SPACING[0],
  },
  name: {
    fontFamily: FONTS.semibold,
    fontSize: FONT_SIZE.input,
  },
  caption: {
    fontFamily: FONTS.regular,
    fontSize: FONT_SIZE.small,
  },
  amount: {
    fontFamily: FONTS.semibold,
    fontSize: FONT_SIZE.body,
    fontVariant: ['tabular-nums'],
  },
});
