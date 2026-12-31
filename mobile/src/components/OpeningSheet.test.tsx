import { fireEvent, screen } from '@testing-library/react-native';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { renderScreen } from '../../testing/render';
import { spaceValue } from '../../testing/space';
import { OpeningSheet } from './OpeningSheet';

jest.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: jest.fn(),
}));

const SAVED = {
  id: 'o1',
  month: '2026-06',
  amountCents: -150000,
  deleted: false,
};
const button = (name: string) => screen.getByRole('button', { name });

const open = async (patch: Parameters<typeof spaceValue>[0] = {}) => {
  const space = spaceValue(patch);
  jest.mocked(useSpace).mockReturnValue(space);
  await renderScreen(
    <OpeningSheet visible month="2026-12" onClose={jest.fn()} />,
  );
  return space;
};

beforeEach(() => jest.clearAllMocks());

describe('OpeningSheet', () => {
  it('sets the opening balance in the month on screen, debt included', async () => {
    const { saveOpening } = await open();
    expect(
      screen.getByText('Vale a partir de Dezembro 2026'),
    ).toBeOnTheScreen();
    expect(button('Informe o saldo')).toBeDisabled();
    expect(
      screen.queryByRole('button', { name: 'Remover saldo inicial' }),
    ).toBeNull();

    await fireEvent.changeText(
      screen.getByLabelText('Quanto havia'),
      '-1.200,00',
    );
    await fireEvent.press(button('Salvar saldo inicial'));

    expect(saveOpening).toHaveBeenCalledWith({
      month: '2026-12',
      amountCents: -120000,
    });
  });

  it('keeps the month of the one already saved and removes it on a second tap', async () => {
    const { saveOpening, removeOpening } = await open({
      openingBalances: [SAVED],
    });
    expect(screen.getByLabelText('Quanto havia').props.value).toBe('-1.500,00');
    expect(screen.getByText('Vale a partir de Junho 2026')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Quanto havia'), '300,00');
    await fireEvent.press(button('Salvar saldo inicial'));
    expect(saveOpening).toHaveBeenCalledWith({
      month: '2026-06',
      amountCents: 30000,
    });

    await fireEvent.press(button('Remover saldo inicial'));
    expect(removeOpening).not.toHaveBeenCalled();
    await fireEvent.press(button('Remover'));
    expect(removeOpening).toHaveBeenCalledTimes(1);
  });
});
