import {
  createContext,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import type { ViewRef } from './components/layer';
import { MOTION } from '../../brand/theme';
import { type Glide, Offstage, useGlide } from './motion';

const ENOUGH = 0.3;

export interface Frame {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const frameOf = (target: RefObject<ViewRef | null>): Promise<Frame> =>
  new Promise((resolve) =>
    target.current?.measureInWindow((x, y, width, height) =>
      resolve({ x, y, width, height }),
    ),
  );

export function inView(item: Frame, room: Frame, enough = ENOUGH): boolean {
  const margin = item.height * enough;
  return (
    item.y + margin < room.y + room.height &&
    item.y + item.height - margin > room.y
  );
}

export interface Viewport {
  measure: () => Promise<Frame>;
  watch: (listener: () => void) => () => void;
}

export const ViewportContext = createContext<Viewport | null>(null);

export function useViewport(room: RefObject<ViewRef | null>): {
  viewport: Viewport;
  moved: () => void;
  resized: () => void;
} {
  const [host] = useState(() => {
    const listeners = new Set<() => void>();
    let resting: ReturnType<typeof setTimeout> | undefined;
    const moved = () => listeners.forEach((listener) => listener());
    return {
      viewport: {
        measure: () => frameOf(room),
        watch: (listener: () => void) => {
          listeners.add(listener);
          return () => {
            listeners.delete(listener);
          };
        },
      },
      moved,
      resized: () => {
        clearTimeout(resting);
        resting = setTimeout(moved, MOTION.duration.fast);
      },
    };
  });
  return host;
}

export function useSeen(enough = ENOUGH) {
  const viewport = useContext(ViewportContext);
  const ref = useRef<ViewRef>(null);
  const [seen, setSeen] = useState(viewport === null);

  const look = useCallback(() => {
    if (!viewport) return;
    void Promise.all([frameOf(ref), viewport.measure()]).then(([item, room]) =>
      setSeen(inView(item, room, enough)),
    );
  }, [viewport, enough]);
  useEffect(() => viewport?.watch(look), [viewport, look]);

  return { seen, ref, look };
}

export function useEntrance(to: number, glide: Glide & { from: number }) {
  const offstage = useContext(Offstage);
  const [met, setMet] = useState(!offstage);
  const [entered, setEntered] = useState(false);
  if (!offstage && !met) setMet(true);
  const { seen = true, duration = MOTION.duration.slow } = glide;

  useEffect(() => {
    if (!met || !seen) return;
    const done = setTimeout(() => setEntered(true), duration);
    return () => clearTimeout(done);
  }, [met, seen, duration]);

  return useGlide(met ? to : glide.from, {
    ...glide,
    duration: entered ? MOTION.duration.slow : duration,
  });
}

export function useReveal() {
  const { seen, ref, look } = useSeen();
  return { grown: useEntrance(1, { from: 0, seen }), ref, look };
}
