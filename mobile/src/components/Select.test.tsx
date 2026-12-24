import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { renderScreen } from '../../testing/render';
import { field } from '../../testing/select';
import * as viewport from '../viewport';
import { Select } from './Select';
import { Sheet } from './Sheet';

const onClose = jest.fn();
const OPTIONS = [
  { value: 'home', label: 'Moradia' },
  { value: 'market', label: 'Mercado' },
];

function Form() {
  const [value, setValue] = useState<string | null>(null);
  return (
    <Sheet visible title="Gasto" onClose={onClose}>
      <Select
        label="Categoria"
        options={OPTIONS}
        value={value}
        onChange={setValue}
      />
    </Sheet>
  );
}

const option = (name: string) => screen.queryByRole('radio', { name });

beforeEach(async () => {
  onClose.mockClear();
  await renderScreen(<Form />);
});

describe('Select', () => {
  it('shows the options only while open and closes on a choice', async () => {
    expect(field('Categoria')).toHaveAccessibleName('Categoria: Escolher');
    expect(option('Mercado')).toBeNull();

    await fireEvent.press(field('Categoria'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Mercado' }));
    expect(option('Mercado')).toBeNull();
    expect(field('Categoria')).toHaveAccessibleName('Categoria: Mercado');

    await fireEvent.press(field('Categoria'));
    expect(option('Mercado')).toBeChecked();
  });

  it('hides the form from the screen reader and lands on the chosen option', async () => {
    const land = jest.mocked(AccessibilityInfo.sendAccessibilityEvent);
    const measure = jest
      .spyOn(viewport, 'frameOf')
      .mockResolvedValue({ x: 0, y: 100, width: 300, height: 600 });
    await fireEvent.press(field('Categoria'));
    expect(screen.queryByRole('combobox')).toBeNull();
    await waitFor(() =>
      expect(land).toHaveBeenCalledWith(expect.anything(), 'focus'),
    );

    await fireEvent.press(screen.getByRole('radio', { name: 'Mercado' }));
    expect(field('Categoria')).toBeOnTheScreen();
    measure.mockRestore();
  });

  describe('motion', () => {
    beforeEach(async () => {
      await screen.unmount();
      jest
        .spyOn(viewport, 'frameOf')
        .mockResolvedValue({ x: 0, y: 100, width: 300, height: 600 });
      jest
        .mocked(AccessibilityInfo.isReduceMotionEnabled)
        .mockResolvedValue(false);
      await renderScreen(<Form />);
    });
    afterEach(() => {
      jest.mocked(viewport.frameOf).mockRestore();
      jest
        .mocked(AccessibilityInfo.isReduceMotionEnabled)
        .mockResolvedValue(true);
    });

    it('goes away even when closed before it found its place', async () => {
      jest.mocked(viewport.frameOf).mockReturnValue(new Promise(() => {}));
      await fireEvent.press(field('Categoria'));
      await fireEvent.press(screen.getByRole('radio', { name: 'Mercado' }));
      expect(option('Mercado')).toBeNull();
    });

    const unroll = async (y: number) => {
      jest
        .mocked(viewport.frameOf)
        .mockResolvedValueOnce({ x: 0, y, width: 300, height: 48 });
      await fireEvent.press(field('Categoria'));
      await fireEvent(screen.getByTestId('menu'), 'layout', {
        nativeEvent: { layout: { height: 200 } },
      });
    };
    const startsAt = (translateY: number) =>
      expect(screen.getByTestId('menu')).toHaveStyle({
        transform: [{ translateY }],
      });

    it('rises from the field when there is no room below', async () => {
      await unroll(640);
      startsAt(200);
    });

    it('comes down from the field and goes back up before being taken off', async () => {
      await unroll(120);
      startsAt(-200);

      await fireEvent.press(screen.getByRole('radio', { name: 'Mercado' }));
      expect(option('Mercado')).toBeOnTheScreen();

      await waitFor(() => expect(option('Mercado')).toBeNull());
      expect(field('Categoria')).toHaveAccessibleName('Categoria: Mercado');
    });
  });

  it('closes the menu on the back button before closing the sheet', async () => {
    const back = () =>
      act(async () => {
        screen.container
          .queryAll((node) => 'onRequestClose' in node.props)[0]
          .props.onRequestClose();
      });
    await fireEvent.press(field('Categoria'));
    await back();
    expect(option('Mercado')).toBeNull();
    expect(onClose).not.toHaveBeenCalled();

    await back();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
