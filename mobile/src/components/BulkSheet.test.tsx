import { fireEvent, screen } from '@testing-library/react-native';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { renderScreen } from '../../testing/render';
import { spaceValue } from '../../testing/space';
import { BulkSheet } from './BulkSheet';

jest.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: jest.fn(),
}));

const space = spaceValue();
const button = (name: string) => screen.getByRole('button', { name });
const onClose = jest.fn();

const fill = async (amount: string, name: string) => {
  await fireEvent.changeText(screen.getByLabelText('Valor'), amount);
  await fireEvent.changeText(screen.getByLabelText('Nome'), name);
};

beforeEach(async () => {
  jest.clearAllMocks();
  jest.mocked(useSpace).mockReturnValue(space);
  await renderScreen(<BulkSheet visible month="2026-12" onClose={onClose} />);
});

describe('BulkSheet', () => {
  it('launches every filled expense at once, the new one inheriting category and spender', async () => {
    expect(screen.getByText('Novos gastos · Dezembro 2026')).toBeOnTheScreen();
    expect(button('Lançar 0 gastos')).toBeDisabled();

    await fill('120,50', 'Feira');
    await fireEvent.press(screen.getByRole('radio', { name: 'Moradia' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Ana' }));
    await fireEvent.press(button('Adicionar gasto'));
    expect(button('Feira, R$ 120,50')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Moradia' })).toBeChecked();

    await fill('30', 'Pão');
    expect(screen.getByText('2 gastos · R$ 150,50')).toBeOnTheScreen();
    await fireEvent.press(button('Lançar 2 gastos'));

    expect(space.addExpenses).toHaveBeenCalledWith([
      expect.objectContaining({
        name: 'Feira',
        totalCents: 12050,
        categoryId: 'home',
        spentById: 'ana',
        startMonth: '2026-12',
      }),
      expect.objectContaining({
        name: 'Pão',
        totalCents: 3000,
        categoryId: 'home',
        spentById: 'ana',
      }),
    ]);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('opens the line that is wrong instead of launching', async () => {
    await fill('50', 'Sem categoria');
    await fireEvent.press(button('Adicionar gasto'));
    await fill('10', 'Outro');
    await fireEvent.press(screen.getByRole('radio', { name: 'Moradia' }));
    await fireEvent.press(button('Lançar 2 gastos'));

    expect(space.addExpenses).not.toHaveBeenCalled();
    expect(button('Corrija as linhas marcadas')).toBeOnTheScreen();
    expect(screen.getByLabelText('Nome').props.value).toBe('Sem categoria');
    expect(screen.getByText('Escolha a categoria')).toBeOnTheScreen();
  });

  it('removes a line and keeps the others', async () => {
    await fill('50', 'Feira');
    await fireEvent.press(button('Adicionar gasto'));
    await fill('10', 'Engano');
    await fireEvent.press(button('Remover linha, linha 2'));

    expect(screen.queryByDisplayValue('Engano')).toBeNull();
    expect(screen.getByLabelText('Nome').props.value).toBe('Feira');
    expect(button('Lançar 1 gasto')).toBeEnabled();
  });
});
