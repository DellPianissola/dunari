import { paintCamp, paintWalker } from './figures';
import { between } from './math';
import type { View } from './route';
import { paintBurrow, paintLeap } from './sandworm';
import {
  FLOODED,
  type Frame,
  paintBackDunes,
  paintDawn,
  paintNearDune,
  paintSky,
  paintWalkDune,
  paintWind,
} from './scenery';

const MAX_DENSITY = 2;

export function paintScene(scene: Frame): void {
  const { from, to } = scene.route.dawn;
  if (between(scene.scroll, from, to) < FLOODED) {
    paintSky(scene);
    paintBackDunes(scene);
    paintLeap(scene);
    paintWalkDune(scene);
    paintBurrow(scene);
    paintCamp(scene);
    paintWalker(scene);
    paintWind(scene);
    paintNearDune(scene);
  }
  paintDawn(scene);
}

export function sizeCanvas(
  canvas: HTMLCanvasElement,
  pen: CanvasRenderingContext2D,
  { width, height }: View,
): void {
  const density = Math.min(window.devicePixelRatio || 1, MAX_DENSITY);
  canvas.width = width * density;
  canvas.height = height * density;
  pen.setTransform(density, 0, 0, density, 0, 0);
}
