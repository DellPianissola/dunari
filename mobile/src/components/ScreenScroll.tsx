import { type ReactNode, useRef, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { SPACING, useTheme } from '../theme/theme';
import { useViewport, ViewportContext } from '../viewport';
import { FilterButton } from './FilterButton';
import { Flow, PageContext } from './Flow';
import type { ViewRef } from './layer';

export const SCREEN_SCROLL_ID = 'screen-scroll';
export const SCREEN_STICKY_ID = 'screen-sticky';
export const SCREEN_CONTROLS_ID = 'screen-controls';

const SCROLL_EVERY_MS = 50;

interface Props {
  order: string;
  navigator: ReactNode;
  filtered?: boolean;
  pinned?: ReactNode;
  children: ReactNode;
}

export function ScreenScroll({
  order,
  navigator,
  filtered = true,
  pinned,
  children,
}: Props) {
  const { colors } = useTheme();
  const { status, sync } = useSpace();
  const [pulled, setPulled] = useState(false);
  const room = useRef<ViewRef>(null);
  const { viewport, moved, resized } = useViewport(room);
  if (pulled && status !== 'syncing') setPulled(false);

  // A sticky child loses its own style to a wrapper: the row goes inside.
  const controls = (
    <View testID={SCREEN_CONTROLS_ID} style={styles.controls}>
      <View style={styles.navigator}>{navigator}</View>
      {filtered ? <FilterButton /> : null}
    </View>
  );

  return (
    <ViewportContext value={viewport}>
      <View ref={room} collapsable={false} onLayout={moved} style={styles.room}>
        <ScrollView
          stickyHeaderIndices={[pinned ? 1 : 0]}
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
          {pinned ? controls : null}
          <View
            testID={SCREEN_STICKY_ID}
            style={[styles.sticky, { backgroundColor: colors.background }]}
          >
            {pinned ?? controls}
          </View>
          <View style={styles.flow}>
            <PageContext value={order}>
              <Flow>{children}</Flow>
            </PageContext>
          </View>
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING[2],
  },
  navigator: {
    flex: 1,
  },
  flow: {
    gap: SPACING[3],
  },
  content: {
    paddingHorizontal: SPACING[5],
    paddingTop: SPACING[0],
    paddingBottom: SPACING[7],
    gap: SPACING[3],
  },
});
