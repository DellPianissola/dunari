import { useState } from 'react';
import { fireEvent, screen } from '@testing-library/react-native';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { renderScreen } from '../../testing/render';
import { choose, field } from '../../testing/select';
import { METHODS, SOLO_SPACE, spaceValue } from '../../testing/space';
import {
  PaymentMethods,
  paymentMethodsBack,
  type PaymentMethodsView,
  paymentMethodsTitle,
} from './PaymentMethodsPanel';
import { Sheet } from './Sheet';

jest.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: jest.fn(),
}));

const [card, , check] = METHODS;

function Panel() {
  const [view, setView] = useState<PaymentMethodsView>('list');
  const back = paymentMethodsBack(view);
  return (
    <Sheet
      visible
      title={paymentMethodsTitle(view)}
      onBack={back ? () => setView(back) : undefined}
      onClose={jest.fn()}
    >
      <PaymentMethods view={view} onView={setView} />
    </Sheet>
  );
}

const button = (name: string) => screen.getByRole('button', { name });

const open = async (patch: Parameters<typeof spaceValue>[0] = {}) => {
  const space = spaceValue({ paymentMethods: METHODS, ...patch });
  jest.mocked(useSpace).mockReturnValue(space);
  await renderScreen(<Panel />);
  return space;
};

beforeEach(() => jest.clearAllMocks());

describe('PaymentMethods', () => {
  it('lists the active ones with whose they are and when they close, the archived apart', async () => {
    await open();

    expect(screen.getByText('Contas e cartões')).toBeOnTheScreen();
    expect(button('Nubank')).toBeOnTheScreen();
    expect(screen.getByText('Bia · Fecha dia 20')).toBeOnTheScreen();
    expect(button('Pix')).toBeOnTheScreen();
    expect(screen.getByText('Arquivadas')).toBeOnTheScreen();
    expect(button('Reativar: Cheque')).toBeEnabled();
  });

  it('names what is missing and creates one, with an owner and a closing day', async () => {
    const space = await open();
    await fireEvent.press(button('Adicionar'));

    expect(screen.getByText('Nova conta ou cartão')).toBeOnTheScreen();
    expect(button('Informe o nome')).toBeDisabled();

    await fireEvent.changeText(screen.getByLabelText('Nome'), 'pix ');
    expect(button('Já existe uma com esse nome')).toBeDisabled();

    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Inter');
    await choose('De quem', 'Bia');
    expect(field('Dia de fechamento')).toHaveAccessibleName(
      'Dia de fechamento: Sem fechamento',
    );
    await choose('Dia de fechamento', '8');
    await fireEvent.press(button('Salvar'));

    expect(space.savePaymentMethod).toHaveBeenCalledWith(null, {
      name: 'Inter',
      color: 'copper',
      ownerId: 'bia',
      closingDay: 8,
      archived: false,
    });
    expect(button('Adicionar')).toBeOnTheScreen();
  });

  it('does not ask whose it is of someone alone in the space', async () => {
    await open({ space: SOLO_SPACE });
    await fireEvent.press(button('Pix'));

    expect(screen.getByText('Editar conta ou cartão')).toBeOnTheScreen();
    expect(screen.queryByRole('combobox', { name: /^De quem/ })).toBeNull();
  });

  it('archives only after a second tap, and brings one back', async () => {
    const space = await open();
    await fireEvent.press(button('Nubank'));
    await fireEvent.press(button('Arquivar'));
    expect(space.savePaymentMethod).not.toHaveBeenCalled();

    await fireEvent.press(button('Confirmar'));
    expect(space.savePaymentMethod).toHaveBeenCalledWith(
      card,
      expect.objectContaining({ archived: true, closingDay: 20 }),
    );

    await fireEvent.press(button('Reativar: Cheque'));
    expect(space.savePaymentMethod).toHaveBeenLastCalledWith(
      check,
      expect.objectContaining({ name: 'Cheque', archived: false }),
    );
  });
});
