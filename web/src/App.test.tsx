import { MantineProvider } from '@mantine/core';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';
import { resolveVariables, theme } from './theme';

function renderApp() {
  return render(
    <MantineProvider theme={theme} cssVariablesResolver={resolveVariables}>
      <App />
    </MantineProvider>,
  );
}

describe('App', () => {
  it('shows the brand', () => {
    renderApp();

    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(screen.getByText('Dunari')).toBeInTheDocument();
  });

  it('switches to the dark theme', () => {
    renderApp();

    fireEvent.click(screen.getByRole('radio', { name: 'Escuro' }));

    expect(document.documentElement).toHaveAttribute(
      'data-mantine-color-scheme',
      'dark',
    );
  });
});
