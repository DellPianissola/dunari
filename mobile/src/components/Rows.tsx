import {
  Children,
  isValidElement,
  type ReactNode,
  use,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
} from 'react';
import {
  Animated,
  type StyleProp,
  StyleSheet,
  type ViewStyle,
} from 'react-native';
import {
  AtRest,
  EASE_IN_OUT,
  OnScreen,
  useReducedMotion,
  useRuns,
} from '../motion';
import { SPACING } from '../theme/theme';
import type { ViewRef } from './layer';
import { placeOf, type RowPlace, type RowPlaces } from './rowPlaces';
import { Turn } from './Turn';

export const LEAVING_ROW_ID = 'leaving-row';

const EMPTY_KEY = 'empty';
const DROP = SPACING[4];
const ASIDE = SPACING[8];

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

function MovingRows({ items }: { items: Item[] }) {
  const still = useReducedMotion();
  const onScreen = use(OnScreen);
  const rows = useRef(new Map<string, ViewRef>());
  const places = useRef<RowPlaces | null>(null);
  const last = useRef<Item[]>([]);
  const count = useRef(0);
  const [moves, run] = useRuns<Moves>(EASE_IN_OUT);
  const keys = items.map((item) => item.key).join('|');

  const follow = useEffectEvent(() => {
    const before = places.current;
    const now: RowPlaces = new Map();
    rows.current.forEach((row, key) => now.set(key, placeOf(row)));
    places.current = now;
    if (!before || still || !onScreen) return;
    run({ id: (count.current += 1), ...movesOf(before, now, last.current) });
  });
  useLayoutEffect(() => {
    follow();
  }, [keys]);
  useEffect(() => {
    last.current = items;
  });

  const placed = (key: string) => ({
    opacity: moves.find(({ fresh }) => fresh.has(key))?.progress ?? 1,
    transform: moves.map(({ progress, fresh, shifts }) => ({
      translateY: between(
        progress,
        fresh.has(key) ? -DROP : (shifts.get(key) ?? 0),
        0,
      ),
    })),
  });

  return (
    <>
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
    </>
  );
}

interface Props {
  order?: string;
  empty?: ReactNode;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}

export function Rows({ order = '', empty, style, children }: Props) {
  const nodes = Children.toArray(children);
  const items = nodes.map((node, index) => ({
    key: String((isValidElement(node) && node.key) || index),
    node,
  }));
  const shown =
    items.length === 0 && empty ? [{ key: EMPTY_KEY, node: empty }] : items;

  return (
    <Turn whole order={order} style={style}>
      <MovingRows items={shown} />
    </Turn>
  );
}

const styles = StyleSheet.create({
  leaving: {
    position: 'absolute',
    left: 0,
    right: 0,
  },
});
