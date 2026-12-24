import { type ReactNode, useRef, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import {
  FONT_SIZE,
  FONTS,
  lineHeight,
  SPACING,
  useTheme,
} from '../theme/theme';
import { useViewport, ViewportContext } from '../viewport';
import { FilterBar } from './FilterBar';
import type { ViewRef } from './layer';

export const SCREEN_SCROLL_ID = 'screen-scroll';
export const SCREEN_STICKY_ID = 'screen-sticky';

const STICKY = 1;
const SCROLL_EVERY_MS = 50;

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
  const room = useRef<ViewRef>(null);
  const { viewport, moved } = useViewport(room);
  if (pulled && status !== 'syncing') setPulled(false);

  return (
    <ViewportContext value={viewport}>
      <View ref={room} collapsable={false} onLayout={moved} style={styles.room}>
        <ScrollView
          stickyHeaderIndices={[STICKY]}
          onScroll={moved}
          onMomentumScrollEnd={moved}
          scrollEventThrottle={SCROLL_EVERY_MS}
          onContentSizeChange={moved}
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
          <View
            testID={SCREEN_STICKY_ID}
            style={[styles.sticky, { backgroundColor: colors.background }]}
          >
            {navigator}
            {filtered ? <FilterBar /> : null}
          </View>
          {children}
        </ScrollView>
      </View>
    </ViewportContext>
  );
}

const styles = StyleSheet.create({
  room: {
    flex: 1,
  },
  sticky: {
    marginHorizontal: -SPACING[5],
    paddingHorizontal: SPACING[5],
    paddingVertical: SPACING[1],
    gap: SPACING[2],
  },
  content: {
    paddingHorizontal: SPACING[5],
    paddingTop: SPACING[0],
    paddingBottom: SPACING[7],
    gap: SPACING[3],
  },
  title: {
    fontFamily: FONTS.display,
    fontSize: FONT_SIZE.display,
    lineHeight: lineHeight(FONT_SIZE.display, 'display'),
  },
});
