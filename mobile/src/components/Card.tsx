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
import { Flow, ReflowContext } from './Flow';
import { Fold } from './Fold';
import { FoldHeading } from './FoldHeading';
import { InfoButton } from './InfoButton';
import { Backdrop, Clip, useResize } from './Resize';

interface Props {
  title?: string;
  aside?: string;
  asideColor?: string;
  info?: string;
  footer?: ReactNode;
  children: ReactNode;
}

export function Card({
  title,
  aside,
  asideColor,
  info,
  footer,
  children,
}: Props) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(true);
  const { box, reflow, settle, resizing } = useResize();

  return (
    <View ref={box} collapsable={false} onLayout={settle} style={styles.card}>
      <Backdrop
        resizing={resizing}
        radius={RADIUS.mobileCard}
        backgroundColor={colors.surface}
        borderColor={colors.border}
      />
      <ReflowContext value={reflow}>
        {title ? (
          <FoldHeading
            title={title}
            aside={aside}
            asideColor={asideColor}
            extra={info ? <InfoButton about={title} text={info} /> : null}
            open={open}
            onToggle={() => setOpen(!open)}
            style={styles.heading}
          />
        ) : null}
        <Clip runs={resizing.runs}>
          <Fold open={open}>
            <View style={[styles.content, title ? styles.under : null]}>
              <Flow>
                {children}
                {footer}
              </Flow>
            </View>
          </Fold>
        </Clip>
      </ReflowContext>
    </View>
  );
}

export function MutedLine({ text }: { text: string }) {
  const { colors } = useTheme();
  return <Text style={[styles.empty, { color: colors.muted }]}>{text}</Text>;
}

const styles = StyleSheet.create({
  card: {
    padding: SPACING[5] + BORDER_WIDTH,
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
