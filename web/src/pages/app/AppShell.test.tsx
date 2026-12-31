import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PublicUser } from '@dunari/contracts/auth';
import {
  CATEGORIES,
  expense,
  income,
  PAUL,
  SOLO,
  spaceValue,
} from '../../../testing/fixtures';
import { tourKey } from '@dunari/core/auth/useTour';
import { renderUi, wholeText } from '../../../testing/render';
import { keepInviteLink } from '../../invite';
import { webConfig } from '../../runtime';
import { useRoute } from '../../routes';
import { AppShell } from './AppShell';

const space = vi.hoisted(() => ({ current: {} as never }));
const account = vi.hoisted(() => ({ current: {} as PublicUser }));
const signOut = vi.hoisted(() => vi.fn());
const deleteAccount = vi.hoisted(() => vi.fn());

vi.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: () => space.current,
  useSpaces: () => ({
    spaces: [SOLO],
    current: SOLO,
    switchSpace: vi.fn(),
    refreshSpaces: vi.fn(),
  }),
}));
vi.mock('@dunari/core/api/spaces', () => ({}));
const guide = vi.hoisted(() => ({ status: null as object | null }));
vi.mock('@dunari/core/api/assistant', () => ({
  assistantStatus: () =>
    guide.status
      ? Promise.resolve(guide.status)
      : Promise.reject(new Error('off')),
  consentToAssistant: vi.fn(),
  askAssistant: vi.fn(),
}));
vi.mock('@dunari/core/api/subscription', () => ({
  getMySubscription: () =>
    Promise.resolve({
      plan: 'FREE',
      endsAt: null,
      renews: false,
      courtesy: false,
    }),
  startCheckout: vi.fn(),
  cancelMySubscription: vi.fn(),
}));
vi.mock('@dunari/core/auth/AuthContext', () => ({
  useAuth: () => ({ user: account.current, signOut, deleteAccount }),
}));

function Shell() {
  return <AppShell path={useRoute(true)} />;
}

function show(patch: Parameters<typeof spaceValue>[0] = {}, path = '/') {
  window.history.replaceState(null, '', path);
  keepInviteLink();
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
    account.current = PAUL;
    guide.status = null;
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 15));
    void webConfig.preferences?.write(tourKey(PAUL.id), '1');
  });
  afterEach(() => vi.useRealTimers());

  it('guides a first visit through the month and remembers it', async () => {
    await webConfig.preferences?.clear();
    show();

    const guide = within(await screen.findByRole('dialog', { name: 'Telas' }));
    fireEvent.click(guide.getByRole('button', { name: 'Pular' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(await webConfig.preferences?.read(tourKey(PAUL.id))).toBe('1');
  });

  it('opens an invite link on its code and holds the guide meanwhile', async () => {
    await webConfig.preferences?.clear();
    show({}, '/convite#codigo=K7MQ2XHB');

    expect(await screen.findByLabelText('Código')).toHaveValue('K7MQ-2XHB');
    expect(window.location.pathname).toBe('/');
    expect(screen.queryByRole('dialog', { name: 'Telas' })).toBeNull();

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

    expect(await screen.findByRole('dialog', { name: 'Telas' })).toBeVisible();
  });

  it('starts the guide from the help button beside the brand', async () => {
    show({}, '/ano');

    fireEvent.click(screen.getByRole('button', { name: 'Ver o tour' }));

    expect(await screen.findByRole('dialog', { name: 'Telas' })).toBeVisible();
    expect(heading('Visão mensal')).toBeVisible();
  });

  it('starts the guide again from the account menu, on the month', async () => {
    show({}, '/ano');
    await openAccount();

    fireEvent.click(screen.getByRole('menuitem', { name: 'Ver o tour' }));

    expect(await screen.findByRole('dialog', { name: 'Telas' })).toBeVisible();
    expect(heading('Visão mensal')).toBeVisible();
  });

  it('filters every screen with the same filter', () => {
    show(
      {
        expenses: [
          expense({ id: 'rent', name: 'Aluguel', totalCents: 100000 }),
          expense({
            id: 'market',
            name: 'Feira',
            categoryId: 'market',
            totalCents: 20000,
          }),
        ],
        incomes: [income({ name: 'Salário', amountCents: 500000 })],
      },
      '/lancamentos',
    );
    const nav = within(screen.getByRole('navigation', { name: 'Principal' }));
    expect(screen.getByText('Aluguel')).toBeVisible();

    fireEvent.change(screen.getByRole('textbox', { name: 'Buscar por nome' }), {
      target: { value: 'feira' },
    });
    expect(screen.queryByText('Aluguel')).toBeNull();
    expect(screen.getByText('Feira')).toBeVisible();
    expect(
      screen.getByText(wholeText('1 lançamento · R$\u00a0200,00')),
    ).toBeVisible();
    expect(
      screen.getByText('Nenhuma entrada com estes filtros.'),
    ).toBeVisible();

    fireEvent.click(nav.getByRole('link', { name: 'Visão anual' }));
    expect(
      screen.getByRole('textbox', { name: 'Buscar por nome' }),
    ).toHaveValue('feira');
    expect(
      screen.getByText('-R$ 200,00', { selector: 'p span' }),
    ).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Limpar busca' }));
    expect(
      screen.getByText('R$ 3.800,00', { selector: 'p span' }),
    ).toBeVisible();
  });

  it('blames the filter for empty incomes only when it reaches them', async () => {
    show({ expenses: [expense({ id: 'rent', name: 'Aluguel' })] });

    fireEvent.click(screen.getByRole('button', { name: /^Filtros/ }));
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Mercado' }));
    expect(screen.getAllByText('Nenhum gasto com estes filtros.')).not.toEqual(
      [],
    );
    expect(screen.getByText('Nenhuma entrada neste mês.')).toBeVisible();

    fireEvent.change(screen.getByRole('textbox', { name: 'Buscar por nome' }), {
      target: { value: 'x' },
    });
    expect(
      screen.getByText('Nenhuma entrada com estes filtros.'),
    ).toBeVisible();
  });

  it('forgets a picked category once the space no longer has it', async () => {
    show(
      { expenses: [expense({ id: 'rent', name: 'Aluguel' })] },
      '/lancamentos',
    );

    fireEvent.click(screen.getByRole('button', { name: /^Filtros/ }));
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Mercado' }));
    expect(screen.queryByText('Aluguel')).toBeNull();

    space.current = spaceValue({
      expenses: [expense({ id: 'rent', name: 'Aluguel' })],
      categories: CATEGORIES.filter(({ id }) => id !== 'market'),
    }) as never;
    fireEvent.click(screen.getByRole('button', { name: 'Mês seguinte' }));
    fireEvent.click(screen.getByRole('button', { name: 'Mês anterior' }));

    expect(screen.getByText('Aluguel')).toBeVisible();
    expect(screen.getByRole('button', { name: /^Filtros/ })).toHaveTextContent(
      /^Filtros$/,
    );
  });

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

  it('opens the goals from the navigation', () => {
    show();

    fireEvent.click(screen.getByRole('link', { name: 'Metas' }));

    expect(heading('Metas')).toBeVisible();
    expect(window.location.pathname).toBe('/metas');
  });

  it('says so when the import cannot be downloaded', async () => {
    vi.doMock('../../components/ImportModal', () => {
      throw new Error('chunk');
    });
    const notify = vi.spyOn(webConfig, 'notify').mockReturnValue();
    show();
    await openAccount();
    fireEvent.click(
      screen.getByRole('menuitem', { name: 'Importar planilha' }),
    );

    await waitFor(() =>
      expect(notify).toHaveBeenCalledWith(
        'Importar planilha',
        'Não foi possível abrir. Tente de novo.',
      ),
    );
    expect(heading('Visão mensal')).toBeVisible();
    notify.mockRestore();
    vi.doUnmock('../../components/ImportModal');
  });

  it('offers the spreadsheet import in the account menu', async () => {
    show();
    await openAccount();

    fireEvent.click(
      screen.getByRole('menuitem', { name: 'Importar planilha' }),
    );

    expect(
      await screen.findByRole('dialog', { name: 'Importar planilha' }),
    ).toBeVisible();
  });

  it('offers the payment methods in the account menu', async () => {
    show();
    await openAccount();

    fireEvent.click(screen.getByRole('menuitem', { name: 'Contas e cartões' }));

    expect(
      await screen.findByRole('dialog', { name: 'Contas e cartões' }),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'Adicionar' })).toBeVisible();
  });

  it('offers the categories in the account menu', async () => {
    show();
    await openAccount();

    fireEvent.click(screen.getByRole('menuitem', { name: 'Categorias' }));

    expect(
      await screen.findByRole('dialog', { name: 'Categorias' }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Adicionar categoria' }),
    ).toBeVisible();
  });

  it('offers the people in the account menu', async () => {
    show();
    await openAccount();

    fireEvent.click(screen.getByRole('menuitem', { name: 'Pessoas' }));

    const dialog = await screen.findByRole('dialog', { name: /^Pessoas/ });
    expect(within(dialog).getByText('Paul Atreides')).toBeVisible();
    expect(
      await within(dialog).findByRole('button', { name: 'Gerar código' }),
    ).toBeVisible();
  });

  it('deletes the account only with the password', async () => {
    deleteAccount.mockResolvedValue(undefined);
    show();
    await openAccount();
    expect(
      screen.getByRole('menuitem', { name: 'Política de privacidade' }),
    ).toHaveAttribute('href', '/privacidade');

    fireEvent.click(screen.getByRole('menuitem', { name: 'Excluir conta' }));
    const dialog = within(await screen.findByRole('dialog'));
    const confirm = dialog.getByRole('button', { name: 'Excluir conta' });
    expect(confirm).toBeDisabled();

    fireEvent.change(dialog.getByLabelText('Digite sua senha para confirmar'), {
      target: { value: 'dunas2026' },
    });
    fireEvent.click(confirm);
    await waitFor(() =>
      expect(deleteAccount).toHaveBeenCalledWith('dunas2026'),
    );
  });

  it('keeps the Khazin away from a space that has none', async () => {
    show();
    await openAccount();
    expect(screen.queryByRole('button', { name: 'Falar com o Khazin' })).toBe(
      null,
    );
  });

  it('hides every amount from the eye, and shows them again', () => {
    const { container } = show({
      incomes: [income()],
      expenses: [expense({ id: 'rent', name: 'Aluguel' })],
    });
    expect(container.textContent).toMatch(/R\$\s\d/);

    fireEvent.click(screen.getByRole('button', { name: 'Ocultar valores' }));
    expect(container.textContent).toMatch(/R\$\s••••/);
    expect(container.textContent).not.toMatch(/R\$\s\d/);

    fireEvent.click(screen.getByRole('button', { name: 'Ocultar valores' }));
    expect(container.textContent).not.toMatch(/••••/);
  });

  it('opens the conversation from the Khazin in the corner', async () => {
    guide.status = {
      allowed: true,
      consented: true,
      waiting: 0,
      requested: false,
      resetsOn: null,
    };
    show();

    fireEvent.click(
      await screen.findByRole('button', { name: 'Falar com o Khazin' }),
    );

    expect(await screen.findByText(/O que vamos olhar\?/)).toBeVisible();
  });

  it('asks a member without the Khazin for the consent the space waits on', async () => {
    guide.status = {
      allowed: false,
      consented: false,
      waiting: 0,
      requested: true,
      resetsOn: null,
    };
    show();

    fireEvent.click(
      await screen.findByRole('button', { name: 'Falar com o Khazin' }),
    );

    expect(
      await screen.findByText('Alguém deste espaço quer usar o Khazin'),
    ).toBeVisible();
  });

  it('opens the subscription from the account menu', async () => {
    show();
    await openAccount();

    fireEvent.click(screen.getByRole('menuitem', { name: 'Assinatura' }));

    expect(
      await screen.findByRole('button', { name: 'Assinar: Mensal' }),
    ).toBeVisible();
  });

  it('takes who has no Khazin yet from the Khazin to the subscription', async () => {
    guide.status = {
      allowed: false,
      consented: false,
      waiting: 0,
      requested: false,
      resetsOn: null,
    };
    show();

    fireEvent.click(
      await screen.findByRole('button', { name: 'Falar com o Khazin' }),
    );

    expect(
      await screen.findByRole('button', { name: 'Assinar: Anual' }),
    ).toBeVisible();
  });

  it('opens the subscription to who comes back from a paid checkout', async () => {
    show({}, '/?assinatura=paga');

    expect(
      await screen.findByText(
        'Pagamento recebido. Seu plano muda em instantes.',
      ),
    ).toBeVisible();
  });
});
