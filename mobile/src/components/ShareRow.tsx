import { StyleSheet, Text, View } from 'react-native';
import { FONT_SIZE, FONTS, SPACING, TOUCH_MIN, useTheme } from '../theme/theme';
import { ColorDot } from './ColorDot';
import { useMoney } from '@dunari/core/sync/hiddenValues';

interface Props {
  color: string;
  name: string;
  cents: number;
  percent?: number;
}

export function ShareRow({ color, name, cents, percent }: Props) {
  const money = useMoney();
  const { colors } = useTheme();

  return (
    <View style={[styles.row, { borderColor: colors.border }]}>
      <ColorDot color={color} />
      <Text numberOfLines={1} style={[styles.name, { color: colors.text }]}>
        {name}
      </Text>
      <Text style={[styles.amount, { color: colors.text }]}>
        {money(cents)}
      </Text>
      {percent === undefined ? null : (
        <Text style={[styles.percent, { color: colors.muted }]}>
          {percent}%
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING[3],
    paddingVertical: SPACING[3],
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  name: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZE.body,
  },
  amount: {
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZE.body,
    fontVariant: ['tabular-nums'],
  },
  percent: {
    width: TOUCH_MIN,
    textAlign: 'right',
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZE.label,
    fontVariant: ['tabular-nums'],
  },
});
