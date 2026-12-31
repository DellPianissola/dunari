import { act, fireEvent, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { MOTION } from '../../../brand/theme';
import { inScreen, renderScreen } from '../../testing/render';
import { depositView, objectiveView, spaceValue } from '../../testing/space';
import { DepositSheet } from './DepositSheet';
import { LEAVING_ROW_ID } from './Flow';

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
      '150,00',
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

  it('fades the deposit that was removed', async () => {
    const reduceMotion = jest.mocked(AccessibilityInfo.isReduceMotionEnabled);
    reduceMotion.mockResolvedValue(false);
    jest.useFakeTimers();
    const { onClose } = await open({ deposits: [depositView()] });
    await act(() => jest.advanceTimersByTimeAsync(MOTION.duration.slow * 2));
    await fireEvent(screen.getByText('Novembro 2026 · R$ 2.500,00'), 'layout', {
      nativeEvent: { layout: { y: 0, height: 40 } },
    });
    jest.mocked(useSpace).mockReturnValue(spaceValue({ deposits: [] }));
    await screen.rerender(
      inScreen(
        <DepositSheet
          visible
          objective={objectiveView()}
          month="2026-12"
          onClose={onClose}
        />,
      ),
    );
    expect(
      screen.getAllByTestId(LEAVING_ROW_ID, { includeHiddenElements: true }),
    ).not.toHaveLength(0);
    reduceMotion.mockResolvedValue(true);
    jest.useRealTimers();
  });
});
