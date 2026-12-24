import { useState } from 'react';
import { fireEvent, screen } from '@testing-library/react-native';
import type { CategoryView } from '@dunari/contracts/ledger';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { renderScreen } from '../../testing/render';
import { choose } from '../../testing/select';
import { CATEGORIES, spaceValue } from '../../testing/space';
import {
  Categories,
  categoriesBack,
  type CategoriesView,
  categoriesTitle,
} from './CategoriesPanel';
import { Sheet } from './Sheet';

jest.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: jest.fn(),
}));

const [home, market] = CATEGORIES;
const old: CategoryView = {
  id: 'old',
  name: 'Antiga',
  color: 'slate',
  icon: 'dots',
  position: 2,
  archived: true,
  deleted: false,
};
function Panel() {
  const [view, setView] = useState<CategoriesView>('list');
  const back = categoriesBack(view);
  return (
    <Sheet
      visible
      title={categoriesTitle(view)}
      onBack={back ? () => setView(back) : undefined}
      onClose={jest.fn()}
    >
      <Categories view={view} onView={setView} />
    </Sheet>
  );
}

const button = (name: string) => screen.getByRole('button', { name });

const open = async (categories: CategoryView[] = [home, market, old]) => {
  const space = spaceValue({ categories });
  jest.mocked(useSpace).mockReturnValue(space);
  await renderScreen(<Panel />);
  return space;
};

beforeEach(() => jest.clearAllMocks());

describe('Categories', () => {
  it('lists the active categories and the archived apart', async () => {
    await open();

    expect(screen.getByText('Categorias')).toBeOnTheScreen();
    expect(button('Moradia')).toBeOnTheScreen();
    expect(button('Mercado')).toBeOnTheScreen();
    expect(screen.getByText('Arquivadas')).toBeOnTheScreen();
    expect(button('Reativar: Antiga')).toBeEnabled();
  });

  it('names what is missing and creates the category', async () => {
    const space = await open();
    await fireEvent.press(button('Adicionar categoria'));

    expect(screen.getByText('Nova categoria')).toBeOnTheScreen();
    expect(button('Informe o nome')).toBeDisabled();
    expect(screen.getByRole('radio', { name: 'Petróleo' })).toBeChecked();

    await fireEvent.changeText(screen.getByLabelText('Nome'), 'mercado ');
    expect(button('Já existe uma categoria com esse nome')).toBeDisabled();

    await fireEvent.changeText(screen.getByLabelText('Nome'), ' Pet ');
    await fireEvent.press(screen.getByRole('radio', { name: 'Ameixa' }));
    await choose('Ícone', 'Coração');
    await fireEvent.press(button('Salvar categoria'));

    expect(space.saveCategory).toHaveBeenCalledWith(null, {
      name: 'Pet',
      color: 'plum',
      icon: 'heart',
      archived: false,
    });
    expect(button('Adicionar categoria')).toBeOnTheScreen();
  });

  it('takes any colour, typed or dragged, and puts a half typed one back', async () => {
    const space = await open();
    await fireEvent.press(button('Moradia'));
    expect(screen.queryByLabelText('Código da cor')).toBeNull();

    await fireEvent.press(screen.getByRole('radio', { name: 'Outra cor' }));
    const code = () => screen.getByLabelText('Código da cor');
    await fireEvent.changeText(code(), '#00ff00');
    await fireEvent.changeText(code(), '#12');
    await fireEvent(code(), 'blur');
    expect(code().props.value).toBe('#00FF00');

    await fireEvent(screen.getByLabelText('Tom'), 'layout', {
      nativeEvent: { layout: { width: 360 } },
    });
    await fireEvent(screen.getByLabelText('Matiz'), 'responderMove', {
      nativeEvent: { locationX: 240, locationY: 0 },
    });
    expect(code().props.value).toBe('#0000FF');
    await fireEvent(screen.getByLabelText('Tom'), 'responderMove', {
      nativeEvent: { locationX: 0, locationY: -20 },
    });
    expect(code().props.value).toBe('#FFFFFF');
    await fireEvent(screen.getByLabelText('Tom'), 'responderMove', {
      nativeEvent: { locationX: 400, locationY: 0 },
    });
    expect(code().props.value).toBe('#0000FF');

    await fireEvent.press(button('Salvar categoria'));
    expect(space.saveCategory).toHaveBeenCalledWith(
      home,
      expect.objectContaining({ color: '#0000FF' }),
    );
  });

  it('starts a clean form each time a new category is asked for', async () => {
    await open();
    await fireEvent.press(button('Adicionar categoria'));
    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Pet');
    await fireEvent.press(button('Voltar'));
    await fireEvent.press(button('Adicionar categoria'));

    expect(screen.getByLabelText('Nome').props.value).toBe('');
  });

  it('edits a category and archives it only after a second tap', async () => {
    const space = await open();
    await fireEvent.press(button('Mercado'));

    expect(screen.getByText('Editar categoria')).toBeOnTheScreen();
    expect(screen.getByLabelText('Nome').props.value).toBe('Mercado');

    await fireEvent.press(button('Arquivar categoria'));
    expect(space.saveCategory).not.toHaveBeenCalled();
    expect(
      screen.getByText(/some das escolhas e continua nos gastos antigos/),
    ).toBeOnTheScreen();

    await fireEvent.press(button('Arquivar'));
    expect(space.saveCategory).toHaveBeenCalledWith(market, {
      name: 'Mercado',
      color: 'sand',
      icon: 'cart',
      archived: true,
    });
  });

  it('does not offer to archive the last active category', async () => {
    await open([home, old]);
    await fireEvent.press(button('Moradia'));

    expect(
      screen.getByText('O espaço precisa de ao menos uma categoria ativa.'),
    ).toBeOnTheScreen();
    expect(
      screen.queryByRole('button', { name: 'Arquivar categoria' }),
    ).toBeNull();
  });

  it('brings an archived category back unless its name was taken', async () => {
    const space = await open();
    await fireEvent.press(button('Reativar: Antiga'));

    expect(space.saveCategory).toHaveBeenCalledWith(old, {
      name: 'Antiga',
      color: 'slate',
      icon: 'dots',
      archived: false,
    });
  });

  it('keeps archived the one whose name an active category took', async () => {
    await open([home, { ...market, name: 'antiga' }, old]);

    expect(button('Reativar: Antiga')).toBeDisabled();
    expect(
      screen.getByText('Já existe uma categoria com esse nome'),
    ).toBeOnTheScreen();
  });
});
