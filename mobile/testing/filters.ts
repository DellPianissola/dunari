import { act, fireEvent, screen } from '@testing-library/react-native';
import { field } from './select';

export const openFilters = () =>
  fireEvent.press(screen.getByLabelText(/^Filtros/));

const back = () =>
  act(async () => {
    screen.container
      .queryAll(
        (node) => node.props.visible && 'onRequestClose' in node.props,
      )[0]
      .props.onRequestClose();
  });

export async function pickFilter(group: string, name: string) {
  await fireEvent.press(field(group));
  await fireEvent.press(screen.getByRole('checkbox', { name }));
  expect(screen.getByRole('checkbox', { name })).toBeChecked();
  await back();
}

export async function filterBy(group: string, name: string) {
  await openFilters();
  await pickFilter(group, name);
  await back();
}
