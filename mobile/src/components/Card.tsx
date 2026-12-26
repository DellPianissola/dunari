import { type ReactNode, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  BORDER_WIDTH,
  FONT_SIZE,
  FONTS,
  lineHeight,
  RADIUS,
  SPACING,
  TOUCH_MIN,
  useTheme,
} from '../theme/theme';
import { Fold } from './Fold';
import { FoldHeading } from './FoldHeading';
import { InfoButton } from './InfoButton';
import { useFold } from './useFold';

interface Props {
  title?: string;
  aside?: string;
  info?: string;
  footer?: ReactNode;
  children: ReactNode;
}

export function Card({ title, aside, info, footer, children }: Props) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(true);
  const { toggle, fold } = useFold(open, () => setOpen(!open));

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      {title ? (
        <FoldHeading
          title={title}
          aside={aside}
          extra={info ? <InfoButton about={title} text={info} /> : null}
          open={open}
          onToggle={toggle}
          style={styles.heading}
        />
      ) : null}
      <Fold {...fold}>
        <View style={[styles.content, title ? styles.under : null]}>
          {children}
          {footer}
        </View>
      </Fold>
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
    borderWidth: BORDER_WIDTH,
    borderRadius: RADIUS.mobileCard,
  },
  heading: {
    marginVertical: (lineHeight(FONT_SIZE.lead) - TOUCH_MIN) / 2,
    zIndex: 1,
  },
  content: {
    gap: SPACING[4],
  },
  under: {
    paddingTop: SPACING[4],
  },
  empty: {
    fontFamily: FONTS.regular,
    fontSize: FONT_SIZE.body,
    lineHeight: lineHeight(FONT_SIZE.body),
  },
});
