import { type ReactNode, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text } from 'react-native';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { FilterBar } from './FilterBar';
import {
  FONT_SIZE,
  FONTS,
  lineHeight,
  SPACING,
  useTheme,
} from '../theme/theme';

export const SCREEN_SCROLL_ID = 'screen-scroll';

interface Props {
  title: string;
  navigator: ReactNode;
  filtered?: boolean;
  children: ReactNode;
}

export function ScreenScroll({
  title,
  navigator,
  filtered = true,
  children,
}: Props) {
  const { colors } = useTheme();
  const { status, sync } = useSpace();
  const [pulled, setPulled] = useState(false);
  if (pulled && status !== 'syncing') setPulled(false);

  return (
    <ScrollView
      testID={SCREEN_SCROLL_ID}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={pulled}
          onRefresh={() => {
            setPulled(true);
            sync();
          }}
          tintColor={colors.accent}
          colors={[colors.accent]}
          progressBackgroundColor={colors.surface}
        />
      }
    >
      <Text
        accessibilityRole="header"
        style={[styles.title, { color: colors.text }]}
      >
        {title}
      </Text>
      {navigator}
      {filtered ? <FilterBar /> : null}
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: SPACING[5],
    paddingTop: SPACING[0],
    paddingBottom: SPACING[7],
    gap: SPACING[4],
  },
  title: {
    fontFamily: FONTS.display,
    fontSize: FONT_SIZE.display,
    lineHeight: lineHeight(FONT_SIZE.display, 'display'),
  },
});
