import { fireEvent, screen } from '@testing-library/react-native';

export const field = (label: string) =>
  screen.getByRole('combobox', { name: new RegExp(`^${label}: `) });

export async function choose(label: string, option: string): Promise<void> {
  await fireEvent.press(field(label));
  await fireEvent.press(screen.getByRole('radio', { name: option }));
}
