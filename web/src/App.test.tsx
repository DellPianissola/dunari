import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { setAccessToken } from '@dunari/core/api/client';
import { FEED, PAUL, REJECTED, SIGNED_IN, SOLO } from '../testing/fixtures';
import { NO_NETWORK, renderUi, type Routes, serve } from '../testing/render';
import { App } from './App';
import { SESSION_HINT } from './sessionHint';

const SIGNING_IN = {
  '/auth/refresh': REJECTED,
  '/auth/login': { status: 200, body: { accessToken: 'a', user: PAUL } },
  '/spaces': { status: 200, body: [SOLO] },
  '/spaces/s1/changes': { status: 200, body: FEED },
};

async function signIn(password = 'dunas2026') {
  fireEvent.change(await screen.findByLabelText('E-mail'), {
    target: { value: PAUL.email },
  });
  fireEvent.change(screen.getByLabelText('Senha'), {
    target: { value: password },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
}

const screenTitle = (name: string) =>
  screen.findByRole('heading', { level: 1, name });

describe('App', () => {
  beforeAll(() => import('./pages/app/AppShell'));

  beforeEach(() => {
    setAccessToken(null);
    window.history.replaceState(null, '', '/');
  });

  it('shows the sign-in form to someone without a session', async () => {
    serve({ '/auth/refresh': REJECTED });
    renderUi(<App />);

    expect(
      await screen.findByRole('heading', { name: 'Entrar' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Dunari')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeDisabled();
    expect(window.location.pathname).toBe('/entrar');
  });

  it('keeps the scene mounted when switching between sign-in and sign-up', async () => {
    serve({ '/auth/refresh': REJECTED });
    renderUi(<App />);

    const scene = (await screen.findByRole('banner')).parentElement;
    fireEvent.click(screen.getByRole('button', { name: 'Criar uma conta' }));

    expect(
      await screen.findByRole('heading', { name: 'Criar conta' }),
    ).toBeVisible();
    expect(screen.getByRole('banner').parentElement).toBe(scene);
    expect(window.location.pathname).toBe('/cadastro');
  });

  it('opens the month view for a session the cookie renews', async () => {
    serve(SIGNED_IN);
    renderUi(<App />);

    expect(await screenTitle('Visão mensal')).toBeInTheDocument();
    expect(screen.getByText('Minhas finanças')).toBeInTheDocument();
  });

  it('tells the landing whether there is a session to open', async () => {
    serve(SIGNED_IN);
    const { unmount } = renderUi(<App />);
    await screenTitle('Visão mensal');
    expect(window.localStorage.getItem(SESSION_HINT)).not.toBeNull();
    unmount();

    setAccessToken(null);
    serve({ '/auth/refresh': REJECTED });
    renderUi(<App />);
    await screen.findByRole('heading', { name: 'Entrar' });
    expect(window.localStorage.getItem(SESSION_HINT)).toBeNull();
  });

  it('signs in with the cookie session and never asks for the token in the body', async () => {
    const calls = serve(SIGNING_IN);
    renderUi(<App />);

    await signIn();

    await screenTitle('Visão mensal');
    expect(calls.find((call) => call.url === '/auth/login')?.body).toEqual({
      email: PAUL.email,
      password: 'dunas2026',
      session: 'cookie',
    });
  });

  it('returns to the deep link after sign-in, without a sign-in entry behind it', async () => {
    window.history.replaceState(null, '', '/ano');
    const entries = window.history.length;
    serve(SIGNING_IN);
    renderUi(<App />);

    await signIn();

    await screenTitle('Visão anual');
    expect(window.location.pathname).toBe('/ano');
    expect(window.history.length).toBe(entries);
  });

  it('carries the code of an invite link through sign-in to the way in', async () => {
    window.history.replaceState(null, '', '/convite#codigo=K7MQ2XHB');
    serve(SIGNING_IN);
    renderUi(<App />);

    await signIn();

    expect(await screen.findByLabelText('Código')).toHaveValue('K7MQ-2XHB');
    expect(window.location.pathname).toBe('/');
    expect(window.location.hash).toBe('');
  });

  it('keeps a deep link the cookie session can open', async () => {
    window.history.replaceState(null, '', '/lancamentos');
    serve(SIGNED_IN);
    renderUi(<App />);

    await screenTitle('Lançamentos');
    expect(window.location.pathname).toBe('/lancamentos');
  });

  it.each(['/xyz', '/entrar', '/cadastro'])(
    'sends a signed-in person from %s to the month view',
    async (path) => {
      window.history.replaceState(null, '', path);
      serve(SIGNED_IN);
      renderUi(<App />);

      await screenTitle('Visão mensal');
      expect(window.location.pathname).toBe('/');
    },
  );

  it('drops the trailing slash of a screen path', async () => {
    window.history.replaceState(null, '', '/ano/');
    serve(SIGNED_IN);
    renderUi(<App />);

    await screenTitle('Visão anual');
    expect(window.location.pathname).toBe('/ano');
  });

  it('leaves the sign-in address under the form after signing out', async () => {
    window.history.replaceState(null, '', '/ano');
    serve({ ...SIGNED_IN, '/auth/logout': { status: 204 } });
    renderUi(<App />);
    await screenTitle('Visão anual');

    fireEvent.click(
      screen.getByRole('button', { name: 'Minhas finanças, Paul Atreides' }),
    );
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Sair' }));

    expect(
      await screen.findByRole('heading', { name: 'Entrar' }),
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe('/entrar');
  });

  it('shows the message the API wrote when the password is wrong', async () => {
    serve({
      '/auth/refresh': REJECTED,
      '/auth/login': {
        status: 401,
        body: { message: 'E-mail ou senha incorretos.' },
      },
    });
    renderUi(<App />);

    await signIn('errada123');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'E-mail ou senha incorretos.',
    );
  });

  it('tries again when the server could not be reached', async () => {
    const routes: Routes = {
      '/auth/refresh': NO_NETWORK,
      '/auth/me': NO_NETWORK,
    };
    serve(routes);
    renderUi(<App />);

    expect(
      await screen.findByRole('heading', { name: 'Sem conexão' }),
    ).toBeInTheDocument();

    Object.assign(routes, SIGNED_IN);
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(await screenTitle('Visão mensal')).toBeInTheDocument();
  });

  it('offers a retry, not an empty month, when the first load fails', async () => {
    const routes: Routes = {
      ...SIGNED_IN,
      '/spaces/s1/changes': { status: 500, body: { message: 'x' } },
    };
    serve(routes);
    renderUi(<App />);

    expect(
      await screen.findByRole('heading', {
        name: 'Não foi possível carregar seus dados.',
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Visão mensal')).toBeNull();

    Object.assign(routes, SIGNED_IN);
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(await screenTitle('Visão mensal')).toBeInTheDocument();
  });

  it('says the first load failed for lack of connection', async () => {
    serve({ ...SIGNED_IN, '/spaces/s1/changes': NO_NETWORK });
    renderUi(<App />);

    expect(
      await screen.findByText(
        'Sem conexão. Não foi possível carregar seus dados.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Tentar de novo' }),
    ).toBeInTheDocument();
  });

  it('switches to the dark theme', async () => {
    serve({ '/auth/refresh': REJECTED });
    renderUi(<App />);

    fireEvent.click(await screen.findByRole('radio', { name: 'Escuro' }));

    await waitFor(() =>
      expect(document.documentElement).toHaveAttribute(
        'data-mantine-color-scheme',
        'dark',
      ),
    );
  });
});
