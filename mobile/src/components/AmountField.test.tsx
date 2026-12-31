import { fireEvent, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { renderScreen } from '../../testing/render';
import { AmountField } from './EntrySheet';

function Field({ signed }: { signed?: boolean }) {
  const [value, setValue] = useState('');
  return (
    <AmountField
      label="Valor"
      signed={signed}
      value={value}
      onChangeText={setValue}
    />
  );
}

const field = () => screen.getByLabelText('Valor');
const typed = () => String(field().props.value);
const key = (char: string) => fireEvent.changeText(field(), typed() + char);

describe('AmountField', () => {
  it('fills the amount from the cents, digit by digit', async () => {
    await renderScreen(<Field />);

    for (const digit of '1234') await key(digit);

    expect(typed()).toBe('12,34');
  });

  it('reads a pasted amount as it is written', async () => {
    await renderScreen(<Field />);

    await fireEvent.changeText(field(), '89,9');

    expect(typed()).toBe('89,90');
  });

  it('takes a debt only where it is asked for', async () => {
    await renderScreen(<Field signed />);

    for (const char of '-500') await key(char);

    expect(typed()).toBe('-5,00');
  });
});
