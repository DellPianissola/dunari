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
import { Cents } from './Cents';
import { Grow } from './Grow';
import { InfoButton } from './InfoButton';

interface Props {
  title?: string;
  aside?: string;
  asideCents?: number;
  info?: string;
  footer?: ReactNode;
  children: ReactNode;
}

export function Card({
  title,
  aside,
  asideCents,
  info,
  footer,
  children,
}: Props) {
  const { colors } = useTheme();
  const asideStyle = [styles.aside, { color: colors.text }];

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      {title ? (
        <View style={styles.heading}>
          <View style={styles.titled}>
            <Text
              accessibilityRole="header"
              style={[styles.title, { color: colors.text }]}
            >
              {title}
            </Text>
            {info ? <InfoButton about={title} text={info} /> : null}
          </View>
          {aside ? <Text style={asideStyle}>{aside}</Text> : null}
          {asideCents === undefined ? null : (
            <Cents value={asideCents} style={asideStyle} />
          )}
        </View>
      ) : null}
      <Grow style={styles.grow} contentStyle={styles.content}>
        {children}
      </Grow>
      {footer}
    </View>
  );
}

export function MutedLine({ text }: { text: string }) {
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
  grow: {
    marginHorizontal: -SPACING[5],
  },
  content: {
    paddingHorizontal: SPACING[5],
    gap: SPACING[4],
  },
  heading: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: SPACING[4],
  },
  titled: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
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
