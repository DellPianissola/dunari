import { useId } from 'react';
import {
  MARK_BANDS,
  MARK_DISCS,
  MARK_OUTLINE,
  MARK_VIEWBOX,
  markFills,
} from '../../../../brand/mark';
import { sceneColor } from '../../theme';
import './brand.css';

const TONE_FILL = markFills(sceneColor('markDeep'));
const LOCKUP_SIZE = 34;
const WORDMARK_RATIO = 0.62;

export function BrandMark({ size }: { size: number }) {
  const clip = useId();

  return (
    <svg
      aria-hidden
      width={(size * MARK_VIEWBOX.width) / MARK_VIEWBOX.height}
      height={size}
      viewBox={`0 0 ${MARK_VIEWBOX.width} ${MARK_VIEWBOX.height}`}
    >
      <clipPath id={clip}>
        <path d={MARK_OUTLINE} />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        {MARK_BANDS.map((band) => (
          <path key={band.tone} d={band.d} fill={TONE_FILL[band.tone]} />
        ))}
        {MARK_DISCS.map((disc) => (
          <circle
            key={disc.tone}
            cx={disc.cx}
            cy={disc.cy}
            r={disc.r}
            fill={TONE_FILL[disc.tone]}
            stroke={disc.ring ? TONE_FILL.sky : undefined}
            strokeWidth={disc.ring}
          />
        ))}
      </g>
    </svg>
  );
}

export function BrandLockup({ size = LOCKUP_SIZE }: { size?: number }) {
  return (
    <span className="dunari-lockup">
      <BrandMark size={size} />
      <span
        className="dunari-wordmark"
        style={{ fontSize: size * WORDMARK_RATIO }}
      >
        Dunari
      </span>
    </span>
  );
}
