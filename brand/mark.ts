import { PALETTE } from './theme';

export type MarkTone = 'sky' | 'sun' | 'moon' | 'dune' | 'deep';

export function markFills(deep: string): Record<MarkTone, string> {
  return {
    sky: PALETTE.copper,
    sun: PALETTE.ivory,
    moon: PALETTE.sand,
    dune: PALETTE.sand,
    deep,
  };
}

export const MARK_VIEWBOX = { width: 104, height: 100 };

export const MARK_OUTLINE =
  'M0 0H56C82 0 104 22 104 50C104 78 82 100 54 100H0Z';

export const MARK_BANDS: { tone: MarkTone; d: string }[] = [
  {
    tone: 'sky',
    d: 'M0 0H104V54C99 56 93 57.5 86 57.5C62 57 50 41 30 40C22 39.5 12 41 0 49Z',
  },
  {
    tone: 'dune',
    d: 'M0 54C12 46 22 44.5 30 45C50 46 62 60 83 61C66 63 50 64 40 68C24 74 10 80 0 87Z',
  },
  {
    tone: 'deep',
    d: 'M0 94C14 80 30 72 45 69C60 66 86 68 104 57.5V100H0Z',
  },
];

export const MARK_DISCS: {
  tone: MarkTone;
  cx: number;
  cy: number;
  r: number;
  ring?: number;
}[] = [
  { tone: 'sun', cx: 55.5, cy: 24.5, r: 15.2 },
  { tone: 'moon', cx: 82.5, cy: 38.5, r: 9.4, ring: 1.3 },
];
