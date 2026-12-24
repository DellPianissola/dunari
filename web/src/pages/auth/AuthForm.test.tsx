import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { setAccessToken } from '@dunari/core/api/client';
import { FEED, PAUL, REJECTED, SOLO } from '../../../testing/fixtures';
import {
  NO_NETWORK,
  renderUi,
  type Routes,
  serve,
} from '../../../testing/render';
import { App } from '../../App';

const CREATED = { status: 201, body: PAUL };

async function fill(password = 'dunas2026') {
  fireEvent.change(await screen.findByLabelText('Nome'), {
    target: { value: PAUL.name },
  });
  fireEvent.change(screen.getByLabelText('E-mail'), {
    target: { value: PAUL.email },
  });
  fireEvent.change(screen.getByLabelText('Senha'), {
    target: { value: password },
  });
}

function open(routes: Routes) {
  const calls = serve({ '/auth/refresh': REJECTED, ...routes });
  renderUi(<App />);
  return calls;
}

const submit = () => screen.getByRole('button', { name: 'Criar conta' });

describe('AuthForm', () => {
  beforeEach(() => {
    setAccessToken(null);
    window.history.replaceState(null, '', '/cadastro');
  });

  it('ticks each password rule as it is met', async () => {
    open({});

    await fill('dunas');

    expect(submit()).toBeDisabled();
    expect(screen.getByText('8 caracteres ou mais')).not.toHaveAttribute(
      'data-met',
    );
    expect(screen.getByText('Uma letra')).toHaveAttribute('data-met');
    expect(screen.getByText('Um número')).not.toHaveAttribute('data-met');

    await fill('dunas2026');
    expect(screen.getByText('8 caracteres ou mais')).toHaveAttribute(
      'data-met',
    );
    expect(screen.getByText('Um número')).toHaveAttribute('data-met');
    expect(submit()).toBeEnabled();
  });

  it('creates the account and opens the app', async () => {
    const calls = open({
      '/auth/register': CREATED,
      '/auth/login': { status: 200, body: { accessToken: 'a', user: PAUL } },
      '/spaces': { status: 200, body: [SOLO] },
      '/spaces/s1/changes': { status: 200, body: FEED },
    });

    await fill();
    fireEvent.click(submit());

    await screen.findByRole('heading', { level: 1, name: 'Visão mensal' });
    expect(window.location.pathname).toBe('/');
    expect(calls.find((call) => call.url === '/auth/register')?.body).toEqual({
      name: PAUL.name,
      email: PAUL.email,
      password: 'dunas2026',
    });
  });

  it('shows what the API refused', async () => {
    open({
      '/auth/register': {
        status: 409,
        body: { message: 'Este e-mail já tem conta.' },
      },
    });

    await fill();
    fireEvent.click(submit());

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Este e-mail já tem conta.',
    );
    expect(window.location.pathname).toBe('/cadastro');
  });

  it('sends to sign-in, with a notice shown once, when the session did not open', async () => {
    open({ '/auth/register': CREATED, '/auth/login': NO_NETWORK });

    await fill();
    fireEvent.click(submit());

    expect(
      await screen.findByText('Conta criada. Entre com seu e-mail e senha.'),
    ).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Entrar' })).toBeVisible();
    expect(window.location.pathname).toBe('/entrar');
    expect(window.history.state).not.toHaveProperty('passwordReset');
    expect(window.history.state.from).toBeUndefined();

    fireEvent.change(screen.getByLabelText('E-mail'), {
      target: { value: PAUL.email },
    });
    fireEvent.change(screen.getByLabelText('Senha'), {
      target: { value: 'dunas2026' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Sem conexão com o servidor. Tente de novo.',
    );
    await waitFor(() =>
      expect(
        screen.queryByText('Conta criada. Entre com seu e-mail e senha.'),
      ).toBeNull(),
    );
  });

  it('keeps what was typed and shuts the extra fields when switching to sign-in', async () => {
    open({});

    await fill();
    fireEvent.click(screen.getByRole('button', { name: 'Já tenho conta' }));

    expect(screen.getByLabelText('E-mail')).toHaveValue(PAUL.email);
    expect(screen.getByLabelText('Senha')).toHaveValue('dunas2026');
    expect(screen.getByLabelText('Nome').closest('[inert]')).not.toBeNull();
    expect(
      screen.getByText('8 caracteres ou mais').closest('[inert]'),
    ).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeEnabled();
  });

  it('opens the extra fields when switching to sign-up', async () => {
    window.history.replaceState(null, '', '/entrar');
    open({});

    fireEvent.click(
      await screen.findByRole('button', { name: 'Criar uma conta' }),
    );

    expect(screen.getByLabelText('Nome').closest('[inert]')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Criar conta' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Criar conta' })).toBeDisabled();
  });

  it('goes back to sign-in', async () => {
    open({});

    fireEvent.click(
      await screen.findByRole('button', { name: 'Já tenho conta' }),
    );

    expect(screen.getByRole('heading', { name: 'Entrar' })).toBeVisible();
    expect(window.location.pathname).toBe('/entrar');
  });
});
