import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PAUL } from '../../../testing/fixtures';
import { renderUi, serve } from '../../../testing/render';
import { EmailNag } from './EmailNag';

const user = vi.hoisted(() => ({ current: {} as never }));

vi.mock('@dunari/core/auth/AuthContext', () => ({
  useAuth: () => ({ user: user.current }),
}));

function show(emailVerified: boolean) {
  user.current = { ...PAUL, emailVerified } as never;
  return renderUi(<EmailNag />);
}

describe('EmailNag', () => {
  beforeEach(() => vi.clearAllMocks());

  it('says nothing to a confirmed account', () => {
    show(true);

    expect(screen.queryByRole('status')).toBeNull();
  });

  it('resends the e-mail and answers without saying whether it exists', async () => {
    const calls = serve({ '/auth/email/resend': { status: 202 } });
    show(false);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Confirme seu e-mail pelo link que enviamos.',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Reenviar e-mail' }));

    expect(
      await screen.findByText(
        'Se o endereço estiver certo, o e-mail chega em instantes.',
      ),
    ).toBeVisible();
    expect(calls).toEqual([
      {
        url: '/auth/email/resend',
        method: 'POST',
        body: { email: PAUL.email },
      },
    ]);
    expect(
      screen.queryByRole('button', { name: 'Reenviar e-mail' }),
    ).toBeNull();
  });

  it('shows why the resend failed and keeps the button', async () => {
    serve({
      '/auth/email/resend': {
        status: 429,
        body: { message: 'Muitas tentativas. Aguarde e tente de novo.' },
      },
    });
    show(false);

    fireEvent.click(screen.getByRole('button', { name: 'Reenviar e-mail' }));

    expect(
      await screen.findByText('Muitas tentativas. Aguarde e tente de novo.'),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Reenviar e-mail' }),
    ).toBeEnabled();
  });

  it('goes away when closed', async () => {
    show(false);

    fireEvent.click(screen.getByRole('button', { name: 'Fechar aviso' }));

    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
  });
});
