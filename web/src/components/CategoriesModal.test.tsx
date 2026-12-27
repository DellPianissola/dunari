import { fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { categoryHex } from '../../../brand/theme';
import { CATEGORIES, spaceValue } from '../../testing/fixtures';
import { renderReopening, renderUi } from '../../testing/render';
import { CategoriesModal } from './CategoriesModal';

const space = vi.hoisted(() => ({ current: {} as never }));

vi.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: () => space.current,
}));

const [home, market, old] = CATEGORIES;

function open(patch: Parameters<typeof spaceValue>[0] = {}) {
  const value = spaceValue(patch);
  space.current = value as never;
  renderUi(<CategoriesModal opened onClose={vi.fn()} />);
  return value;
}

const button = (name: string) => screen.getByRole('button', { name });
const names = (list: HTMLElement) =>
  within(list)
    .getAllByRole('listitem')
    .map((item) => item.querySelector('strong')?.textContent);

describe('CategoriesModal', () => {
  beforeEach(() => vi.clearAllMocks());

  it('lists the active categories in their order and the archived apart', () => {
    open();

    expect(names(screen.getByRole('list', { name: 'Categorias' }))).toEqual([
      'Moradia',
      'Mercado',
    ]);
    expect(
      names(
        within(screen.getByRole('region', { name: 'Arquivadas' })).getByRole(
          'list',
        ),
      ),
    ).toEqual(['Antiga']);
  });

  it('names what is missing and creates the category', () => {
    const { saveCategory } = open();
    fireEvent.click(button('Adicionar categoria'));

    expect(screen.getByText('Nova categoria')).toBeInTheDocument();
    expect(button('Informe o nome')).toBeDisabled();
    expect(screen.getByRole('radio', { name: 'Areia' })).toBeChecked();

    fireEvent.change(screen.getByLabelText('Nome'), {
      target: { value: 'mercado ' },
    });
    expect(button('Já existe uma categoria com esse nome')).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Nome'), {
      target: { value: ' Pet ' },
    });
    fireEvent.click(screen.getByRole('radio', { name: 'Ameixa' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Coração' }));
    fireEvent.click(button('Salvar categoria'));

    expect(saveCategory).toHaveBeenCalledWith(null, {
      name: 'Pet',
      color: 'plum',
      icon: 'heart',
      archived: false,
    });
    expect(button('Adicionar categoria')).toBeInTheDocument();
  });

  it('shows the code of the colour picked, and keeps it a palette colour', () => {
    const { saveCategory } = open();
    fireEvent.click(button('Adicionar categoria'));
    fireEvent.change(screen.getByLabelText('Nome'), {
      target: { value: 'Pet' },
    });
    fireEvent.click(screen.getByRole('radio', { name: 'Ameixa' }));

    const field = screen.getByLabelText('Outra cor');
    expect(field).toHaveValue(categoryHex('plum', 'light').toUpperCase());
    fireEvent.focus(field);
    fireEvent.blur(field);
    fireEvent.click(button('Salvar categoria'));

    expect(saveCategory).toHaveBeenCalledWith(
      null,
      expect.objectContaining({ color: 'plum' }),
    );
  });

  it('keeps the palette colour when what was typed over it is not a colour', () => {
    const { saveCategory } = open();
    fireEvent.click(button('Adicionar categoria'));
    fireEvent.change(screen.getByLabelText('Nome'), {
      target: { value: 'Pet' },
    });
    fireEvent.click(screen.getByRole('radio', { name: 'Ameixa' }));

    const field = screen.getByLabelText('Outra cor');
    fireEvent.focus(field);
    fireEvent.change(field, { target: { value: '#12' } });
    fireEvent.blur(field);
    fireEvent.click(button('Salvar categoria'));

    expect(saveCategory).toHaveBeenCalledWith(
      null,
      expect.objectContaining({ color: 'plum' }),
    );
  });

  it('takes any colour typed, and keeps the last good one while typing', () => {
    const { saveCategory } = open();
    fireEvent.click(button('Moradia'));

    const field = screen.getByLabelText('Outra cor');
    fireEvent.change(field, { target: { value: '#12ab9f' } });
    fireEvent.change(field, { target: { value: '#12' } });
    fireEvent.click(screen.getByRole('radio', { name: 'Pet' }));
    fireEvent.click(button('Salvar categoria'));

    expect(saveCategory).toHaveBeenCalledWith(home, {
      name: 'Moradia',
      color: '#12AB9F',
      icon: 'paw',
      archived: false,
    });
  });

  it('edits a category under its own name', () => {
    const { saveCategory } = open();
    fireEvent.click(button('Mercado'));

    expect(screen.getByText('Editar categoria')).toBeInTheDocument();
    expect(screen.getByLabelText('Nome')).toHaveValue('Mercado');
    expect(screen.getByRole('radio', { name: 'Carrinho' })).toBeChecked();

    fireEvent.click(screen.getByRole('radio', { name: 'Céu' }));
    fireEvent.click(button('Salvar categoria'));

    expect(saveCategory).toHaveBeenCalledWith(market, {
      name: 'Mercado',
      color: 'sky',
      icon: 'cart',
      archived: false,
    });
  });

  it('archives only after saying what that does', () => {
    const { saveCategory } = open();
    fireEvent.click(button('Moradia'));
    fireEvent.click(button('Arquivar categoria'));

    expect(saveCategory).not.toHaveBeenCalled();
    expect(
      screen.getByText(/some das escolhas e continua nos gastos antigos/),
    ).toBeInTheDocument();

    fireEvent.click(button('Arquivar'));
    expect(saveCategory).toHaveBeenCalledWith(home, {
      name: 'Moradia',
      color: 'copper',
      icon: 'home',
      archived: true,
    });
  });

  it('does not offer to archive the last active category', () => {
    open({ categories: [home, old] });
    fireEvent.click(button('Moradia'));

    expect(
      screen.getByText('O espaço precisa de ao menos uma categoria ativa.'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Arquivar categoria' }),
    ).toBeNull();
  });

  it('brings an archived category back', () => {
    const { saveCategory } = open();
    fireEvent.click(button('Reativar: Antiga'));

    expect(saveCategory).toHaveBeenCalledWith(old, {
      name: 'Antiga',
      color: 'slate',
      icon: 'dots',
      archived: false,
    });
  });

  it('keeps archived the one whose name an active category took', () => {
    open({ categories: [home, { ...market, name: 'antiga' }, old] });

    expect(button('Reativar: Antiga')).toBeDisabled();
    expect(
      screen.getByText('Já existe uma categoria com esse nome'),
    ).toBeInTheDocument();
  });

  it('goes back to the list without saving', () => {
    const { saveCategory } = open();
    fireEvent.click(button('Mercado'));
    fireEvent.click(button('Voltar para as categorias'));

    expect(button('Adicionar categoria')).toBeInTheDocument();
    expect(saveCategory).not.toHaveBeenCalled();
  });

  it('opens on the list again after closing on a category', async () => {
    space.current = spaceValue() as never;
    const reopen = renderReopening((state) => <CategoriesModal {...state} />);
    fireEvent.click(button('Adicionar categoria'));
    expect(screen.getByRole('dialog')).toHaveAccessibleName('Nova categoria');

    expect(await reopen()).toHaveAccessibleName('Categorias');
  });
});
