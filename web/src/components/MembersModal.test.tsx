import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SpaceView } from '@dunari/contracts/spaces';
import { ApiError } from '@dunari/core/api/client';
import type { SpacesValue } from '@dunari/core/sync/SpaceContext';
import { PAUL, SHARED, SOLO, spaceValue } from '../../testing/fixtures';
import { renderReopening, renderUi } from '../../testing/render';
import { MembersModal } from './MembersModal';

const context = vi.hoisted(() => ({
  space: {} as never,
  spaces: {} as never,
  user: {} as never,
}));
const api = vi.hoisted(() => ({
  createInvite: vi.fn(),
  deleteSpace: vi.fn(),
  listInvites: vi.fn(),
  revokeInvite: vi.fn(),
  redeemInvite: vi.fn(),
  endMembership: vi.fn(),
  transferOwnership: vi.fn(),
}));
const notify = vi.hoisted(() => vi.fn());

vi.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: () => context.space,
  useSpaces: () => context.spaces,
}));
vi.mock('@dunari/core/auth/AuthContext', () => ({
  useAuth: () => ({ user: context.user }),
}));
vi.mock('@dunari/core/api/spaces', () => api);
vi.mock('../runtime', () => ({ webConfig: { notify } }));

const CHANI = {
  id: 'chani',
  name: 'Chani',
  email: 'chani@dunari.test',
  emailVerified: true,
  canImportSheets: false,
};
const AS_MEMBER: SpaceView = { ...SHARED, role: 'MEMBER' };
const OTHER: SpaceView = { ...SOLO, id: 's2', name: 'Casa de Arrakis' };
const INVITE = { id: 'i1', expiresAt: '2026-12-28T12:00:00.000Z' };
const REFUSED = new ApiError(409, 'Convite inválido ou vencido.');

interface Scene {
  current?: SpaceView;
  spaces?: SpaceView[];
  user?: typeof PAUL;
  pending?: number;
}

function open({
  current = SHARED,
  spaces = [current],
  user = PAUL,
  pending = 0,
}: Scene = {}) {
  const value: SpacesValue = {
    spaces,
    current,
    switchSpace: vi.fn(),
    refreshSpaces: vi.fn(),
  };
  const onClose = vi.fn();
  context.space = spaceValue({ space: current, pending }) as never;
  context.spaces = value as never;
  context.user = user as never;
  renderUi(<MembersModal opened onClose={onClose} />);
  return { ...value, onClose };
}

const button = (name: string) => screen.getByRole('button', { name });
const region = (name: string) => within(screen.getByRole('region', { name }));
const rows = (list: HTMLElement) =>
  within(list)
    .getAllByRole('listitem')
    .map((item) => [
      item.querySelector('strong')?.textContent,
      item.querySelector('small')?.textContent,
    ]);

describe('MembersModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.listInvites.mockResolvedValue([]);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('lists the active members with the owner first', () => {
    open();

    expect(rows(screen.getByRole('list', { name: 'Pessoas' }))).toEqual([
      ['Paul Atreides', 'Dono · você'],
      ['Chani', undefined],
    ]);
  });

  it('gives the owner the member controls and no way out', () => {
    open();

    expect(button('Passar a posse: Chani')).toBeVisible();
    expect(button('Remover do espaço: Chani')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Sair do espaço' })).toBeNull();
    expect(
      screen.getByText('Você é o dono. Passe a posse antes de sair.'),
    ).toBeVisible();
  });

  it('gives a plain member only the way out', () => {
    open({ current: AS_MEMBER, user: CHANI });

    expect(button('Sair do espaço')).toBeVisible();
    expect(screen.queryByRole('button', { name: /^Remover/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Passar/ })).toBeNull();
    expect(
      screen.queryByRole('region', { name: 'Convidar alguém' }),
    ).toBeNull();
    expect(api.listInvites).not.toHaveBeenCalled();
  });

  describe('deleting the space', () => {
    const typePassword = (value: string) =>
      fireEvent.change(
        screen.getByLabelText('Digite sua senha para confirmar'),
        { target: { value } },
      );

    it('is offered only to the owner', () => {
      open({ current: AS_MEMBER, user: CHANI });
      expect(
        screen.queryByRole('button', { name: 'Excluir este espaço' }),
      ).toBeNull();
    });

    it('says it is permanent and needs the password', async () => {
      api.deleteSpace.mockResolvedValue(undefined);
      const { refreshSpaces, onClose } = open();

      fireEvent.click(button('Excluir este espaço'));
      expect(
        screen.getByText('Não dá para desfazer nem recuperar depois.'),
      ).toBeVisible();
      expect(button('Excluir espaço')).toBeDisabled();

      typePassword('dunas2026');
      fireEvent.click(button('Excluir espaço'));
      await waitFor(() => expect(refreshSpaces).toHaveBeenCalled());
      expect(api.deleteSpace).toHaveBeenCalledWith(SHARED.id, 'dunas2026');
      expect(onClose).toHaveBeenCalled();
    });

    it('stays open with the reason when it is refused', async () => {
      api.deleteSpace.mockRejectedValue(new ApiError(403, 'Senha incorreta.'));
      const { onClose } = open();

      fireEvent.click(button('Excluir este espaço'));
      typePassword('errada');
      fireEvent.click(button('Excluir espaço'));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Senha incorreta.',
      );
      expect(onClose).not.toHaveBeenCalled();
    });
  });

  it('removes a member only after the confirmation', async () => {
    api.endMembership.mockResolvedValue(undefined);
    const { refreshSpaces, onClose } = open();

    fireEvent.click(button('Remover do espaço: Chani'));
    expect(
      screen.getByText(
        'A pessoa perde o acesso na hora. O que ela lançou continua no espaço.',
      ),
    ).toBeVisible();
    expect(api.endMembership).not.toHaveBeenCalled();

    fireEvent.click(button('Remover'));

    await waitFor(() => expect(refreshSpaces).toHaveBeenCalledTimes(1));
    expect(api.endMembership).toHaveBeenCalledWith('s1', 'chani');
    expect(screen.getByRole('list', { name: 'Pessoas' })).toBeVisible();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('says the title once and turns to a new step', () => {
    open();
    expect(screen.getAllByText('Pessoas')).toHaveLength(1);
    const step = () => document.querySelector('.dunari-modal-step');
    const list = step();

    fireEvent.click(button('Remover do espaço: Chani'));
    expect(step()).not.toBe(list);
  });

  it('opens on the people again after closing on a removal', async () => {
    context.space = spaceValue({ space: SHARED }) as never;
    context.spaces = { spaces: [SHARED], current: SHARED } as never;
    context.user = PAUL as never;
    const reopen = renderReopening((state) => <MembersModal {...state} />);
    fireEvent.click(button('Remover do espaço: Chani'));
    expect(screen.queryByRole('list', { name: 'Pessoas' })).toBeNull();

    await reopen();
    expect(screen.getByRole('list', { name: 'Pessoas' })).toBeVisible();
  });

  it('gives up a removal on cancel', () => {
    open();

    fireEvent.click(button('Remover do espaço: Chani'));
    fireEvent.click(button('Cancelar'));

    expect(api.endMembership).not.toHaveBeenCalled();
    expect(screen.getByRole('list', { name: 'Pessoas' })).toBeVisible();
  });

  it('passes the ownership after the confirmation', async () => {
    api.transferOwnership.mockResolvedValue(AS_MEMBER);
    const { refreshSpaces } = open();

    fireEvent.click(button('Passar a posse: Chani'));
    expect(
      screen.getByText('Você deixa de ser o dono e continua no espaço.'),
    ).toBeVisible();

    fireEvent.click(button('Passar a posse'));

    await waitFor(() => expect(refreshSpaces).toHaveBeenCalledTimes(1));
    expect(api.transferOwnership).toHaveBeenCalledWith('s1', 'chani');
    expect(api.endMembership).not.toHaveBeenCalled();
  });

  it('leaves the space after the confirmation and closes', async () => {
    api.endMembership.mockResolvedValue(undefined);
    const { refreshSpaces, onClose } = open({
      current: AS_MEMBER,
      user: CHANI,
    });

    fireEvent.click(button('Sair do espaço'));
    expect(
      screen.getByText(
        'Você perde o acesso na hora, inclusive ao que lançou. Os dados ficam no espaço.',
      ),
    ).toBeVisible();

    fireEvent.click(button('Sair'));

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(api.endMembership).toHaveBeenCalledWith('s1', 'chani');
    expect(refreshSpaces).toHaveBeenCalledTimes(1);
  });

  it('shows why a membership change was refused and stays put', async () => {
    api.endMembership.mockRejectedValue(REFUSED);
    const { refreshSpaces } = open();

    fireEvent.click(button('Remover do espaço: Chani'));
    fireEvent.click(button('Remover'));

    expect(await screen.findByRole('alert')).toHaveTextContent(REFUSED.message);
    expect(refreshSpaces).not.toHaveBeenCalled();
    expect(button('Remover')).toBeEnabled();
  });

  it('lists the open invites and cancels one', async () => {
    api.listInvites.mockResolvedValue([INVITE]);
    api.revokeInvite.mockResolvedValue(undefined);
    open();

    expect(api.listInvites).toHaveBeenCalledWith('s1');
    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Cancelar convite: Vale até 28/12/2026',
      }),
    );

    await waitFor(() =>
      expect(
        screen.queryByRole('list', { name: 'Convites em aberto' }),
      ).toBeNull(),
    );
    expect(api.revokeInvite).toHaveBeenCalledWith('s1', 'i1');
  });

  it('keeps working when the invites fail to load', async () => {
    api.listInvites.mockRejectedValue(new ApiError(500, 'Tente de novo.'));
    open();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Tente de novo.',
    );
    expect(button('Gerar código')).toBeEnabled();
    expect(screen.getByRole('list', { name: 'Pessoas' })).toBeVisible();
  });

  it('shows a new code once, written in groups, and copies it', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    api.createInvite.mockResolvedValue({ ...INVITE, code: 'K7MQ2XHB' });
    open();

    fireEvent.click(button('Gerar código'));

    expect(await screen.findByText('K7MQ-2XHB')).toBeVisible();
    expect(api.createInvite).toHaveBeenCalledWith('s1');
    expect(
      screen.getByText('Anote agora: o código não aparece de novo.'),
    ).toBeVisible();
    expect(
      within(
        screen.getByRole('list', { name: 'Convites em aberto' }),
      ).getByText('Vale até 28/12/2026'),
    ).toBeVisible();

    fireEvent.click(button('Copiar código'));

    expect(await screen.findByText('Código copiado')).toBeVisible();
    expect(writeText).toHaveBeenCalledWith('K7MQ-2XHB');
  });

  it('offers no copy where the browser has no clipboard', async () => {
    vi.stubGlobal('navigator', {});
    api.createInvite.mockResolvedValue({ ...INVITE, code: 'K7MQ2XHB' });
    open();

    fireEvent.click(button('Gerar código'));

    expect(await screen.findByText('K7MQ-2XHB')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Copiar código' })).toBeNull();
  });

  it('says the space is full instead of inviting', () => {
    const members = Array.from({ length: 10 }, (_, index) => ({
      userId: index === 0 ? 'paul' : `m${index}`,
      name: `Pessoa ${index}`,
      role: index === 0 ? ('OWNER' as const) : ('MEMBER' as const),
      active: true,
    }));
    open({ current: { ...SHARED, members } });

    expect(
      screen.getByText('O espaço já tem 10 pessoas, que é o máximo.'),
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Gerar código' })).toBeNull();
  });

  it('names what the code lacks, then joins and opens the space', async () => {
    api.redeemInvite.mockResolvedValue(OTHER);
    const { switchSpace, onClose } = open({ current: SOLO });

    expect(button('Informe o código do convite')).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Código'), {
      target: { value: ' k7mq-2xhb ' },
    });
    fireEvent.click(button('Entrar no espaço'));

    await waitFor(() => expect(switchSpace).toHaveBeenCalledWith('s2'));
    expect(api.redeemInvite).toHaveBeenCalledWith('K7MQ2XHB');
    expect(notify).toHaveBeenCalledWith(
      'Você entrou no espaço',
      'Casa de Arrakis',
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows why the code was refused', async () => {
    api.redeemInvite.mockRejectedValue(REFUSED);
    const { switchSpace, onClose } = open({ current: SOLO });

    fireEvent.change(screen.getByLabelText('Código'), {
      target: { value: 'K7MQ2XHB' },
    });
    fireEvent.click(button('Entrar no espaço'));

    expect(
      await region('Entrar com um convite').findByRole('alert'),
    ).toHaveTextContent(REFUSED.message);
    expect(switchSpace).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('hides the spaces while there is only one', () => {
    open();

    expect(screen.queryByRole('region', { name: 'Espaços' })).toBeNull();
  });

  it('marks the open space and opens another', () => {
    const { switchSpace, onClose } = open({
      current: SOLO,
      spaces: [SOLO, OTHER],
    });

    expect(rows(region('Espaços').getByRole('list'))).toEqual([
      ['Minhas finanças', 'aberto'],
      ['Casa de Arrakis', undefined],
    ]);

    fireEvent.click(button('Abrir: Casa de Arrakis'));

    expect(switchSpace).toHaveBeenCalledWith('s2');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('holds whatever leaves the space while changes are unsent', () => {
    const { switchSpace } = open({
      current: AS_MEMBER,
      user: CHANI,
      spaces: [AS_MEMBER, OTHER],
      pending: 2,
    });

    expect(screen.getByRole('status')).toHaveTextContent(
      'Há 2 mudanças não enviadas. Espere o envio para trocar, entrar ou sair de um espaço.',
    );
    expect(button('Sair do espaço')).toBeDisabled();
    expect(button('Abrir: Casa de Arrakis')).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Código'), {
      target: { value: 'K7MQ2XHB' },
    });
    expect(button('Entrar no espaço')).toBeDisabled();
    expect(switchSpace).not.toHaveBeenCalled();
  });
});
