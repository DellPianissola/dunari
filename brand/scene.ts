import tokens from './tokens.json';
import type { ThemeName } from './theme';

export type SceneColors = typeof tokens.scene.light;
export type SceneTone = keyof SceneColors;

export const SCENES: Record<ThemeName, SceneColors> = tokens.scene;

export const SCENE_VIEWBOX = { width: 1440, height: 900 };

export const SCENE_DISCS: {
  tone: SceneTone;
  cx: number;
  cy: number;
  r: number;
}[] = [
  { tone: 'sun', cx: 1150, cy: 520, r: 124 },
  { tone: 'moon', cx: 1332, cy: 448, r: 34 },
];

// Far to near: a later layer covers the ones before it.
export const SCENE_DUNES: { tone: SceneTone; d: string }[][] = [
  [
    {
      tone: 'duneFar',
      d: 'M0 640C180 580 360 570 540 620C720 670 860 590 1060 550C1220 520 1340 570 1440 600V900H0Z',
    },
  ],
  [
    {
      tone: 'duneMid',
      d: 'M0 720C200 640 420 630 620 690C800 740 980 720 1160 650C1280 605 1380 620 1440 640V900H0Z',
    },
  ],
  [
    {
      tone: 'duneLit',
      d: 'M0 770C160 760 330 690 520 670C700 652 820 740 1010 770C1180 795 1330 740 1440 710V900H0Z',
    },
    {
      tone: 'duneShade',
      d: 'M520 670C700 652 820 740 1010 770C1180 795 1330 740 1440 710V900H760C740 810 650 720 520 670Z',
    },
  ],
  [
    {
      tone: 'duneNear',
      d: 'M0 872C300 866 560 852 800 816C1000 786 1220 780 1440 806V900H0Z',
    },
    {
      tone: 'duneNearShade',
      d: 'M800 816C1000 786 1220 780 1440 806V900H1010C960 866 890 836 800 816Z',
    },
  ],
];
