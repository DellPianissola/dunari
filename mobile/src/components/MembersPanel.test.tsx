import { useState } from 'react';
import { Share } from 'react-native';
import { fireEvent, screen } from '@testing-library/react-native';
import { ApiError } from '@dunari/core/api/client';
import {
  deleteSpace,
  createInvite,
  endMembership,
  listInvites,
  redeemInvite,
  revokeInvite,
  type SpaceView,
  transferOwnership,
} from '@dunari/core/api/spaces';
import { useAuth } from '@dunari/core/auth/AuthContext';
import { MEMBER_LIMITS } from '@dunari/core/lib/limits';
import { useSpace, useSpaces } from '@dunari/core/sync/SpaceContext';
import { authValue, USER } from '../../testing/auth';
import { renderScreen } from '../../testing/render';
import { SPACE, spacesValue, spaceValue } from '../../testing/space';
import {
  Members,
  MembersInfo,
  type MembersView,
  membersTitle,
} from './MembersPanel';
import { Sheet } from './Sheet';

jest.mock('@dunari/core/auth/AuthContext', () => ({
  useAuth: jest.fn(),
}));
jest.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: jest.fn(),
  useSpaces: jest.fn(),
}));
jest.mock('@dunari/core/api/spaces', () => ({
  createInvite: jest.fn(),
  deleteSpace: jest.fn(),
  endMembership: jest.fn(),
  listInvites: jest.fn(),
  redeemInvite: jest.fn(),
  revokeInvite: jest.fn(),
  transferOwnership: jest.fn(),
}));

const AS_MEMBER: SpaceView = { ...SPACE, role: 'MEMBER' };
const OTHER: SpaceView = { ...SPACE, id: 'space-2', name: 'Casa da praia' };
const INVITE = { id: 'invite-1', expiresAt: '2026-12-28T12:00:00.000Z' };
const CREATED = {
  id: 'invite-2',
  code: 'K7MQ2XHB',
  expiresAt: '2026-12-29T12:00:00.000Z',
};
const onClose = jest.fn();

function Panel({ start }: { start: MembersView }) {
  const [view, setView] = useState(start);
  return (
    <Sheet
      visible
      title={membersTitle(view)}
      aside={<MembersInfo view={view} />}
      onClose={onClose}
    >
      <Members view={view} onView={setView} onClose={onClose} />
    </Sheet>
  );
}

const button = (name: string) => screen.getByRole('button', { name });
const noButton = (name: string) => screen.queryByRole('button', { name });

interface Scene {
  current?: SpaceView;
  spaces?: SpaceView[];
  userId?: string;
  pending?: number;
}

const open = async (
  start: MembersView,
  {
    current = SPACE,
    spaces = [current],
    userId = 'ana',
    pending = 0,
  }: Scene = {},
) => {
  const space = spaceValue({ pending });
  const all = spacesValue({ current, spaces });
  jest.mocked(useSpace).mockReturnValue(space);
  jest.mocked(useSpaces).mockReturnValue(all);
  jest
    .mocked(useAuth)
    .mockReturnValue(
      authValue({ status: 'signedIn', user: { ...USER, id: userId } }),
    );
  await renderScreen(<Panel start={start} />);
  return { ...space, ...all };
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(listInvites).mockResolvedValue([INVITE]);
  jest.mocked(createInvite).mockResolvedValue(CREATED);
  jest.mocked(revokeInvite).mockResolvedValue(undefined);
  jest.mocked(endMembership).mockResolvedValue(undefined);
  jest.mocked(transferOwnership).mockResolvedValue(SPACE);
  jest.mocked(redeemInvite).mockResolvedValue(OTHER);
});

describe('people', () => {
  it('lists who is in the space, the owner first', async () => {
    await open('people');

    expect(screen.getByText('Pessoas')).toBeOnTheScreen();
    expect(screen.getByText('Ana')).toBeOnTheScreen();
    expect(screen.getByText('Dono · você')).toBeOnTheScreen();
    expect(screen.getByText('Bia')).toBeOnTheScreen();
  });

  it('lets the owner manage the others and keeps the owner in', async () => {
    await open('people');

    expect(button('Remover do espaço: Bia')).toBeEnabled();
    expect(button('Passar a posse: Bia')).toBeEnabled();
    expect(noButton('Remover do espaço: Ana')).toBeNull();
    expect(noButton('Sair do espaço: Ana')).toBeNull();
    expect(button('Convidar alguém')).toBeOnTheScreen();
    expect(screen.getByText(/Passe a posse antes de sair/)).toBeOnTheScreen();
    expect(screen.queryByText(/Os lançamentos são do espaço/)).toBeNull();
    await fireEvent.press(button('Informação: Pessoas'));
    expect(screen.getByText(/Os lançamentos são do espaço/)).toBeOnTheScreen();
  });

  it('gives a member only the way out', async () => {
    await open('people', { current: AS_MEMBER, userId: 'bia' });

    expect(screen.getByText('você')).toBeOnTheScreen();
    expect(button('Sair do espaço: Bia')).toBeEnabled();
    expect(noButton('Remover do espaço: Ana')).toBeNull();
    expect(noButton('Passar a posse: Ana')).toBeNull();
    expect(noButton('Convidar alguém')).toBeNull();
  });

  it('removes a member only after a second tap', async () => {
    const { refreshSpaces } = await open('people');

    await fireEvent.press(button('Remover do espaço: Bia'));
    expect(endMembership).not.toHaveBeenCalled();
    expect(
      screen.getByText(/perde o acesso na hora. O que ela lançou continua/),
    ).toBeOnTheScreen();

    await fireEvent.press(button('Remover: Bia'));
    expect(endMembership).toHaveBeenCalledWith('space-1', 'bia');
    expect(
      await screen.findByRole('button', { name: 'Remover do espaço: Bia' }),
    ).toBeOnTheScreen();
    expect(refreshSpaces).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('hands the ownership over only after a second tap', async () => {
    const { refreshSpaces } = await open('people');

    await fireEvent.press(button('Passar a posse: Bia'));
    expect(transferOwnership).not.toHaveBeenCalled();
    expect(
      screen.getByText('Você deixa de ser o dono e continua no espaço.'),
    ).toBeOnTheScreen();

    await fireEvent.press(button('Passar a posse: Bia'));
    expect(transferOwnership).toHaveBeenCalledWith('space-1', 'bia');
    expect(await screen.findByText('Pessoas')).toBeOnTheScreen();
    expect(refreshSpaces).toHaveBeenCalledTimes(1);
  });

  it('leaves the space after a second tap and closes', async () => {
    const { refreshSpaces } = await open('people', {
      current: AS_MEMBER,
      userId: 'bia',
    });

    await fireEvent.press(button('Sair do espaço: Bia'));
    expect(endMembership).not.toHaveBeenCalled();
    expect(screen.getByText(/inclusive ao que lançou/)).toBeOnTheScreen();

    await fireEvent.press(button('Sair: Bia'));
    expect(endMembership).toHaveBeenCalledWith('space-1', 'bia');
    expect(await screen.findByText('Pessoas')).toBeOnTheScreen();
    expect(refreshSpaces).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does not let a member leave with changes still to send', async () => {
    const { sync } = await open('people', {
      current: AS_MEMBER,
      userId: 'bia',
      pending: 2,
    });

    expect(sync).toHaveBeenCalled();
    expect(
      screen.getByText(
        'Há 2 mudanças não enviadas. Espere o envio para trocar, entrar ou sair de um espaço.',
      ),
    ).toBeOnTheScreen();
    expect(button('Sair do espaço: Bia')).toBeDisabled();
  });

  it('blocks the controls while asking and shows why it failed', async () => {
    let fail: (error: Error) => void = () => undefined;
    jest.mocked(endMembership).mockReturnValue(
      new Promise((_, reject) => {
        fail = reject;
      }),
    );
    const { refreshSpaces } = await open('people');

    await fireEvent.press(button('Remover do espaço: Bia'));
    await fireEvent.press(button('Remover: Bia'));
    expect(button('Remover: Bia')).toBeBusy();
    expect(button('Passar a posse: Bia')).toBeDisabled();

    fail(new ApiError(403, 'Só o dono remove alguém do espaço.'));
    expect(
      await screen.findByText('Só o dono remove alguém do espaço.'),
    ).toBeOnTheScreen();
    expect(button('Remover: Bia')).toBeEnabled();
    expect(refreshSpaces).not.toHaveBeenCalled();
  });
});

describe('invites', () => {
  it('lists the open invites when the panel opens', async () => {
    await open('people');
    await fireEvent.press(button('Convidar alguém'));

    expect(listInvites).toHaveBeenCalledWith('space-1');
    expect(await screen.findByText('Convites em aberto')).toBeOnTheScreen();
    expect(screen.getByText('Vale até 28/12/2026')).toBeOnTheScreen();
    await fireEvent.press(button('Informação: Convidar alguém'));
    expect(
      screen.getByText('O código vale por 7 dias e serve uma vez.'),
    ).toBeOnTheScreen();
  });

  it('creates an invite and shows its code once, ready to pass on', async () => {
    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    await open('invite');
    await screen.findByText('Convites em aberto');

    await fireEvent.press(button('Gerar código'));
    expect(createInvite).toHaveBeenCalledWith('space-1');
    const code = await screen.findByText('K7MQ-2XHB');
    expect(code.props.selectable).toBe(true);
    expect(
      screen.getByText('Anote agora: o código não aparece de novo.'),
    ).toBeOnTheScreen();
    expect(screen.getByText('Vale até 29/12/2026')).toBeOnTheScreen();

    await fireEvent.press(button('Compartilhar código'));
    expect(share).toHaveBeenCalledWith({ message: 'K7MQ-2XHB' });
  });

  it('cancels an invite', async () => {
    await open('invite');

    await fireEvent.press(
      await screen.findByRole('button', {
        name: 'Cancelar convite: Vale até 28/12/2026',
      }),
    );
    expect(revokeInvite).toHaveBeenCalledWith('space-1', 'invite-1');
    expect(
      await screen.findByRole('button', { name: 'Gerar código' }),
    ).toBeEnabled();
    expect(screen.queryByText('Vale até 28/12/2026')).toBeNull();
  });

  it('forgets the code of the invite that was cancelled', async () => {
    jest.mocked(listInvites).mockResolvedValue([]);
    await open('invite');
    await fireEvent.press(
      await screen.findByRole('button', { name: 'Gerar código' }),
    );
    await screen.findByText('K7MQ-2XHB');

    await fireEvent.press(button('Cancelar convite: Vale até 29/12/2026'));
    expect(revokeInvite).toHaveBeenCalledWith('space-1', 'invite-2');
    expect(
      await screen.findByRole('button', { name: 'Gerar código' }),
    ).toBeEnabled();
    expect(screen.queryByText('K7MQ-2XHB')).toBeNull();
  });

  it('keeps working when the list does not load', async () => {
    jest
      .mocked(listInvites)
      .mockRejectedValue(new ApiError(0, 'Sem conexão com o servidor.'));
    await open('invite');

    expect(
      await screen.findByText('Sem conexão com o servidor.'),
    ).toBeOnTheScreen();
    expect(screen.queryByText('Convites em aberto')).toBeNull();
    expect(button('Gerar código')).toBeEnabled();
  });

  it('says the space is full in place of a new code', async () => {
    const members = Array.from({ length: MEMBER_LIMITS.maxActive }, (_, n) => ({
      userId: `user-${n}`,
      name: `Pessoa ${n}`,
      role: 'MEMBER' as const,
      active: true,
    }));
    await open('invite', { current: { ...SPACE, members } });

    expect(await screen.findByText(/que é o máximo/)).toBeOnTheScreen();
    expect(noButton('Gerar código')).toBeNull();
  });
});

describe('join', () => {
  it('names what is missing until the code is whole', async () => {
    await open('join');
    const field = screen.getByLabelText('Código');

    expect(field.props.autoCapitalize).toBe('characters');
    expect(field.props.autoCorrect).toBe(false);
    expect(button('Informe o código do convite')).toBeDisabled();

    await fireEvent.changeText(field, 'k7mq-2x');
    expect(button('Informe o código do convite')).toBeDisabled();
    expect(redeemInvite).not.toHaveBeenCalled();
  });

  it('redeems the code, opens the joined space and closes', async () => {
    const { switchSpace } = await open('join');

    await fireEvent.changeText(screen.getByLabelText('Código'), 'k7mq-2xhb');
    await fireEvent.press(button('Entrar no espaço'));

    expect(redeemInvite).toHaveBeenCalledWith('K7MQ2XHB');
    expect(
      await screen.findByRole('button', { name: 'Entrar no espaço' }),
    ).toBeEnabled();
    expect(switchSpace).toHaveBeenCalledWith('space-2');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows why the code was refused and stays open', async () => {
    jest
      .mocked(redeemInvite)
      .mockRejectedValue(new ApiError(404, 'Convite inválido ou vencido.'));
    const { switchSpace } = await open('join');

    await fireEvent.changeText(screen.getByLabelText('Código'), 'K7MQ2XHB');
    await fireEvent.press(button('Entrar no espaço'));

    expect(
      await screen.findByText('Convite inválido ou vencido.'),
    ).toBeOnTheScreen();
    expect(switchSpace).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('waits for the changes to be sent before changing space', async () => {
    await open('join', { pending: 1 });

    await fireEvent.changeText(screen.getByLabelText('Código'), 'K7MQ2XHB');
    expect(
      screen.getByText(
        'Há 1 mudança não enviada. Espere o envio para trocar, entrar ou sair de um espaço.',
      ),
    ).toBeOnTheScreen();
    expect(button('Entrar no espaço')).toBeDisabled();
  });
});

describe('spaces', () => {
  it('marks the open space and opens another', async () => {
    const { switchSpace } = await open('spaces', { spaces: [SPACE, OTHER] });

    expect(screen.getByText('Espaços')).toBeOnTheScreen();
    expect(screen.getByText('Nossas Finanças')).toBeOnTheScreen();
    expect(screen.getByText('aberto')).toBeOnTheScreen();
    expect(noButton('Abrir: Nossas Finanças')).toBeNull();

    await fireEvent.press(button('Abrir: Casa da praia'));
    expect(switchSpace).toHaveBeenCalledWith('space-2');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does not change space with changes still to send', async () => {
    const { sync } = await open('spaces', {
      spaces: [SPACE, OTHER],
      pending: 3,
    });

    expect(sync).toHaveBeenCalled();
    expect(
      screen.getByText(
        'Há 3 mudanças não enviadas. Espere o envio para trocar, entrar ou sair de um espaço.',
      ),
    ).toBeOnTheScreen();
    expect(button('Abrir: Casa da praia')).toBeDisabled();
  });
});

describe('deleting the space', () => {
  it('is offered only to the owner', async () => {
    await open('people', { current: AS_MEMBER, userId: 'bia' });
    expect(noButton('Excluir este espaço')).toBeNull();
  });

  it('needs the password and reads the spaces again', async () => {
    jest.mocked(deleteSpace).mockResolvedValue(undefined);
    const { refreshSpaces } = await open('people');

    await fireEvent.press(button('Excluir este espaço'));
    expect(button('Excluir espaço')).toBeDisabled();
    await fireEvent.changeText(
      screen.getByLabelText('Digite sua senha para confirmar'),
      'dunas2026',
    );
    await fireEvent.press(button('Excluir espaço'));

    expect(deleteSpace).toHaveBeenCalledWith(SPACE.id, 'dunas2026');
    expect(refreshSpaces).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
