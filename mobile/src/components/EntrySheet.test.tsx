import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { inScreen } from '../../testing/render';
import { EntrySheet, useFormValues } from './EntrySheet';
import { TextField } from './TextField';

jest.mock('react-native/Libraries/Modal/Modal', () => ({
  __esModule: true,
  default: ({ children }: { children: ReactNode }) => children,
}));

function Form({ name }: { name: string }) {
  const { values, set } = useFormValues(() => ({ name }));
  return (
    <TextField
      label="Nome"
      value={values.name}
      onChangeText={(next) => set({ name: next })}
    />
  );
}

const sheet = (visible: boolean, targetId: string | null, name = '') =>
  inScreen(
    <EntrySheet
      visible={visible}
      title="Gasto"
      targetId={targetId}
      onClose={jest.fn()}
    >
      <Form name={name} />
    </EntrySheet>,
  );

const typed = () => screen.getByLabelText('Nome').props.value;

describe('EntrySheet', () => {
  it('starts clean when reopened while the last form is still mounted', async () => {
    const view = await render(sheet(true, null));
    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Móveis');

    await view.rerender(sheet(false, null));
    expect(typed()).toBe('Móveis');

    await view.rerender(sheet(true, null));
    expect(typed()).toBe('');
  });

  it('loads the other entry when the target changes', async () => {
    const view = await render(sheet(true, 'expense-1', 'Aluguel'));
    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Aluguel novo');

    await view.rerender(sheet(true, 'expense-2', 'Feira'));
    expect(typed()).toBe('Feira');
  });
});
