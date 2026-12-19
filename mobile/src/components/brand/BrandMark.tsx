import { useId } from 'react';
import Svg, { Circle, ClipPath, Defs, G, Path } from 'react-native-svg';
import {
  MARK_BANDS,
  MARK_DISCS,
  MARK_OUTLINE,
  MARK_VIEWBOX,
  markFills,
} from '../../../../brand/mark';
import { SCENES } from '../../../../brand/scene';
import type { ThemeName } from '../../../../brand/theme';

export function BrandMark({ size, theme }: { size: number; theme: ThemeName }) {
  const fill = markFills(SCENES[theme].markDeep);
  const clip = `mark${useId().replace(/[^A-Za-z0-9]/g, '')}`;

  return (
    <Svg
      width={(size * MARK_VIEWBOX.width) / MARK_VIEWBOX.height}
      height={size}
      viewBox={`0 0 ${MARK_VIEWBOX.width} ${MARK_VIEWBOX.height}`}
    >
      <Defs>
        <ClipPath id={clip}>
          <Path d={MARK_OUTLINE} />
        </ClipPath>
      </Defs>
      <G clipPath={`url(#${clip})`}>
        {MARK_BANDS.map((band) => (
          <Path key={band.tone} d={band.d} fill={fill[band.tone]} />
        ))}
        {MARK_DISCS.map((disc) => (
          <Circle
            key={disc.tone}
            cx={disc.cx}
            cy={disc.cy}
            r={disc.r}
            fill={fill[disc.tone]}
            stroke={disc.ring ? fill.sky : undefined}
            strokeWidth={disc.ring}
          />
        ))}
      </G>
    </Svg>
  );
}
