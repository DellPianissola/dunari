import { type ReactNode, useRef, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { SPACING, useTheme } from '../theme/theme';
import { useViewport, ViewportContext } from '../viewport';
import { FilterBar } from './FilterBar';
import type { ViewRef } from './layer';

export const SCREEN_SCROLL_ID = 'screen-scroll';
export const SCREEN_STICKY_ID = 'screen-sticky';
export const SCREEN_CONTROLS_ID = 'screen-controls';

const STICKY = 0;
const SCROLL_EVERY_MS = 50;

interface Props {
  navigator: ReactNode;
  filtered?: boolean;
  sortable?: boolean;
  children: ReactNode;
}

export function ScreenScroll({
  navigator,
  filtered = true,
  sortable,
  children,
}: Props) {
  const { colors } = useTheme();
  const { status, sync } = useSpace();
  const [pulled, setPulled] = useState(false);
  const room = useRef<ViewRef>(null);
  const { viewport, moved, resized } = useViewport(room);
  if (pulled && status !== 'syncing') setPulled(false);

  return (
    <ViewportContext value={viewport}>
      <View ref={room} collapsable={false} onLayout={moved} style={styles.room}>
        <ScrollView
          stickyHeaderIndices={[STICKY]}
          onScroll={moved}
          onMomentumScrollEnd={moved}
          scrollEventThrottle={SCROLL_EVERY_MS}
          onContentSizeChange={resized}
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
          <View
            testID={SCREEN_STICKY_ID}
            style={[styles.sticky, { backgroundColor: colors.background }]}
          >
            {/* A sticky child loses its own style to a wrapper: gap goes inside. */}
            <View testID={SCREEN_CONTROLS_ID} style={styles.controls}>
              {navigator}
              {filtered ? <FilterBar sortable={sortable} /> : null}
            </View>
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
  },
  controls: {
    gap: SPACING[3],
  },
  content: {
    paddingHorizontal: SPACING[5],
    paddingTop: SPACING[0],
    paddingBottom: SPACING[7],
    gap: SPACING[3],
  },
});
