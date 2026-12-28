import {
  type ReactNode,
  startTransition,
  useDeferredValue,
  useEffect,
  useState,
} from 'react';
import { Animated, StyleSheet, useWindowDimensions, View } from 'react-native';
import { MOTION } from '../../../brand/theme';
import { afterStill, Offstage, useGlide } from '../motion';

const IDLE_MS = MOTION.duration.slow * 2;

export const deckPageId = (key: string) => `deck-page-${key}`;

interface Page {
  key: string;
  node: ReactNode;
}

interface Props {
  active: string;
  pages: Page[];
}

interface Deck {
  active: string;
  slot: number;
  slots: Record<string, number | null>;
}

const nodesOf = (pages: Page[]): Record<string, ReactNode> =>
  Object.fromEntries(pages.map(({ key, node }) => [key, node]));

function turned(deck: Deck, active: string, forward: boolean): Deck {
  const slot = deck.slot + (forward ? 1 : -1);
  const others = Object.entries(deck.slots).map(([key, at]) => [
    key,
    at === slot ? null : at,
  ]);
  return {
    active,
    slot,
    slots: { ...Object.fromEntries(others), [active]: slot },
  };
}

export function ScreenDeck({ active, pages }: Props) {
  const { width } = useWindowDimensions();
  const [deck, setDeck] = useState<Deck>({
    active,
    slot: 0,
    slots: { [active]: 0 },
  });
  const at = useGlide(deck.slot);
  const settled = useDeferredValue(active);
  const [held, setHeld] = useState(() => nodesOf(pages));
  const [caughtUp, setCaughtUp] = useState(pages);
  const next = pages.find(({ key }) => !(key in deck.slots))?.key;

  if (deck.active !== active) {
    const order = (sought: string) =>
      pages.findIndex(({ key }) => key === sought);
    setDeck(turned(deck, active, order(active) > order(deck.active)));
  }

  // A transition a newer page overtook still commits: it only names its pages.
  const fresh =
    caughtUp === pages ? pages : pages.filter(({ key }) => key === active);
  if (fresh.some(({ key, node }) => held[key] !== node)) {
    setHeld({ ...held, ...nodesOf(fresh) });
  }
  useEffect(() => {
    return afterStill(() => startTransition(() => setCaughtUp(pages)), IDLE_MS);
  }, [pages]);

  useEffect(() => {
    if (next === undefined) return;
    return afterStill(
      () =>
        startTransition(() =>
          setDeck((current) =>
            next in current.slots
              ? current
              : { ...current, slots: { ...current.slots, [next]: null } },
          ),
        ),
      IDLE_MS,
    );
  }, [next, active]);

  const place = (slot: number | null) =>
    slot === null
      ? width
      : Animated.multiply(Animated.subtract(slot, at), width);

  return (
    <View style={styles.deck}>
      {pages.map(({ key }) => {
        if (!(key in deck.slots)) return null;
        const resting = key !== active;
        return (
          <Animated.View
            key={key}
            testID={deckPageId(key)}
            pointerEvents={resting ? 'none' : 'auto'}
            accessibilityElementsHidden={resting}
            importantForAccessibility={resting ? 'no-hide-descendants' : 'auto'}
            style={[
              StyleSheet.absoluteFill,
              { transform: [{ translateX: place(deck.slots[key]) }] },
            ]}
          >
            <Offstage value={key !== settled}>{held[key]}</Offstage>
          </Animated.View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  deck: {
    flex: 1,
    overflow: 'hidden',
  },
});
