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
import { DuneBackdrop } from './brand/DuneBackdrop';
import { Lockup } from './brand/Lockup';
import { KeyboardAvoider } from './KeyboardAvoider';

interface Props {
  title: string;
  lead: string;
  children: ReactNode;
}

export function AuthFrame({ title, lead, children }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <DuneBackdrop>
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
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.heading}>
              <Text
                accessibilityRole="header"
                style={[styles.title, { color: colors.text }]}
              >
                {title}
              </Text>
              <Text style={[styles.lead, { color: colors.muted }]}>{lead}</Text>
            </View>
            {children}
          </View>
        </ScrollView>
      </KeyboardAvoider>
    </DuneBackdrop>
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
    padding: SPACING[6],
    gap: SPACING[5],
    borderWidth: BORDER_WIDTH,
    borderRadius: RADIUS.card,
  },
  heading: {
    gap: SPACING[0],
  },
  title: {
    fontFamily: FONTS.semibold,
    fontSize: FONT_SIZE.section,
  },
  lead: {
    fontFamily: FONTS.regular,
    fontSize: FONT_SIZE.body,
  },
});
