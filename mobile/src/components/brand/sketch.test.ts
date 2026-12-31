import {
  GUIDE_TONES,
  type GuidePart,
  paintGuide,
  SCARF_PERIOD_SECONDS,
} from '../../../../brand/traveler';
import { sketchPen } from './sketch';

describe('sketchPen', () => {
  it('places points through translate and scale', () => {
    const pen = sketchPen();
    pen.translate(10, 20);
    pen.scale(2, 3);
    pen.fillStyle = '#112233';
    pen.beginPath();
    pen.lineTo(1, 1);
    pen.lineTo(2, 1);
    pen.quadraticCurveTo(3, 2, 2, 3);
    pen.closePath();
    pen.fill();

    expect(pen.sketch.shapes).toEqual([
      { d: 'M12 23L14 23Q16 26 14 29Z', fill: '#112233', clip: undefined },
    ]);
  });

  it('brings back the state that was saved', () => {
    const pen = sketchPen();
    pen.fillStyle = '#111111';
    pen.save();
    pen.translate(5, 5);
    pen.fillStyle = '#222222';
    pen.restore();
    pen.fillRect(0, 0, 2, 1);

    expect(pen.sketch.shapes).toEqual([
      { d: 'M0 0L2 0 2 1 0 1Z', fill: '#111111', clip: undefined },
    ]);
  });

  it('clips what is drawn until the state is restored', () => {
    const pen = sketchPen();
    pen.save();
    pen.beginPath();
    pen.moveTo(0, 0);
    pen.lineTo(4, 0);
    pen.lineTo(4, 4);
    pen.clip();
    pen.fillRect(0, 0, 1, 1);
    pen.restore();
    pen.fillRect(0, 0, 1, 1);

    expect(pen.sketch.clips).toEqual(['M0 0L4 0L4 4']);
    expect(pen.sketch.shapes.map((shape) => shape.clip)).toEqual([
      0,
      undefined,
    ]);
  });

  it('scales the stroke with the drawing', () => {
    const pen = sketchPen();
    pen.scale(2, 2);
    pen.lineWidth = 1.5;
    pen.strokeStyle = '#333333';
    pen.beginPath();
    pen.moveTo(0, 0);
    pen.lineTo(1, 0);
    pen.stroke();

    expect(pen.sketch.shapes[0]).toMatchObject({
      stroke: '#333333',
      strokeWidth: 3,
    });
  });

  it('closes an ellipse as four curves', () => {
    const pen = sketchPen();
    pen.beginPath();
    pen.ellipse(0, 0, 2, 1, 0, 0, Math.PI * 2);
    pen.fill();

    const { d } = pen.sketch.shapes[0];
    expect(d.startsWith('M2 0C2 0.55')).toBe(true);
    expect(d.match(/C/g)).toHaveLength(4);
    expect(d.endsWith('2 0Z')).toBe(true);
  });

  it('draws the guide in the tones of the theme', () => {
    const pen = sketchPen();
    paintGuide(pen, 120, GUIDE_TONES.light, 0);

    const fills = pen.sketch.shapes.map((shape) => shape.fill);
    expect(fills).toContain(GUIDE_TONES.light.robe);
    expect(fills).toContain(GUIDE_TONES.light.eyes);
    expect(pen.sketch.shapes.every((shape) => !shape.d.includes('NaN'))).toBe(
      true,
    );
  });

  it('draws the scarf apart from the body, and brings it back to where it began', () => {
    const paths = (time: number, part: GuidePart) => {
      const pen = sketchPen();
      paintGuide(pen, 120, GUIDE_TONES.dark, time, part);
      return pen.sketch.shapes.map((shape) => shape.d);
    };
    const scarf = paths(0, 'scarf');

    expect(scarf).toHaveLength(3);
    expect([...paths(0, 'all')].sort()).toEqual(
      [...paths(0, 'body'), ...scarf].sort(),
    );
    expect(paths(SCARF_PERIOD_SECONDS / 2, 'scarf')).not.toEqual(scarf);
    expect(paths(SCARF_PERIOD_SECONDS, 'scarf')).toEqual(scarf);
  });
});
