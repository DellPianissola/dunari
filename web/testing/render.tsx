import { type ReactElement, useState } from 'react';
import { MantineProvider } from '@mantine/core';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import { resolveVariables, theme } from '../src/theme';

export function renderUi(ui: ReactElement) {
  return render(
    <MantineProvider
      env="test"
      theme={theme}
      cssVariablesResolver={resolveVariables}
    >
      {ui}
    </MantineProvider>,
  );
}

interface Closing {
  opened: boolean;
  onClose(): void;
}

export function renderReopening(modal: (state: Closing) => ReactElement) {
  function Reopening() {
    const [opened, setOpened] = useState(true);
    return (
      <>
        <button onClick={() => setOpened(true)}>abrir</button>
        {modal({ opened, onClose: () => setOpened(false) })}
      </>
    );
  }
  renderUi(<Reopening />);
  return async () => {
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    await waitFor(() => {
      if (screen.queryByRole('dialog')) throw new Error('still open');
    });
    fireEvent.click(screen.getByText('abrir'));
    return screen.findByRole('dialog');
  };
}

export interface Reply {
  status: number;
  body?: unknown;
}

export const NO_NETWORK = 'no-network';

export type Routes = Record<string, Reply | typeof NO_NETWORK>;

const NOT_FOUND: Reply = { status: 404, body: { message: 'x' } };

export function serve(routes: Routes) {
  const calls: { url: string; method: string; body: unknown }[] = [];
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const path = url.replace(/^\/api/, '').split('?')[0];
    const method = init?.method ?? 'GET';
    calls.push({
      url: path,
      method,
      body: init?.body ? JSON.parse(String(init.body)) : null,
    });
    const reply = routes[`${method} ${path}`] ?? routes[path] ?? NOT_FOUND;
    if (reply === NO_NETWORK) throw new TypeError('network');
    return {
      ok: reply.status < 400,
      status: reply.status,
      text: async () =>
        reply.body === undefined ? '' : JSON.stringify(reply.body),
    };
  });
  return calls;
}

export function wholeText(text: string) {
  return (_content: string, element: Element | null): boolean =>
    element?.textContent === text &&
    [...element.children].every((child) => child.textContent !== text);
}
