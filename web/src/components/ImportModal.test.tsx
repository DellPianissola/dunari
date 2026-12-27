import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Sheet } from '@dunari/core/lib/sheetRead';
import { CATEGORIES, expense, spaceValue } from '../../testing/fixtures';
import { renderUi } from '../../testing/render';
import { ImportModal } from './ImportModal';

const space = vi.hoisted(() => ({ current: {} as never }));
const readWorkbook = vi.hoisted(() => vi.fn());
const download = vi.hoisted(() => vi.fn());

vi.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: () => space.current,
}));
vi.mock('../lib/download', () => ({ download }));
vi.mock('../lib/xlsx', () => ({
  readWorkbook,
  WORKBOOK_LIMITS: { fileBytes: 1024 },
}));

const _ = null;
const MARCH: Sheet = {
  name: 'Março',
  rows: [
    ['Nome', 'Data', 'Categoria', 'Valor', _, 'Entradas'],
    ['Feira', 46095, 'Mercado', 82.4, _, 'Salário', 5000],
    ['Ração', 9, 'Pet', 150, _, 'Total:', 5000],
    [_, _, _, _, _, 'Investimentos'],
    [_, _, _, _, _, 'Tesouro', 500],
  ],
};
const FILE = { arrayBuffer: async () => new ArrayBuffer(8) };

function open(patch: Parameters<typeof spaceValue>[0] = {}) {
  const value = spaceValue(patch);
  space.current = value as never;
  const onClose = vi.fn();
  renderUi(<ImportModal opened onClose={onClose} />);
  return { ...value, onClose };
}

async function pick(sheets: Sheet[] = [MARCH]) {
  readWorkbook.mockResolvedValue(sheets);
  fireEvent.change(screen.getByLabelText('Escolher arquivo'), {
    target: { files: [FILE] },
  });
  await screen.findByLabelText('Ano da planilha');
}

const stat = (label: string) =>
  screen.getByText(label, { selector: 'small' }).parentElement?.textContent;

const target = (name: string) => screen.getByRole('textbox', { name });

describe('ImportModal', () => {
  beforeEach(() => vi.clearAllMocks());

  it('hands over an empty spreadsheet with the categories in use', () => {
    const [kept, archived] = CATEGORIES;
    open({ categories: [kept, { ...archived, archived: true }] });

    fireEvent.click(
      screen.getByRole('button', { name: 'Baixar planilha modelo' }),
    );

    const [bytes, name, type] = download.mock.calls[0];
    const written = new TextDecoder().decode(bytes);
    expect(name).toBe('dunari-modelo.xlsx');
    expect(type).toContain('spreadsheetml');
    expect(written).toContain(`<t>${kept.name}</t>`);
    expect(written).not.toContain(`<t>${archived.name}</t>`);
  });

  it('shows what it found before writing anything', async () => {
    const { applyChanges } = open();
    await pick();

    expect(screen.getByLabelText('Ano da planilha')).toHaveValue('2026');
    expect(stat('Gastos')).toBe('Gastos2');
    expect(stat('Entradas')).toBe('Entradas1');
    expect(stat('Metas')).toBe('Metas1');
    expect(target('Mercado')).toHaveValue('Mercado');
    expect(target('Pet')).toHaveValue('Criar “Pet”');
    expect(applyChanges).not.toHaveBeenCalled();
  });

  it('imports with the categories as chosen, creating the new ones first', async () => {
    const { applyChanges } = open();
    await pick();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Importar 2 gastos, 1 entrada, 1 meta',
      }),
    );

    const [drafts] = vi.mocked(applyChanges).mock.calls[0];
    expect(drafts.map((draft) => draft.type)).toEqual([
      'category.put',
      'expense.put',
      'expense.put',
      'income.put',
      'goal.put',
      'contribution.put',
    ]);
    expect(drafts[0]).toMatchObject({ data: { name: 'Pet' } });
    expect(drafts[1]).toMatchObject({
      data: {
        name: 'Feira',
        categoryId: 'market',
        startMonth: '2026-03',
        day: 14,
      },
    });
    expect(drafts[2]).toMatchObject({ data: { categoryId: drafts[0].id } });
    expect(new Set(drafts.map((draft) => draft.id)).size).toBe(drafts.length);
    expect(await screen.findByText('Importação concluída')).toBeVisible();
    expect(screen.getByText('2 gastos, 1 entrada, 1 meta')).toBeVisible();
  });

  it('sends a category somewhere else and leaves the goals out when asked', async () => {
    const { applyChanges } = open();
    await pick();

    fireEvent.click(target('Pet'));
    fireEvent.click(screen.getByRole('option', { name: 'Moradia' }));
    fireEvent.click(
      screen.getByLabelText('Trazer o bloco de investimentos como metas'),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Importar 2 gastos, 1 entrada' }),
    );

    const [drafts] = vi.mocked(applyChanges).mock.calls[0];
    expect(drafts.map((draft) => draft.type)).toEqual([
      'expense.put',
      'expense.put',
      'income.put',
    ]);
    expect(drafts[1]).toMatchObject({ data: { categoryId: 'home' } });
  });

  it('moves everything to the year that was typed', async () => {
    const { applyChanges } = open();
    await pick();

    fireEvent.change(screen.getByLabelText('Ano da planilha'), {
      target: { value: '2025' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Importar 2 gastos/ }));

    const [drafts] = vi.mocked(applyChanges).mock.calls[0];
    expect(drafts[1]).toMatchObject({ data: { startMonth: '2025-03' } });
  });

  it.each(['25', '1999', ''])(
    'does not import while the year reads %p',
    async (typed) => {
      const { applyChanges } = open();
      await pick();

      fireEvent.change(screen.getByLabelText('Ano da planilha'), {
        target: { value: typed },
      });

      expect(
        screen.getByText('Informe o ano com quatro dígitos'),
      ).toBeVisible();
      const confirm = screen.getByRole('button', {
        name: /^Importar 2 gastos/,
      });
      expect(confirm).toBeDisabled();
      fireEvent.click(confirm);
      expect(applyChanges).not.toHaveBeenCalled();
    },
  );

  it('refuses a file above the ceiling without opening it', async () => {
    open();
    const arrayBuffer = vi.fn();
    fireEvent.change(screen.getByLabelText('Escolher arquivo'), {
      target: { files: [{ size: 1025, arrayBuffer }] },
    });

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Não consegui ler este arquivo',
      ),
    );
    expect(arrayBuffer).not.toHaveBeenCalled();
  });

  it('leaves out what is already in the space', async () => {
    open({
      expenses: [
        expense({
          name: 'Feira',
          startMonth: '2026-03',
          totalCents: 8240,
          day: 14,
        }),
      ],
    });
    await pick();

    expect(stat('Gastos')).toBe('Gastos1');
    expect(
      screen.getByText('1 lançamento já estava no Dunari e fica de fora'),
    ).toBeVisible();
  });

  it('says so when the file has no month to import', async () => {
    open();
    readWorkbook.mockResolvedValue([{ name: 'Resumo', rows: [] }]);
    fireEvent.change(screen.getByLabelText('Escolher arquivo'), {
      target: { files: [FILE] },
    });

    expect(await screen.findByText(/Não encontrei abas de mês/)).toBeVisible();
    fireEvent.click(
      screen.getByRole('button', { name: 'Escolher outro arquivo' }),
    );
    expect(screen.getByLabelText('Escolher arquivo')).toBeInTheDocument();
  });

  it('explains a file it cannot read and lets the person try again', async () => {
    open();
    readWorkbook.mockRejectedValue(new Error('x'));
    fireEvent.change(screen.getByLabelText('Escolher arquivo'), {
      target: { files: [FILE] },
    });

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Não consegui ler este arquivo',
      ),
    );
    expect(screen.getByLabelText('Escolher arquivo')).toBeEnabled();
  });
});
