import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  BORDER_WIDTH,
  FONT_SIZE,
  FONTS,
  lineHeight,
  RADIUS,
  SPACING,
  useTheme,
} from '../theme/theme';

interface Props {
  title?: string;
  aside?: string;
  children: ReactNode;
}

export function Card({ title, aside, children }: Props) {
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      {title ? (
        <View style={styles.heading}>
          <Text
            accessibilityRole="header"
            style={[styles.title, { color: colors.text }]}
          >
            {title}
          </Text>
          {aside ? (
            <Text style={[styles.aside, { color: colors.text }]}>{aside}</Text>
          ) : null}
        </View>
      ) : null}
      {children}
    </View>
  );
}

export function EmptyLine({ text }: { text: string }) {
  const { colors } = useTheme();
  return <Text style={[styles.empty, { color: colors.muted }]}>{text}</Text>;
}

const styles = StyleSheet.create({
  card: {
    padding: SPACING[5],
    gap: SPACING[4],
    borderWidth: BORDER_WIDTH,
    borderRadius: RADIUS.mobileCard,
  },
  heading: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: SPACING[4],
  },
  title: {
    flexShrink: 1,
    fontFamily: FONTS.semibold,
    fontSize: FONT_SIZE.lead,
  },
  aside: {
    fontFamily: FONTS.semibold,
    fontSize: FONT_SIZE.input,
    fontVariant: ['tabular-nums'],
  },
  empty: {
    fontFamily: FONTS.regular,
    fontSize: FONT_SIZE.body,
    lineHeight: lineHeight(FONT_SIZE.body),
  },
});
