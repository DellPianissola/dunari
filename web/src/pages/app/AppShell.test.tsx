import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PAUL, spaceValue } from '../../../testing/fixtures';
import { renderUi } from '../../../testing/render';
import { useRoute } from '../../routes';
import { AppShell } from './AppShell';

const space = vi.hoisted(() => ({ current: {} as never }));
const signOut = vi.hoisted(() => vi.fn());

vi.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: () => space.current,
}));
vi.mock('@dunari/core/auth/AuthContext', () => ({
  useAuth: () => ({ user: PAUL, signOut }),
}));

function Shell() {
  return <AppShell path={useRoute(true)} />;
}

function show(patch: Parameters<typeof spaceValue>[0] = {}, path = '/') {
  window.history.replaceState(null, '', path);
  space.current = spaceValue(patch) as never;
  return renderUi(<Shell />);
}

const heading = (name: string) =>
  screen.getByRole('heading', { level: 1, name });

async function openAccount() {
  fireEvent.click(
    screen.getByRole('button', { name: 'Minhas finanças, Paul Atreides' }),
  );
  return screen.findByRole('menuitem', { name: 'Sair' });
}

describe('AppShell', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 15));
  });
  afterEach(() => vi.useRealTimers());

  it('moves between the three screens and marks where it is', () => {
    show();
    const nav = within(screen.getByRole('navigation', { name: 'Principal' }));

    expect(heading('Visão mensal')).toBeVisible();
    expect(nav.getByRole('link', { name: 'Visão mensal' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    fireEvent.click(nav.getByRole('link', { name: 'Lançamentos' }));
    expect(heading('Lançamentos')).toBeVisible();
    expect(window.location.pathname).toBe('/lancamentos');

    fireEvent.click(nav.getByRole('link', { name: 'Visão anual' }));
    expect(heading('Visão anual')).toBeVisible();
    expect(window.location.pathname).toBe('/ano');
    expect(nav.getByRole('link', { name: 'Visão mensal' })).not.toHaveAttribute(
      'aria-current',
    );
  });

  it.each(['ctrlKey', 'metaKey', 'shiftKey'])(
    'leaves a %s click on a link to the browser',
    (modifier) => {
      show();
      const link = screen.getByRole('link', { name: 'Visão anual' });

      const prevented = vi.fn();
      const browser = (event: MouseEvent) => {
        prevented(event.defaultPrevented);
        event.preventDefault();
      };
      window.addEventListener('click', browser);

      fireEvent.click(link, { [modifier]: true });
      window.removeEventListener('click', browser);

      expect(prevented).toHaveBeenCalledWith(false);
      expect(window.location.pathname).toBe('/');
    },
  );

  it('carries the month to the year view and back', () => {
    show();

    fireEvent.click(screen.getByRole('button', { name: 'Mês seguinte' }));
    expect(screen.getByText('Janeiro 2027')).toBeVisible();

    fireEvent.click(screen.getByRole('link', { name: 'Visão anual' }));
    expect(screen.getByText('2027')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Ano anterior' }));
    expect(screen.getByText('2026')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Março' }));
    expect(heading('Visão mensal')).toBeVisible();
    expect(screen.getByText('Março 2026')).toBeVisible();
    expect(window.location.pathname).toBe('/');
  });

  it('keeps the month when the screen changes', () => {
    show();

    fireEvent.click(screen.getByRole('button', { name: 'Mês anterior' }));
    fireEvent.click(screen.getByRole('link', { name: 'Lançamentos' }));

    expect(screen.getByText('Novembro 2026')).toBeVisible();
  });

  it('says nothing about sync while all is sent', () => {
    show();

    expect(screen.queryByRole('status')).toBeNull();
  });

  it.each([
    [
      { status: 'offline', pending: 2 },
      'Sem conexão. As mudanças serão enviadas quando ela voltar.',
    ],
    [
      { status: 'failed', pending: 1 },
      'Não foi possível sincronizar. Há 1 mudança não enviada.',
    ],
    [{ status: 'syncing', pending: 3 }, 'Há 3 mudanças não enviadas.'],
  ] as const)('warns about sync in %o', (sync, text) => {
    show(sync);

    expect(screen.getByRole('status')).toHaveTextContent(text);
  });

  it('asks before the tab closes only while something is unsent', () => {
    const leave = () => {
      const event = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };

    const { unmount } = show({ pending: 1 });
    expect(leave()).toBe(true);
    unmount();

    show();
    expect(leave()).toBe(false);
  });

  it('names the account button and signs out from it', async () => {
    show();

    fireEvent.click(await openAccount());

    expect(signOut).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('confirms before signing out with unsent changes', async () => {
    show({ pending: 2 });

    fireEvent.click(await openAccount());

    const dialog = await screen.findByRole('dialog', {
      name: 'Sair sem enviar?',
    });
    expect(dialog).toHaveTextContent(
      'Há 2 mudanças não enviadas. Sair agora descarta o que não foi enviado.',
    );
    expect(signOut).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(signOut).not.toHaveBeenCalled();
  });

  it('signs out with unsent changes once the person insists', async () => {
    show({ pending: 1 });

    fireEvent.click(await openAccount());
    fireEvent.click(
      await screen.findByRole('button', { name: 'Sair mesmo assim' }),
    );

    expect(signOut).toHaveBeenCalledTimes(1);
  });
});
