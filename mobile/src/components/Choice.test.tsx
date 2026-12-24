import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { inScreen } from '../../testing/render';
import { BORDER_WIDTH } from '../theme/theme';
import { Choice, THUMB_ID } from './Choice';

const SEGMENT = 100;
const OPTIONS = [
  { value: 'fixed', label: 'Fixo' },
  { value: 'single', label: 'Avulso' },
];

const choice = (value: string) =>
  inScreen(
    <Choice
      label="Tipo"
      options={OPTIONS}
      value={value}
      onChange={jest.fn()}
    />,
  );

describe('Choice', () => {
  it('moves the mark to the option that was picked', async () => {
    await render(choice('fixed'));
    await act(async () => {});
    await fireEvent(screen.getByLabelText('Tipo'), 'layout', {
      nativeEvent: {
        layout: { width: OPTIONS.length * SEGMENT + 2 * BORDER_WIDTH },
      },
    });
    const at = (translateX: number) =>
      expect(screen.getByTestId(THUMB_ID)).toHaveStyle({
        width: SEGMENT,
        transform: [{ translateX }],
      });
    at(0);
    await screen.rerender(choice('single'));
    at(SEGMENT);
  });
});
