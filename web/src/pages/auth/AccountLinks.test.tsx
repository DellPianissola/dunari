import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { setAccessToken } from '@dunari/core/api/client';
import { PAUL, REJECTED, SIGNED_IN } from '../../../testing/fixtures';
import { renderUi, type Routes, serve } from '../../../testing/render';
import { App } from '../../App';

const UNCONFIRMED = { ...PAUL, emailVerified: false };
const INVALID = {
  status: 400,
  body: { message: 'Link inválido ou vencido. Peça um novo.' },
};
const SIGNED_OUT = { '/auth/refresh': REJECTED };

function open(path: string, routes: Routes) {
  window.history.replaceState(null, '', path);
  const calls = serve(routes);
  renderUi(<App />);
  return calls;
}

const sent = (calls: ReturnType<typeof serve>, url: string) =>
  calls.filter((call) => call.url === url);

function type(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe('e-mail confirmation link', () => {
  beforeEach(() => setAccessToken(null));

  it('confirms once without a session and takes the token out of the address', async () => {
    const calls = open('/confirmar-email#token=tok', {
      ...SIGNED_OUT,
      '/auth/email/confirm': { status: 204 },
    });

    expect(await screen.findByText('E-mail confirmado.')).toBeVisible();
    expect(sent(calls, '/auth/email/confirm')).toEqual([
      { url: '/auth/email/confirm', method: 'POST', body: { token: 'tok' } },
    ]);
    expect(window.location.pathname).toBe('/confirmar-email');
    expect(window.location.href).not.toContain('tok');

    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(
      await screen.findByRole('heading', { name: 'Entrar' }),
    ).toBeVisible();
  });

  it('drops the reminder of a signed-in account once it confirms', async () => {
    const routes: Routes = {
      ...SIGNED_IN,
      '/auth/me': { status: 200, body: UNCONFIRMED },
      '/auth/email/confirm': { status: 204 },
    };
    const calls = open('/confirmar-email#token=tok', routes);
    Object.assign(routes, { '/auth/me': { status: 200, body: PAUL } });

    expect(await screen.findByText('E-mail confirmado.')).toBeVisible();
    await waitFor(() => expect(sent(calls, '/auth/me')).toHaveLength(2));
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));

    await screen.findByRole('heading', { level: 1, name: 'Visão mensal' });
    expect(
      screen.queryByText('Confirme seu e-mail pelo link que enviamos.'),
    ).toBeNull();
    expect(sent(calls, '/auth/email/confirm')).toHaveLength(1);
  });

  it('offers a new link when the server refuses this one', async () => {
    const calls = open('/confirmar-email#token=old', {
      ...SIGNED_OUT,
      '/auth/email/confirm': INVALID,
      '/auth/email/resend': { status: 202 },
    });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Link inválido ou vencido. Peça um novo.',
    );
    type('E-mail', ` ${PAUL.email} `);
    fireEvent.click(screen.getByRole('button', { name: 'Reenviar e-mail' }));

    expect(
      await screen.findByText(
        'Se o endereço estiver certo, o e-mail chega em instantes.',
      ),
    ).toBeVisible();
    expect(sent(calls, '/auth/email/resend')[0].body).toEqual({
      email: PAUL.email,
    });
  });

  it('asks nothing of the server when the link has no token', async () => {
    const calls = open('/confirmar-email', {
      ...SIGNED_IN,
      '/auth/me': { status: 200, body: UNCONFIRMED },
    });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Link inválido ou vencido. Peça um novo.',
    );
    expect(screen.getByLabelText('E-mail')).toHaveValue(PAUL.email);
    expect(sent(calls, '/auth/email/confirm')).toEqual([]);
  });
});

describe('password reset link', () => {
  beforeEach(() => setAccessToken(null));

  it('saves a password that meets the policy and sends to the sign-in', async () => {
    const calls = open('/redefinir-senha#token=tok', {
      ...SIGNED_OUT,
      '/auth/password/reset': { status: 204 },
    });

    const save = await screen.findByRole('button', { name: 'Salvar senha' });
    expect(window.location.href).not.toContain('tok');
    type('Nova senha', 'dunas');
    expect(save).toBeDisabled();
    expect(screen.getByText('Um número')).not.toHaveAttribute('data-met');

    type('Nova senha', 'dunas2026');
    fireEvent.click(save);

    expect(
      await screen.findByText('Senha alterada. Entre com a nova senha.'),
    ).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Entrar' })).toBeVisible();
    expect(window.location.pathname).toBe('/entrar');
    expect(sent(calls, '/auth/password/reset')[0].body).toEqual({
      token: 'tok',
      password: 'dunas2026',
    });
  });

  it('ends the session of this browser after the reset', async () => {
    const calls = open('/redefinir-senha#token=tok', {
      ...SIGNED_IN,
      '/auth/password/reset': { status: 204 },
      '/auth/logout': { status: 204 },
    });

    await screen.findByRole('button', { name: 'Salvar senha' });
    type('Nova senha', 'dunas2026');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar senha' }));

    expect(
      await screen.findByText('Senha alterada. Entre com a nova senha.'),
    ).toBeVisible();
    expect(sent(calls, '/auth/logout')).toHaveLength(1);
    expect(window.location.pathname).toBe('/entrar');
  });

  it('shows why the server refused and how to ask for another link', async () => {
    open('/redefinir-senha#token=old', {
      ...SIGNED_OUT,
      '/auth/password/reset': INVALID,
    });

    await screen.findByRole('button', { name: 'Salvar senha' });
    type('Nova senha', 'dunas2026');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar senha' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Link inválido ou vencido. Peça um novo.',
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Esqueci minha senha' }),
    );
    expect(
      await screen.findByRole('heading', { name: 'Recuperar senha' }),
    ).toBeVisible();
  });

  it('refuses a link without a token before asking for a password', async () => {
    open('/redefinir-senha', SIGNED_OUT);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Link inválido ou vencido. Peça um novo.',
    );
    expect(screen.queryByLabelText('Nova senha')).toBeNull();
  });
});

describe('password recovery', () => {
  beforeEach(() => setAccessToken(null));

  it('answers the same whether or not the e-mail has an account', async () => {
    const calls = open('/entrar', {
      ...SIGNED_OUT,
      '/auth/password/forgot': { status: 202 },
    });

    fireEvent.click(
      await screen.findByRole('button', { name: 'Esqueci minha senha' }),
    );
    expect(window.location.pathname).toBe('/recuperar-senha');
    const submit = screen.getByRole('button', { name: 'Enviar link' });
    expect(submit).toBeDisabled();

    type('E-mail', PAUL.email);
    fireEvent.click(submit);

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Se houver uma conta com este e-mail, o link chega em instantes.',
    );
    expect(sent(calls, '/auth/password/forgot')[0].body).toEqual({
      email: PAUL.email,
    });
    expect(screen.queryByLabelText('E-mail')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Voltar para entrar' }));
    expect(
      await screen.findByRole('heading', { name: 'Entrar' }),
    ).toBeVisible();
    expect(
      screen.queryByText('Senha alterada. Entre com a nova senha.'),
    ).toBeNull();
  });

  it('shows the limit of attempts', async () => {
    open('/recuperar-senha', {
      ...SIGNED_OUT,
      '/auth/password/forgot': {
        status: 429,
        body: { message: 'Muitas tentativas. Aguarde e tente de novo.' },
      },
    });

    const submit = await screen.findByRole('button', { name: 'Enviar link' });
    type('E-mail', PAUL.email);
    fireEvent.click(submit);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Muitas tentativas. Aguarde e tente de novo.',
    );
  });

  it('does not offer the recovery on the sign-up', async () => {
    open('/cadastro', SIGNED_OUT);

    await screen.findByRole('heading', { name: 'Criar conta' });
    expect(
      screen.queryByRole('button', { name: 'Esqueci minha senha' }),
    ).toBeNull();
  });
});
