import { fireEvent, screen } from '@testing-library/react-native';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { renderScreen } from '../../testing/render';
import { objectiveView, spaceValue } from '../../testing/space';
import { ObjectiveSheet } from './ObjectiveSheet';

jest.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: jest.fn(),
}));

const button = (name: string) => screen.getByRole('button', { name });
const radio = (name: string) => screen.getByRole('radio', { name });

const open = async (
  objective: Parameters<typeof ObjectiveSheet>[0]['objective'],
  patch: Parameters<typeof spaceValue>[0] = {},
) => {
  const space = spaceValue(patch);
  const onClose = jest.fn();
  jest.mocked(useSpace).mockReturnValue(space);
  await renderScreen(
    <ObjectiveSheet visible objective={objective} onClose={onClose} />,
  );
  return { ...space, onClose };
};

beforeEach(() => jest.clearAllMocks());

describe('ObjectiveSheet', () => {
  it('names what is missing and saves the first objective as featured', async () => {
    const { saveObjective, onClose } = await open(null);
    expect(screen.getByText('Novo objetivo')).toBeOnTheScreen();
    expect(button('Informe o nome')).toBeDisabled();

    await fireEvent.changeText(screen.getByLabelText('Nome'), ' Viagem ');
    expect(button('Informe o valor alvo')).toBeDisabled();
    await fireEvent.changeText(
      screen.getByLabelText('Valor alvo'),
      '10.000,00',
    );
    expect(radio('Sim')).toBeChecked();
    await fireEvent.press(button('Salvar objetivo'));

    expect(saveObjective).toHaveBeenCalledWith(null, {
      name: 'Viagem',
      targetCents: 1000000,
      featured: true,
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does not feature a new objective when the space already has one', async () => {
    await open(null, { objectives: [objectiveView()] });

    expect(radio('Não')).toBeChecked();
  });

  it('edits an objective and deletes it only after a second tap', async () => {
    const trip = objectiveView();
    const { saveObjective, removeObjective } = await open(trip);
    expect(screen.getByText('Editar objetivo')).toBeOnTheScreen();
    expect(screen.getByLabelText('Valor alvo').props.value).toBe('10.000,00');

    await fireEvent.press(radio('Não'));
    await fireEvent.press(button('Salvar objetivo'));
    expect(saveObjective).toHaveBeenCalledWith('trip', {
      name: 'Viagem',
      targetCents: 1000000,
      featured: false,
    });

    await fireEvent.press(button('Excluir objetivo'));
    expect(removeObjective).not.toHaveBeenCalled();
    await fireEvent.press(button('Excluir'));
    expect(removeObjective).toHaveBeenCalledWith('trip');
  });
});
