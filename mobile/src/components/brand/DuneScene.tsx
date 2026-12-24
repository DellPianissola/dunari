import { StyleSheet, type ViewStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import {
  SCENES,
  SCENE_DISCS,
  SCENE_DUNES,
  SCENE_VIEWBOX,
} from '../../../../brand/scene';
import type { ThemeName } from '../../../../brand/theme';

interface Props {
  theme: ThemeName;
  style?: ViewStyle;
}

export function DuneScene({ theme, style }: Props) {
  const colors = SCENES[theme];

  return (
    <Svg
      style={[styles.scene, style]}
      viewBox={`0 0 ${SCENE_VIEWBOX.width} ${SCENE_VIEWBOX.height}`}
      preserveAspectRatio="xMaxYMax slice"
    >
      {SCENE_DISCS.map((disc) => (
        <Circle
          key={disc.tone}
          cx={disc.cx}
          cy={disc.cy}
          r={disc.r}
          fill={colors[disc.tone]}
        />
      ))}
      {SCENE_DUNES.flat().map((face) => (
        <Path key={face.tone} d={face.d} fill={colors[face.tone]} />
      ))}
    </Svg>
  );
}

const styles = StyleSheet.create({
  scene: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '58%',
  },
});
