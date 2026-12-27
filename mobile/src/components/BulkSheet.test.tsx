import { fireEvent, screen } from '@testing-library/react-native';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { renderScreen } from '../../testing/render';
import { choose, field } from '../../testing/select';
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
    await choose('Categoria', 'Moradia');
    await choose('Quem gastou', 'Ana');
    await fireEvent.press(button('Adicionar gasto'));
    expect(button('Feira, R$ 120,50')).toBeOnTheScreen();
    expect(field('Categoria')).toHaveAccessibleName('Categoria: Moradia');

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

  it('creates a category from a line and keeps every line typed', async () => {
    jest.mocked(space.saveCategory).mockReturnValue('pet');
    await fill('120,50', 'Feira');
    await choose('Categoria', 'Moradia');
    await fireEvent.press(button('Adicionar gasto'));
    await fill('30', 'Ração');
    await choose('Categoria', 'Adicionar categoria');
    expect(screen.getByText('Nova categoria')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Pet');
    await fireEvent.press(button('Salvar categoria'));
    expect(button('Feira, R$ 120,50')).toBeOnTheScreen();
    await fireEvent.press(button('Lançar 2 gastos'));

    expect(space.addExpenses).toHaveBeenCalledWith([
      expect.objectContaining({ name: 'Feira', categoryId: 'home' }),
      expect.objectContaining({ name: 'Ração', categoryId: 'pet' }),
    ]);
  });

  it('opens the line that is wrong instead of launching', async () => {
    await fill('50', 'Sem categoria');
    await fireEvent.press(button('Adicionar gasto'));
    await fill('10', 'Outro');
    await choose('Categoria', 'Moradia');
    await fireEvent.press(button('Lançar 2 gastos'));

    expect(space.addExpenses).not.toHaveBeenCalled();
    expect(button('Corrija as linhas marcadas')).toBeOnTheScreen();
    expect(screen.getByLabelText('Nome').props.value).toBe('Sem categoria');
    expect(screen.getByText('Escolha a categoria')).toBeOnTheScreen();
  });

  it('saves nothing without a category, and limits the name to what the API accepts', async () => {
    expect(screen.getByLabelText('Nome').props.maxLength).toBe(80);
    await fill('1.200,50', 'Móveis');
    await fireEvent.press(button('Lançar 1 gasto'));
    expect(space.addExpenses).not.toHaveBeenCalled();
    expect(screen.getByText('Escolha a categoria')).toBeOnTheScreen();
  });

  it('asks for the installments only when paid in installments', async () => {
    expect(screen.queryByLabelText('Parcelas')).toBeNull();

    await choose('Pagamento', 'Parcelado');
    expect(screen.getByLabelText('Parcelas')).toBeOnTheScreen();
    expect(screen.getByLabelText('Parcela deste mês')).toBeOnTheScreen();
    expect(screen.getByLabelText('Valor total')).toBeOnTheScreen();
  });

  it('closes at once while nothing was typed', async () => {
    await fireEvent.press(button('Fechar'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('asks before throwing away what was typed', async () => {
    await fill('50', 'Feira');
    await fireEvent.press(button('Fechar'));
    expect(onClose).not.toHaveBeenCalled();
    expect(
      screen.getByText('Fechar agora perde o que foi digitado.'),
    ).toBeOnTheScreen();

    await fireEvent.press(button('Continuar'));
    expect(screen.getByLabelText('Nome').props.value).toBe('Feira');

    await fireEvent.press(button('Fechar'));
    await fireEvent.press(button('Descartar'));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(space.addExpenses).not.toHaveBeenCalled();
  });

  it('raises the keyboard for a new line, not when going back to one', async () => {
    const focuses = () => screen.getByLabelText('Nome').props.autoFocus;
    await fill('50', 'Feira');
    await fireEvent.press(button('Adicionar gasto'));
    expect(focuses()).toBe(true);

    await fill('10', 'Pão');
    await fireEvent.press(button('Feira, R$ 50,00'));
    await fireEvent.press(button('Pão, R$ 10,00'));
    expect(focuses()).toBe(false);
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
