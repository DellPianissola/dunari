import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ENTRY_TEXTS as WELCOME_TEXTS } from '@dunari/core/lib/entry';
import {
  BORDER_WIDTH,
  FONT_SIZE,
  FONTS,
  lineHeight,
  RADIUS,
  SPACING,
  useTheme,
} from '../theme/theme';
import { AppVersion } from './AppVersion';
import { Lockup } from './brand/Lockup';
import { KeyboardAvoider } from './KeyboardAvoider';
import { Backdrop, Clip, Under, useResize } from './Resize';

interface Props {
  title: string;
  children: ReactNode;
}

export function AuthFrame({ title, children }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { box, settle, resizing } = useResize();

  return (
    <KeyboardAvoider style={styles.fill}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + SPACING[6],
            paddingBottom: insets.bottom + SPACING[7],
          },
        ]}
      >
        <Lockup />
        <Text style={[styles.headline, { color: colors.text }]}>
          {WELCOME_TEXTS.headline}
        </Text>
        <View
          ref={box}
          collapsable={false}
          onLayout={settle}
          style={styles.card}
        >
          <Backdrop
            resizing={resizing}
            radius={RADIUS.card}
            backgroundColor={colors.surface}
            borderColor={colors.border}
          />
          <Text
            accessibilityRole="header"
            style={[styles.title, { color: colors.text }]}
          >
            {title}
          </Text>
          <Clip
            runs={resizing.runs}
            style={styles.grow}
            contentStyle={styles.fields}
          >
            {children}
          </Clip>
          <Under resizing={resizing}>
            <AppVersion />
          </Under>
        </View>
      </ScrollView>
    </KeyboardAvoider>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: SPACING[7],
  },
  headline: {
    marginTop: SPACING[8],
    fontFamily: FONTS.display,
    fontSize: FONT_SIZE.hero,
    lineHeight: lineHeight(FONT_SIZE.hero, 'display'),
  },
  card: {
    marginTop: SPACING[7],
    padding: SPACING[6] + BORDER_WIDTH,
    gap: SPACING[5],
  },
  grow: {
    marginHorizontal: -SPACING[6],
  },
  fields: {
    paddingHorizontal: SPACING[6],
    gap: SPACING[5],
  },
  title: {
    fontFamily: FONTS.semibold,
    fontSize: FONT_SIZE.section,
  },
});
