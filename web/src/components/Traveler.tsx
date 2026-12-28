import { useEffect, useRef } from 'react';
import { useComputedColorScheme } from '@mantine/core';
import { companionTones, travelerTones } from '../landing/journey/palette';
import { paintTraveler } from '../landing/journey/traveler';

const WIDTH = 0.82;
const HEADROOM = 0.06;
const FEET_AT = 0.72;
const MILLISECONDS = 1000;
const FRAME_MS = MILLISECONDS / 30;

export function Traveler({ size, still }: { size: number; still?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const dark = useComputedColorScheme('dark') === 'dark';
  const width = Math.round(size * WIDTH);
  const height = Math.round(size * (1 + HEADROOM));

  useEffect(() => {
    const pen = canvas.current?.getContext('2d');
    if (!pen) return;
    const ratio = window.devicePixelRatio || 1;
    const tones = dark ? travelerTones({ night: 1, dusk: 0 }) : companionTones;
    const paint = (time: number) => {
      pen.setTransform(ratio, 0, 0, ratio, 0, 0);
      pen.clearRect(0, 0, width, height);
      paintTraveler(pen, { x: width * FEET_AT, y: height }, size, tones, {
        walked: 0,
        pace: 0,
        facing: 1,
        time,
        ground: () => 0,
      });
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
      style={{ width, height }}
    />
  );
}
