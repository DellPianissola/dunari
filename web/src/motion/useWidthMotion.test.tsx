import { render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { restoreMotion, stubMotion } from '../../testing/motion';
import { useWidthMotion } from './useWidthMotion';

function Host({ label, width }: { label: string; width: number }) {
  const host = useWidthMotion<HTMLButtonElement>(label);
  return (
    <button ref={host} data-width={width}>
      <span>{label}</span>
    </button>
  );
}

const scaleOf = (frame: Keyframe) =>
  Number(String(frame.transform).slice('scaleX('.length, -1));

describe('useWidthMotion', () => {
  afterEach(restoreMotion);

  it('scales from the width it had and keeps the label at its size', () => {
    const played = stubMotion();
    const { rerender } = render(<Host label="Salvar" width={70} />);
    rerender(<Host label="Salvar" width={70} />);
    expect(played).toHaveLength(0);

    rerender(<Host label="Informe o limite" width={140} />);
    const [button, label] = played;
    expect(button.element.tagName).toBe('BUTTON');
    expect(scaleOf(button.frames[0])).toBe(0.5);
    expect(scaleOf(button.frames.at(-1)!)).toBe(1);
    expect(label.element.tagName).toBe('SPAN');
    expect(scaleOf(label.frames[0])).toBe(2);
    expect(played.flatMap(({ frames }) => frames.flatMap(Object.keys))).toEqual(
      expect.not.arrayContaining(['width']),
    );
  });

  it('stays still when the width is the same or motion is reduced', () => {
    const played = stubMotion(false);
    const { rerender } = render(<Host label="Salvar" width={80} />);
    rerender(<Host label="Informe" width={140} />);
    restoreMotion();

    const allowed = stubMotion();
    rerender(<Host label="Escolha" width={140} />);
    expect([...played, ...allowed]).toHaveLength(0);
  });
});
