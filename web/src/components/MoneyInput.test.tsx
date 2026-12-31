import { fireEvent, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { renderUi } from '../../testing/render';
import { MoneyInput } from './MoneyInput';

function Field({ signed }: { signed?: boolean }) {
  const [value, setValue] = useState('');
  return (
    <MoneyInput
      aria-label="Valor"
      signed={signed}
      value={value}
      onChange={setValue}
    />
  );
}

const field = () => screen.getByLabelText<HTMLInputElement>('Valor');
const set = (value: string) => fireEvent.change(field(), { target: { value } });
const key = (char: string) => set(field().value + char);

describe('MoneyInput', () => {
  it('fills the amount from the cents, digit by digit', () => {
    renderUi(<Field />);

    for (const digit of '1234') key(digit);

    expect(field()).toHaveValue('12,34');
    expect(field()).toHaveAttribute('placeholder', '0,00');
  });

  it('reads a pasted amount as it is written', () => {
    renderUi(<Field />);

    set('89,9');

    expect(field()).toHaveValue('89,90');
  });

  it('takes a debt only where it is asked for', () => {
    renderUi(<Field signed />);

    for (const char of '-500') key(char);

    expect(field()).toHaveValue('-5,00');
  });
});
