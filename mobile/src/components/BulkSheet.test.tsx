import { act, fireEvent, screen } from '@testing-library/react-native';
import { CONFIRM_WINDOW_MS } from '@dunari/core/constants';
import { STATEMENT_TEXTS } from '@dunari/core/lib/statement';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { renderScreen } from '../../testing/render';
import { choose, field } from '../../testing/select';
import { spaceValue } from '../../testing/space';
import { pickStatement } from '../statementFile';
import { BulkSheet } from './BulkSheet';

jest.mock('../statementFile', () => ({ pickStatement: jest.fn() }));

jest.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: jest.fn(),
}));

const space = spaceValue();
const button = (name: string) => screen.getByRole('button', { name });
const onClose = jest.fn();

const transaction = (date: string, amount: string, memo: string) =>
  `<STMTTRN><DTPOSTED>${date}<TRNAMT>${amount}<MEMO>${memo}</STMTTRN>`;
const STATEMENT = [
  transaction('20261205', '-152.30', 'Mercado Bom'),
  transaction('20261207', '-40.00', 'Padaria'),
  transaction('20261210', '3000.00', 'Salario'),
  transaction('20261103', '-9.90', 'Mes passado'),
].join('\n');
const file = (text: string) => new TextEncoder().encode(text);
const bring = async (picked: Awaited<ReturnType<typeof pickStatement>>) => {
  jest.mocked(pickStatement).mockResolvedValue(picked);
  await fireEvent.press(button('Importar extrato'));
};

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
    expect(
      screen.getByText('Novo lançamento · Dezembro 2026'),
    ).toBeOnTheScreen();
    expect(button('Lançar')).toBeDisabled();

    await fill('120,50', 'Feira');
    await choose('Categoria', 'Moradia');
    await choose('Quem gastou', 'Ana');
    await fireEvent.press(button('Adicionar lançamento'));
    expect(button('Feira, Gasto, R$ 120,50')).toBeOnTheScreen();
    expect(field('Categoria')).toHaveAccessibleName('Categoria: Moradia');

    await fill('30,00', 'Pão');
    expect(screen.getByText('2 gastos · R$ 150,50')).toBeOnTheScreen();
    await fireEvent.press(button('Lançar 2 gastos'));

    expect(space.addEntries).toHaveBeenCalledWith(
      [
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
      ],
      [],
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('creates a category from a line and keeps every line typed', async () => {
    jest.mocked(space.saveCategory).mockReturnValue('pet');
    await fill('120,50', 'Feira');
    await choose('Categoria', 'Moradia');
    await fireEvent.press(button('Adicionar lançamento'));
    await fill('30,00', 'Ração');
    await choose('Categoria', 'Adicionar categoria');
    expect(screen.getByText('Nova categoria')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Pet');
    await fireEvent.press(button('Salvar categoria'));
    expect(button('Feira, Gasto, R$ 120,50')).toBeOnTheScreen();
    await fireEvent.press(button('Lançar 2 gastos'));

    expect(space.addEntries).toHaveBeenCalledWith(
      [
        expect.objectContaining({ name: 'Feira', categoryId: 'home' }),
        expect.objectContaining({ name: 'Ração', categoryId: 'pet' }),
      ],
      [],
    );
  });

  it('opens the line that is wrong instead of launching', async () => {
    await fill('50,00', 'Sem categoria');
    await fireEvent.press(button('Adicionar lançamento'));
    await fill('10,00', 'Outro');
    await choose('Categoria', 'Moradia');
    await fireEvent.press(button('Lançar 2 gastos'));

    expect(space.addEntries).not.toHaveBeenCalled();
    expect(button('Corrija as linhas marcadas')).toBeOnTheScreen();
    expect(screen.getByLabelText('Nome').props.value).toBe('Sem categoria');
    expect(screen.getByText('Escolha a categoria')).toBeOnTheScreen();
  });

  it('saves nothing without a category, and limits the name to what the API accepts', async () => {
    expect(screen.getByLabelText('Nome').props.maxLength).toBe(80);
    await fill('1.200,50', 'Móveis');
    await fireEvent.press(button('Lançar 1 gasto'));
    expect(space.addEntries).not.toHaveBeenCalled();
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
    await fill('50,00', 'Feira');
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
    expect(space.addEntries).not.toHaveBeenCalled();
  });

  it('closes when the close button is pressed again over the warning', async () => {
    await fill('50,00', 'Feira');
    await fireEvent.press(button('Fechar'));
    await fireEvent.press(button('Fechar'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('raises the keyboard for a new line, not when going back to one', async () => {
    const focuses = () => screen.getByLabelText('Nome').props.autoFocus;
    await fill('50,00', 'Feira');
    await fireEvent.press(button('Adicionar lançamento'));
    expect(focuses()).toBe(true);

    await fill('10,00', 'Pão');
    await fireEvent.press(button('Feira, Gasto, R$ 50,00'));
    await fireEvent.press(button('Pão, Gasto, R$ 10,00'));
    expect(focuses()).toBe(false);
  });

  it("brings the month's expenses from a statement after what was typed", async () => {
    await fill('50,00', 'Feira');
    await choose('Categoria', 'Moradia');
    await bring(file(STATEMENT));

    expect(
      screen.getByText(
        '3 gastos e 1 entrada do extrato. 1 vai para outro mês.',
      ),
    ).toBeOnTheScreen();
    expect(
      button('Mes passado, Gasto, R$ 9,90, Novembro 2026'),
    ).toBeOnTheScreen();
    expect(screen.getByText('NOV')).toBeOnTheScreen();
    expect(button('Feira, Gasto, R$ 50,00')).toBeOnTheScreen();
    expect(button('Padaria, Gasto, R$ 40,00')).toBeOnTheScreen();
    expect(button('Salario, Entrada, R$ 3.000,00')).toBeOnTheScreen();
    expect(button('Mercado Bom, Gasto, R$ 152,30')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Nome')).toBeNull();
    expect(
      screen.getByText('4 gastos · R$ 252,20 · 1 entrada · R$ 3.000,00'),
    ).toBeOnTheScreen();

    await fireEvent.press(button('Lançar 5 lançamentos'));
    expect(space.addEntries).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Nome').props.value).toBe('Padaria');
    await choose('Categoria', 'Mercado');
    await fireEvent.press(button('Mes passado, Gasto, R$ 9,90, Novembro 2026'));
    await choose('Categoria', 'Mercado');
    await fireEvent.press(button('Lançar 5 lançamentos'));

    expect(space.addEntries).toHaveBeenCalledWith(
      [
        expect.objectContaining({ name: 'Feira', totalCents: 5000 }),
        expect.objectContaining({
          name: 'Mercado Bom',
          totalCents: 15230,
          day: 5,
          categoryId: 'market',
          startMonth: '2026-12',
        }),
        expect.objectContaining({ name: 'Padaria', totalCents: 4000, day: 7 }),
        expect.objectContaining({
          name: 'Mes passado',
          day: 3,
          startMonth: '2026-11',
        }),
      ],
      [
        {
          name: 'Salario',
          month: '2026-12',
          amountCents: 300000,
          memberId: null,
        },
      ],
    );
  });

  it('says why a statement brought nothing, and keeps the grid', async () => {
    await fill('50,00', 'Feira');
    await bring('tooBig');
    expect(screen.getByText('Arquivo grande demais')).toBeOnTheScreen();

    await bring(file('nada aqui'));
    expect(screen.getByText(STATEMENT_TEXTS.unreadable)).toBeOnTheScreen();

    await bring(file('%PDF-1.7'));
    expect(screen.getByText(STATEMENT_TEXTS.pdf)).toBeOnTheScreen();
    expect(screen.getByLabelText('Nome').props.value).toBe('Feira');
    expect(button('Lançar 1 gasto')).toBeEnabled();
  });

  it('changes nothing when the person leaves the picker', async () => {
    await bring('tooBig');
    await bring(null);
    expect(screen.getByText('Arquivo grande demais')).toBeOnTheScreen();
    expect(button('Lançar')).toBeDisabled();
  });

  it('keeps what the statement said while a category is created', async () => {
    jest.mocked(space.saveCategory).mockReturnValue('pet');
    await bring(file(STATEMENT));
    await fireEvent.press(button('Padaria, Gasto, R$ 40,00'));
    await choose('Categoria', 'Adicionar categoria');
    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Pet');
    await fireEvent.press(button('Salvar categoria'));

    expect(
      screen.getByText(
        '3 gastos e 1 entrada do extrato. 1 vai para outro mês.',
      ),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Nome').props.value).toBe('Padaria');
  });

  it('launches an income from a line of that type, with no category asked', async () => {
    await fireEvent.press(screen.getByRole('radio', { name: 'Entrada' }));
    expect(screen.queryByLabelText('Categoria')).toBeNull();
    await fill('4.200,00', 'Salário');
    await fireEvent.press(button('Lançar 1 entrada'));

    expect(space.addEntries).toHaveBeenCalledWith(
      [],
      [
        {
          name: 'Salário',
          month: '2026-12',
          amountCents: 420000,
          memberId: null,
        },
      ],
    );
  });

  it('removes a line and keeps the others', async () => {
    await fill('50,00', 'Feira');
    await fireEvent.press(button('Adicionar lançamento'));
    await fill('10,00', 'Engano');
    await fireEvent.press(button('Remover linha, linha 2'));
    expect(screen.getByText('Excluir?')).toBeOnTheScreen();
    expect(screen.getByDisplayValue('Engano')).toBeOnTheScreen();
    await fireEvent.press(button('Confirmar exclusão, linha 2'));

    expect(screen.queryByDisplayValue('Engano')).toBeNull();
    expect(screen.getByLabelText('Nome').props.value).toBe('Feira');
    expect(button('Lançar 1 gasto')).toBeEnabled();
  });

  it('folds the open line and leaves the others folded', async () => {
    await fill('50,00', 'Feira');
    await fireEvent.press(button('Adicionar lançamento'));
    await fill('10,00', 'Pão');
    await fireEvent.press(button('Pão, Gasto, R$ 10,00'));

    expect(screen.queryByLabelText('Nome')).toBeNull();
    expect(button('Feira, Gasto, R$ 50,00')).toBeOnTheScreen();
    expect(button('Pão, Gasto, R$ 10,00')).toBeOnTheScreen();
    expect(button('Lançar 2 gastos')).toBeEnabled();
  });

  it('forgets the asked removal when the line is folded', async () => {
    await fill('50,00', 'Feira');
    await fireEvent.press(button('Adicionar lançamento'));
    await fill('10,00', 'Pão');
    await fireEvent.press(button('Remover linha, linha 2'));
    await fireEvent.press(button('Pão, Gasto, R$ 10,00'));

    expect(screen.queryByText('Excluir?')).toBeNull();
    expect(button('Remover linha, linha 2')).toBeOnTheScreen();
    expect(button('Lançar 2 gastos')).toBeEnabled();
  });

  it('forgets the asked removal after a while', async () => {
    await fill('50,00', 'Feira');
    await fireEvent.press(button('Adicionar lançamento'));
    await fill('10,00', 'Pão');
    jest.useFakeTimers();
    await fireEvent.press(button('Remover linha, linha 2'));
    await act(async () => {
      await jest.advanceTimersByTimeAsync(CONFIRM_WINDOW_MS);
    });
    jest.useRealTimers();

    expect(screen.queryByText('Excluir?')).toBeNull();
  });

  it('shows the month of the only line when it is of another month', async () => {
    await bring(file(transaction('20261103', '-9.90', 'Mes passado')));

    expect(screen.getByText('Novembro 2026')).toBeOnTheScreen();
    expect(screen.getByLabelText('Nome').props.value).toBe('Mes passado');
  });

  it('opens no other line when one of many is removed', async () => {
    await fill('50,00', 'Feira');
    await fireEvent.press(button('Adicionar lançamento'));
    await fill('10,00', 'Pão');
    await fireEvent.press(button('Adicionar lançamento'));
    await fill('5,00', 'Engano');
    await fireEvent.press(button('Remover linha, linha 3'));
    await fireEvent.press(button('Confirmar exclusão, linha 3'));

    expect(screen.queryByLabelText('Nome')).toBeNull();
    expect(button('Lançar 2 gastos')).toBeEnabled();
  });
});
