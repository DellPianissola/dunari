import { SPACING, TOUCH_MIN } from '../theme/theme';
import type { Frame } from '../viewport';

const GAP = SPACING[0];
const MARGIN = SPACING[4];
const MIN_WIDTH = TOUCH_MIN * 5;
const MAX_HEIGHT = TOUCH_MIN * 7;

export interface Placement {
  left: number;
  width: number;
  maxHeight: number;
  top?: number;
  bottom?: number;
}

export function menuPlacement(
  anchor: Frame,
  room: Frame,
  minWidth = MIN_WIDTH,
): Placement {
  const y = anchor.y - room.y;
  const above = y - GAP - MARGIN;
  const below = room.height - y - anchor.height - GAP - MARGIN;
  const width = Math.min(
    Math.max(anchor.width, minWidth),
    room.width - MARGIN * 2,
  );
  const left = Math.min(anchor.x - room.x, room.width - MARGIN - width);
  const fits = { left: Math.max(left, MARGIN), width };
  return below >= Math.min(MAX_HEIGHT, above)
    ? {
        ...fits,
        top: y + anchor.height + GAP,
        maxHeight: Math.min(MAX_HEIGHT, below),
      }
    : {
        ...fits,
        bottom: room.height - y + GAP,
        maxHeight: Math.min(MAX_HEIGHT, above),
      };
}
