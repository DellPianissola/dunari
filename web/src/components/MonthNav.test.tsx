import { fireEvent, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { renderUi } from '../../testing/render';
import { StepNav } from './MonthNav';

function Counter() {
  const [value, setValue] = useState(5);
  return (
    <StepNav
      label={String(value)}
      previous="Anterior"
      next="Próximo"
      onStep={(direction) => setValue(value + direction)}
    />
  );
}

describe('StepNav', () => {
  it('brings the new label in from the side of the arrow pressed', () => {
    renderUi(<Counter />);
    expect(screen.getByText('5')).not.toHaveAttribute('data-from');

    fireEvent.click(screen.getByRole('button', { name: 'Próximo' }));
    expect(screen.getByText('6')).toHaveAttribute('data-from', '1');

    fireEvent.click(screen.getByRole('button', { name: 'Anterior' }));
    expect(screen.getByText('5')).toHaveAttribute('data-from', '-1');
  });
});
