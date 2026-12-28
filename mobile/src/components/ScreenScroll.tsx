import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import {
  Animated,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { EASE_IN_OUT, shiftOf, useReducedMotion, useRuns } from '../motion';
import { SPACING, useTheme } from '../theme/theme';
import { useViewport, ViewportContext } from '../viewport';
import { FilterButton } from './FilterButton';
import { Flow, PageContext, ReflowContext } from './Flow';
import type { ViewRef } from './layer';
import { placeOf } from './rowPlaces';

export const SCREEN_SCROLL_ID = 'screen-scroll';
export const SCREEN_STICKY_ID = 'screen-sticky';
export const SCREEN_CONTROLS_ID = 'screen-controls';
export const SCREEN_FLOW_ID = 'screen-flow';

const SCROLL_EVERY_MS = 50;

// docs/adr/0009-design-system-dunari.md
function useAnchor() {
  const still = useReducedMotion();
  const flow = useRef<ViewRef>(null);
  const tall = useRef<number | null>(null);
  const scroll = useRef({ y: 0, content: 0, room: 0 });
  const answered = useRef(0);
  const [runs, run] = useRuns<{ by: number }>(EASE_IN_OUT);
  const [asks, ask] = useState(0);
  const [reflow] = useState(() => () => ask((times) => times + 1));

  useLayoutEffect(() => {
    const was = tall.current;
    const now = flow.current ? placeOf(flow.current).height : null;
    tall.current = now;
    const asked = answered.current !== asks;
    answered.current = asks;
    if (!asked || still || was === null || now === null || now >= was) return;
    const { y, content, room } = scroll.current;
    const end = Math.max(0, content - (was - now) - room);
    if (y <= end) return;
    scroll.current = { y: end, content: content - (was - now), room };
    run({ by: end - y });
  });

  const [handlers] = useState(() => ({
    scrolled: ({
      nativeEvent: { contentOffset, contentSize, layoutMeasurement },
    }: NativeSyntheticEvent<NativeScrollEvent>) => {
      scroll.current = {
        y: contentOffset.y,
        content: contentSize.height,
        room: layoutMeasurement.height,
      };
    },
    sized: (height: number) => {
      const { y, room } = scroll.current;
      const end = Math.max(0, height - room);
      scroll.current = { y: Math.min(y, end), content: height, room };
    },
    settle: () => {
      if (flow.current) tall.current = placeOf(flow.current).height;
    },
  }));

  return { flow, reflow, runs, ...handlers };
}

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
  const { flow, reflow, runs, scrolled: placed, sized, settle } = useAnchor();
  const scrolled = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    placed(event);
    moved();
  };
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
          onScroll={scrolled}
          onScrollEndDrag={placed}
          onMomentumScrollEnd={scrolled}
          scrollEventThrottle={SCROLL_EVERY_MS}
          onContentSizeChange={(_, height) => {
            sized(height);
            resized();
          }}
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
          <Animated.View
            ref={flow}
            testID={SCREEN_FLOW_ID}
            collapsable={false}
            onLayout={settle}
            style={[styles.flow, { transform: shiftOf(runs) }]}
          >
            <ReflowContext value={reflow}>
              <PageContext value={order}>
                <Flow>{children}</Flow>
              </PageContext>
            </ReflowContext>
          </Animated.View>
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
