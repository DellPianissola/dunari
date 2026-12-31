import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { NO_DAY } from '@dunari/core/lib/ledger';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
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
import { useMoney } from '@dunari/core/sync/hiddenValues';

interface Props {
  day?: string;
  leading?: ReactNode;
  name: string;
  caption?: string | null;
  cents: number;
  amountColor?: string;
  plain?: boolean;
  divided?: boolean;
  onPress: () => void;
}

export function ListRow({
  day,
  leading,
  name,
  caption,
  cents,
  amountColor,
  plain = false,
  divided = !plain,
  onPress,
}: Props) {
  const money = useMoney();
  const { colors } = useTheme();
  const amount = money(cents);
  const dated = day && day !== NO_DAY ? `${SCREEN_TEXTS.day} ${day}` : null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[dated, name, caption, amount]
        .filter(Boolean)
        .join(', ')}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        divided ? styles.divided : null,
        {
          borderColor: colors.border,
          opacity: pressed ? OPACITY.pressedRow : 1,
        },
      ]}
    >
      {day ? (
        <Text style={[styles.day, { color: colors.muted }]}>{day}</Text>
      ) : null}
      {leading}
      <View style={styles.texts}>
        <Text numberOfLines={1} style={[styles.name, { color: colors.text }]}>
          {name}
        </Text>
        {caption ? (
          <Text
            numberOfLines={plain || day ? 2 : 1}
            style={[styles.caption, { color: colors.muted }]}
          >
            {caption}
          </Text>
        ) : null}
      </View>
      <Text style={[styles.amount, { color: amountColor ?? colors.text }]}>
        {amount}
      </Text>
      {day ? null : (
        <Icon name="chevron-right" size={ICON_SIZE.lg} color={colors.muted} />
      )}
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
  day: {
    minWidth: SPACING[6],
    textAlign: 'center',
    fontFamily: FONTS.semibold,
    fontSize: FONT_SIZE.label,
    fontVariant: ['tabular-nums'],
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
