import { act, fireEvent, screen } from '@testing-library/react-native';
import { renderScreen } from '../../testing/render';
import { InfoButton } from './InfoButton';

const TEXT = 'Quanto você quer gastar por mês.';
const button = (name: string) => screen.getByRole('button', { name });
const open = async () => {
  await renderScreen(<InfoButton about="Metas" text={TEXT} />);
  await fireEvent.press(button('Informação: Metas'));
};

describe('InfoButton', () => {
  it('explains in a sheet only when asked, and closes it', async () => {
    await renderScreen(<InfoButton about="Metas" text={TEXT} />);
    expect(screen.queryByText(TEXT)).toBeNull();

    await fireEvent.press(button('Informação: Metas'));
    expect(screen.getByRole('header', { name: 'Metas' })).toBeOnTheScreen();
    expect(screen.getByText(TEXT)).toBeOnTheScreen();

    await fireEvent.press(button('Fechar'));
    expect(screen.queryByText(TEXT)).toBeNull();
  });

  it('closes on the back button', async () => {
    await open();
    await act(async () => {
      screen.container
        .queryAll((node) => 'onRequestClose' in node.props)[0]
        .props.onRequestClose();
    });
    expect(screen.queryByText(TEXT)).toBeNull();
  });
});
