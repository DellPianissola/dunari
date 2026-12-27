import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  BORDER_WIDTH,
  FONT_SIZE,
  FONTS,
  RADIUS,
  SPACING,
  useTheme,
} from '../theme/theme';
import { ListRow } from './ListRow';
import { Meter } from './Meter';

interface Props {
  name: string;
  caption: string | null;
  cents: number;
  percent: number;
  finished: string | null;
  alert?: boolean;
  start: string;
  end?: string;
  onPress: () => void;
  children?: ReactNode;
}

export function ProgressItem({
  name,
  caption,
  cents,
  percent,
  finished,
  alert = false,
  start,
  end,
  onPress,
  children,
}: Props) {
  const { colors } = useTheme();
  const done = finished ? colors.positive : colors.accent;
  const tone = alert ? colors.negative : done;

  return (
    <View
      style={[
        styles.item,
        { backgroundColor: colors.background, borderColor: colors.border },
      ]}
    >
      <ListRow
        plain
        name={name}
        caption={caption}
        cents={cents}
        onPress={onPress}
      />
      <Meter label={name} percent={percent} color={tone} />
      <View style={styles.foot}>
        <Text style={[styles.figure, { color: colors.muted }]}>{start}</Text>
        <Text
          style={[
            styles.figure,
            { color: finished || alert ? tone : colors.text },
          ]}
        >
          {finished ?? end}
        </Text>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  item: {
    paddingHorizontal: SPACING[4],
    paddingTop: SPACING[1],
    paddingBottom: SPACING[4],
    gap: SPACING[3],
    borderWidth: BORDER_WIDTH,
    borderRadius: RADIUS.mobileCard,
  },
  foot: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    columnGap: SPACING[3],
  },
  figure: {
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZE.small,
    fontVariant: ['tabular-nums'],
  },
});
