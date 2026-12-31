import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toggleHiddenValues } from '@dunari/core/sync/hiddenValues';
import { restoreMotion, stubMotion } from '../../testing/motion';
import { MOTION } from '../theme';
import { Cents } from './Cents';

const FRAME = 16;
const pass = (ms: number) => vi.advanceTimersByTime(ms);
const cents = (text: string | null) =>
  Number((text ?? '').replace(/[^\d-]/g, ''));

describe('Cents', () => {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'],
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    restoreMotion();
  });

  it('counts from zero up to the amount', () => {
    stubMotion();
    const { container } = render(<Cents value={150000} />);

    expect(container).toHaveTextContent('R$ 0,00');
    pass(MOTION.duration.count / 3);
    const partway = cents(container.textContent);
    expect(partway).toBeGreaterThan(0);
    expect(partway).toBeLessThan(150000);
    pass(MOTION.duration.count);
    expect(container).toHaveTextContent('R$ 1.500,00');
  });

  it('counts on from what it shows when the amount changes', () => {
    stubMotion();
    const { container, rerender } = render(<Cents value={150000} />);
    pass(MOTION.duration.count + FRAME * 2);

    rerender(<Cents value={20000} />);
    expect(container).toHaveTextContent('R$ 1.500,00');
    pass(MOTION.duration.count / 3);
    const partway = cents(container.textContent);
    expect(partway).toBeLessThan(150000);
    expect(partway).toBeGreaterThan(20000);
    pass(MOTION.duration.count);
    expect(container).toHaveTextContent('R$ 200,00');
  });

  it('turns mid count towards a new amount', () => {
    stubMotion();
    const { container, rerender } = render(<Cents value={150000} />);
    pass(MOTION.duration.count / 3);
    const reached = cents(container.textContent);

    rerender(<Cents value={0} />);
    expect(cents(container.textContent)).toBe(reached);
    pass(MOTION.duration.count + FRAME * 2);
    expect(container).toHaveTextContent('R$ 0,00');
  });

  it('lands on the amount when the tab goes to the background', () => {
    stubMotion();
    const { container } = render(<Cents value={150000} />);
    pass(MOTION.duration.count / 3);

    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(container).toHaveTextContent('R$ 1.500,00');
    vi.restoreAllMocks();
  });

  it('does not count in a tab nobody is looking at', () => {
    stubMotion();
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    const { container } = render(<Cents value={150000} />);

    expect(container).toHaveTextContent('R$ 1.500,00');
    vi.restoreAllMocks();
  });

  it('writes the amount at once for who asked for less motion', () => {
    stubMotion(false);
    const { container, rerender } = render(<Cents value={150000} />);
    expect(container).toHaveTextContent('R$ 1.500,00');

    rerender(<Cents value={-20000} />);
    expect(container).toHaveTextContent('-R$ 200,00');
  });

  it('hides the amount, even mid count, and shows it again', () => {
    stubMotion();
    const { container } = render(<Cents value={150000} />);
    pass(MOTION.duration.count / 3);

    act(toggleHiddenValues);
    expect(container).toHaveTextContent('R$ ••••');
    pass(MOTION.duration.count);
    expect(container).toHaveTextContent('R$ ••••');

    act(toggleHiddenValues);
    pass(MOTION.duration.count);
    expect(container).toHaveTextContent('R$ 1.500,00');
  });
});
