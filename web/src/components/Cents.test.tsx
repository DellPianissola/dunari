import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Cents } from './Cents';

describe('Cents', () => {
  it('writes the amount and marks it only once it changes', () => {
    const { rerender } = render(<Cents value={150000} />);
    expect(screen.getByText('R$ 1.500,00')).not.toHaveAttribute('data-changed');

    rerender(<Cents value={150000} />);
    expect(screen.getByText('R$ 1.500,00')).not.toHaveAttribute('data-changed');

    rerender(<Cents value={20000} />);
    expect(screen.getByText('R$ 200,00')).toHaveAttribute('data-changed');
  });
});
