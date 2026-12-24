import { fireEvent, screen } from '@testing-library/react-native';
import { AccessibilityInfo, LayoutAnimation } from 'react-native';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { renderScreen } from '../../testing/render';
import { depositView, objectiveView, spaceValue } from '../../testing/space';
import { DepositSheet } from './DepositSheet';

jest.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: jest.fn(),
}));

const button = (name: string) => screen.getByRole('button', { name });

const open = async (patch: Parameters<typeof spaceValue>[0] = {}) => {
  const space = spaceValue(patch);
  const onClose = jest.fn();
  jest.mocked(useSpace).mockReturnValue(space);
  await renderScreen(
    <DepositSheet
      visible
      objective={objectiveView()}
      month="2026-12"
      onClose={onClose}
    />,
  );
  return { ...space, onClose };
};

beforeEach(() => jest.clearAllMocks());

describe('DepositSheet', () => {
  it('adds a deposit to the objective in the month on screen', async () => {
    const { addDeposit, onClose } = await open();
    expect(screen.getByText('Aportes · Viagem')).toBeOnTheScreen();
    expect(screen.getByText('Aporte de Dezembro 2026')).toBeOnTheScreen();
    expect(screen.queryByText('Aportes')).toBeNull();
    expect(button('Informe o valor')).toBeDisabled();

    await fireEvent.changeText(
      screen.getByLabelText('Aporte de Dezembro 2026'),
      '150',
    );
    await fireEvent.press(button('Registrar aporte'));

    expect(addDeposit).toHaveBeenCalledWith({
      objectiveId: 'trip',
      month: '2026-12',
      amountCents: 15000,
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('lists only the deposits of this objective and removes one', async () => {
    const { removeDeposit } = await open({
      deposits: [
        depositView(),
        depositView({ id: 'other', objectiveId: 'car', amountCents: 99900 }),
      ],
    });

    expect(screen.queryByText(/R\$ 999,00/)).toBeNull();
    await fireEvent.press(
      button('Excluir aporte: Novembro 2026 · R$ 2.500,00'),
    );
    expect(removeDeposit).not.toHaveBeenCalled();
    await fireEvent.press(button('Excluir: Novembro 2026 · R$ 2.500,00'));
    expect(removeDeposit).toHaveBeenCalledWith('deposit-1');
  });

  it('settles the list when a deposit is confirmed and removed', async () => {
    const animate = jest
      .spyOn(LayoutAnimation, 'configureNext')
      .mockImplementation(() => undefined);
    jest
      .mocked(AccessibilityInfo.isReduceMotionEnabled)
      .mockResolvedValue(false);
    await open({ deposits: [depositView()] });
    await fireEvent.press(
      button('Excluir aporte: Novembro 2026 · R$ 2.500,00'),
    );
    await fireEvent.press(button('Excluir: Novembro 2026 · R$ 2.500,00'));
    expect(animate).toHaveBeenCalledTimes(2);
    animate.mockRestore();
    jest
      .mocked(AccessibilityInfo.isReduceMotionEnabled)
      .mockResolvedValue(true);
  });
});
