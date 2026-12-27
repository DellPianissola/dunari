import {
  Children,
  createContext,
  isValidElement,
  type ReactNode,
  use,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { Animated, StyleSheet } from 'react-native';
import { AtRest, EASE_IN_OUT, useReducedMotion, useRuns } from '../motion';
import { SPACING } from '../theme/theme';
import type { ViewRef } from './layer';
import { placeOf, type RowPlace, type RowPlaces } from './rowPlaces';

export const LEAVING_ROW_ID = 'leaving-row';

const DROP = SPACING[4];
const ASIDE = SPACING[8];
const MAX_LEAVING = 4;
export const ReflowContext = createContext<() => void>(() => undefined);
const AT_PLACE = { opacity: 1, transform: [] };

interface Item {
  key: string;
  node: ReactNode;
}

interface Moves {
  id: number;
  shifts: ReadonlyMap<string, number>;
  fresh: ReadonlySet<string>;
  gone: (Item & { place: RowPlace })[];
}

function movesOf(
  before: RowPlaces,
  now: RowPlaces,
  old: Item[],
): Omit<Moves, 'id'> {
  const shifts = new Map<string, number>();
  const fresh = new Set<string>();
  now.forEach(({ top }, key) => {
    const was = before.get(key);
    if (!was) fresh.add(key);
    else if (was.top !== top) shifts.set(key, was.top - top);
  });
  const gone = old.flatMap((item) => {
    const place = now.has(item.key) ? undefined : before.get(item.key);
    return place ? [{ ...item, place }] : [];
  });
  return { shifts, fresh, gone };
}

const between = (progress: Animated.Value, start: number, end: number) =>
  progress.interpolate({ inputRange: [0, 1], outputRange: [start, end] });

interface Props {
  order?: string;
  shape?: string;
  children: ReactNode;
}

function itemsOf(children: ReactNode): Item[] {
  return Children.toArray(children).map((node, index) => ({
    key: String((isValidElement(node) && node.key) || index),
    node,
  }));
}

export function Flow({ order = '', shape = '', children }: Props) {
  const items = itemsOf(children);
  const still = useReducedMotion();
  const above = use(ReflowContext);
  const rows = useRef(new Map<string, ViewRef>());
  const places = useRef<RowPlaces | null>(null);
  const last = useRef<Item[]>([]);
  const page = useRef(order);
  const count = useRef(0);
  const [moves, run] = useRuns<Moves>(EASE_IN_OUT);
  const [asked, ask] = useState(0);
  const keys = items.map((item) => item.key).join('|');

  const follow = useEffectEvent(() => {
    const before = places.current;
    if (still || page.current !== order) {
      page.current = order;
      before?.forEach((_, key) => {
        if (!rows.current.has(key)) before.delete(key);
      });
      places.current ??= new Map();
      return;
    }
    const now: RowPlaces = new Map();
    rows.current.forEach((row, key) => now.set(key, placeOf(row)));
    places.current = now;
    if (!before) return;
    above();
    const { shifts, fresh, gone } = movesOf(before, now, last.current);
    const left = gone.length > MAX_LEAVING ? [] : gone;
    if (shifts.size + fresh.size + left.length === 0) return;
    run({ id: (count.current += 1), shifts, fresh, gone: left });
  });
  useLayoutEffect(() => {
    follow();
  }, [keys, order, shape, asked]);
  useEffect(() => {
    last.current = items;
  });
  const [reflow] = useState(() => () => ask((times) => times + 1));

  const placed = (key: string) => {
    if (moves.length === 0) return AT_PLACE;
    return {
      opacity: moves.find(({ fresh }) => fresh.has(key))?.progress ?? 1,
      transform: moves.map(({ progress, fresh, shifts }) => ({
        translateY: between(
          progress,
          fresh.has(key) ? -DROP : (shifts.get(key) ?? 0),
          0,
        ),
      })),
    };
  };

  return (
    <ReflowContext value={reflow}>
      {items.map(({ key, node }) => (
        <Animated.View
          key={key}
          ref={(row: ViewRef | null) => {
            if (!row) return;
            rows.current.set(key, row);
            return () => {
              rows.current.delete(key);
            };
          }}
          collapsable={false}
          onLayout={({ nativeEvent: { layout } }) =>
            places.current?.set(key, { top: layout.y, height: layout.height })
          }
          style={placed(key)}
        >
          {node}
        </Animated.View>
      ))}
      {moves.flatMap(({ id, progress, gone }) =>
        gone.map(({ key, node, place }) => (
          <Animated.View
            key={`${LEAVING_ROW_ID}:${id}:${key}`}
            testID={LEAVING_ROW_ID}
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[
              styles.leaving,
              place,
              {
                opacity: between(progress, 1, 0),
                transform: [{ translateX: between(progress, 0, -ASIDE) }],
              },
            ]}
          >
            <AtRest value>{node}</AtRest>
          </Animated.View>
        )),
      )}
    </ReflowContext>
  );
}

const styles = StyleSheet.create({
  leaving: {
    position: 'absolute',
    left: 0,
    right: 0,
  },
});
