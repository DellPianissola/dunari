import { act, screen } from '@testing-library/react-native';
import { formatCents, HIDDEN_CENTS } from '@dunari/core/lib/money';
import { toggleHiddenValues } from '@dunari/core/sync/hiddenValues';
import { MOTION } from '../../../brand/theme';
import { Offstage } from '../motion';
import { settle, unsettled } from '../../testing/motion';
import { inScreen, renderScreen } from '../../testing/render';
import { Cents } from './Cents';

afterEach(settle);

const shownAs = () => String(screen.getByTestId('cents').props.children);

describe('Cents', () => {
  it('jumps to the amount when the system asks for less motion', async () => {
    const view = await renderScreen(<Cents value={10000} />);
    await view.rerender(inScreen(<Cents value={20000} />));
    expect(screen.getByText('R$ 200,00')).toBeOnTheScreen();
  });

  it('opens on the amount and counts only when it changes', async () => {
    const { pass } = unsettled();
    const view = await renderScreen(<Cents value={10000} testID="cents" />);
    await pass(1);
    expect(shownAs()).toBe(formatCents(10000));

    await view.rerender(inScreen(<Cents value={20000} testID="cents" />));
    await pass(MOTION.duration.fast);
    expect(shownAs()).not.toBe(formatCents(10000));
    expect(shownAs()).not.toBe(formatCents(20000));
    await pass(MOTION.duration.slow);
    expect(shownAs()).toBe(formatCents(20000));
  });

  it('still counts after the app choked right when the amount changed', async () => {
    const { pass } = unsettled();
    const frames: FrameRequestCallback[] = [];
    const view = await renderScreen(<Cents value={10000} testID="cents" />);
    await pass(1);
    jest
      .spyOn(globalThis, 'requestAnimationFrame')
      .mockImplementation((frame) => frames.push(frame));
    const frame = (now: number) => act(async () => frames.shift()?.(now));

    await view.rerender(inScreen(<Cents value={20000} testID="cents" />));
    await frame(1000);
    await frame(1000 + MOTION.duration.slow * 3);
    expect(shownAs()).not.toBe(formatCents(10000));
    expect(shownAs()).not.toBe(formatCents(20000));

    for (let now = 2000; frames.length > 0 && now < 4000; now += 16) {
      await frame(now);
    }
    expect(shownAs()).toBe(formatCents(20000));
  });

  it('does not count on a page that is not in front', async () => {
    const { pass } = unsettled();
    const page = (value: number) => (
      <Offstage value>
        <Cents value={value} testID="cents" />
      </Offstage>
    );
    const view = await renderScreen(page(10000));
    await pass(1);
    await view.rerender(inScreen(page(20000)));
    expect(shownAs()).toBe(formatCents(20000));
  });

  it('hides the amount in front and on a page that is not', async () => {
    await renderScreen(
      <>
        <Cents value={10000} testID="cents" />
        <Offstage value>
          <Cents value={20000} testID="behind" />
        </Offstage>
      </>,
    );

    await act(async () => toggleHiddenValues());
    expect(shownAs()).toBe(HIDDEN_CENTS);
    expect(String(screen.getByTestId('behind').props.children)).toBe(
      HIDDEN_CENTS,
    );

    await act(async () => toggleHiddenValues());
    expect(shownAs()).toBe(formatCents(10000));
  });
});
