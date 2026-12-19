import {
  SCENE_DISCS,
  SCENE_DUNES,
  SCENE_VIEWBOX,
} from '../../../../brand/scene';
import { sceneColor } from '../../theme';

export function DuneScene() {
  return (
    <svg
      aria-hidden
      className="dunari-scene"
      viewBox={`0 0 ${SCENE_VIEWBOX.width} ${SCENE_VIEWBOX.height}`}
      preserveAspectRatio="xMaxYMax slice"
    >
      <g className="dunari-scene-sky">
        {SCENE_DISCS.map((disc) => (
          <circle
            key={disc.tone}
            cx={disc.cx}
            cy={disc.cy}
            r={disc.r}
            fill={sceneColor(disc.tone)}
          />
        ))}
      </g>
      {SCENE_DUNES.map((faces, depth) => (
        <g
          key={faces[0].tone}
          className="dunari-scene-dune"
          style={{ animationDelay: `${depth * 90}ms` }}
        >
          {faces.map((face) => (
            <path key={face.tone} d={face.d} fill={sceneColor(face.tone)} />
          ))}
        </g>
      ))}
    </svg>
  );
}
