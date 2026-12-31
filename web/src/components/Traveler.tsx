import { type CSSProperties, useEffect, useRef } from 'react';
import { useComputedColorScheme } from '@mantine/core';
import {
  GUIDE_TONES,
  guideFrame,
  MILLISECONDS,
  paintGuide,
} from '../../../brand/traveler';

const FRAME_MS = MILLISECONDS / 30;

export function Traveler({ size, still }: { size: number; still?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const dark = useComputedColorScheme('dark') === 'dark';
  const { width, height } = guideFrame(size);

  useEffect(() => {
    const pen = canvas.current?.getContext('2d');
    if (!pen) return;
    const ratio = window.devicePixelRatio || 1;
    const tones = GUIDE_TONES[dark ? 'dark' : 'light'];
    const paint = (time: number) => {
      pen.setTransform(ratio, 0, 0, ratio, 0, 0);
      pen.clearRect(0, 0, width, height);
      paintGuide(pen, size, tones, time);
    };
    paint(0);
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still || calm) return;
    let painted = 0;
    let frame = requestAnimationFrame(function tick(now) {
      if (now - painted >= FRAME_MS) {
        painted = now;
        paint(now / MILLISECONDS);
      }
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [dark, height, size, still, width]);

  return (
    <canvas
      ref={canvas}
      aria-hidden
      className="dunari-traveler"
      width={width * (window.devicePixelRatio || 1)}
      height={height * (window.devicePixelRatio || 1)}
      style={
        {
          '--traveler-width': `${width}px`,
          '--traveler-height': `${height}px`,
        } as CSSProperties
      }
    />
  );
}
