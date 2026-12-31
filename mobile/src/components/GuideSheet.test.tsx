import { fireEvent, screen } from '@testing-library/react-native';
import type { SubscriptionView } from '@dunari/core/api/subscription';
import { useAuth } from '@dunari/core/auth/AuthContext';
import type { Proposal } from '@dunari/core/lib/assistantProposal';
import type { Assistant, ChatItem } from '@dunari/core/sync/useAssistant';
import { ALLOWED, assistantValue } from '../../testing/assistant';
import { authValue, USER } from '../../testing/auth';
import { renderScreen } from '../../testing/render';
import { GuideSheet } from './GuideSheet';

jest.mock('@dunari/core/auth/AuthContext', () => ({
  useAuth: jest.fn(),
}));
const FREE = { plan: 'FREE', endsAt: null, renews: false, courtesy: false };
const LOCKED = { ...ALLOWED, allowed: false };

const button = (name: string) => screen.getByRole('button', { name });

const PROPOSAL: Proposal = {
  summary: 'Criar 1',
  lines: [
    {
      action: 'create',
      type: 'goal',
      title: 'Reserva',
      detail: 'R$ 500,00 todo mês',
    },
  ],
  drafts: [],
};

const proposed = (patch: Partial<ChatItem> = {}): ChatItem =>
  ({
    kind: 'proposal',
    id: 3,
    proposal: PROPOSAL,
    input: {},
    state: 'pending',
    undo: [],
    ...patch,
  }) as ChatItem;

const open = async (patch: Partial<Assistant> = {}, plan: object = {}) => {
  const assistant = assistantValue(patch);
  const onClose = jest.fn();
  await renderScreen(
    <GuideSheet
      visible
      assistant={assistant}
      subscription={{ ...FREE, ...plan } as SubscriptionView}
      onClose={onClose}
    />,
  );
  return { assistant, onClose };
};

beforeEach(() => {
  jest.clearAllMocks();
  jest
    .mocked(useAuth)
    .mockReturnValue(authValue({ status: 'signedIn', user: USER }));
});

describe('GuideSheet', () => {
  it('tells who has no plan what the guide does, with no price', async () => {
    await open({ status: LOCKED });

    expect(
      screen.getByText('Faço parte da assinatura do Dunari.'),
    ).toBeOnTheScreen();
    expect(
      screen.getByText('Mostra onde dá para economizar'),
    ).toBeOnTheScreen();
    expect(screen.queryByText(/R\$/)).toBeNull();
    expect(screen.queryByLabelText('Pergunte sobre seus gastos')).toBeNull();
    expect(screen.getByText('Para assinar, acesse')).toBeOnTheScreen();
    expect(screen.getByText('dunari.test')).toBeOnTheScreen();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('tells who pays that the guide is down', async () => {
    await open({ status: LOCKED }, { plan: 'MONTHLY', renews: true });

    expect(
      screen.getByText(
        'O Khazin está fora do ar agora. Sua assinatura segue valendo.',
      ),
    ).toBeOnTheScreen();
    expect(
      screen.queryByText('Faço parte da assinatura do Dunari.'),
    ).toBeNull();
  });

  it('asks for consent before the first conversation', async () => {
    const { assistant, onClose } = await open({
      status: { ...ALLOWED, consented: false },
    });

    expect(
      screen.getByText('Seus dados vão para a Anthropic'),
    ).toBeOnTheScreen();
    expect(screen.queryByLabelText('Pergunte sobre seus gastos')).toBeNull();
    await fireEvent.press(button('Aceitar e continuar'));

    expect(assistant.consent).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('closes when the consent does not open the guide yet', async () => {
    const waiting = { ...ALLOWED, allowed: false, waiting: 1 };
    const { onClose } = await open({
      status: { ...ALLOWED, consented: false, requested: true },
      consent: jest.fn(async () => waiting),
    });

    expect(
      screen.getByText('Alguém deste espaço quer usar o Khazin'),
    ).toBeOnTheScreen();
    await fireEvent.press(button('Aceitar e continuar'));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('says who is still missing', async () => {
    await open({ status: { ...ALLOWED, waiting: 2 } });

    expect(
      screen.getByText(/2 pessoas deste espaço ainda não aceitaram/),
    ).toBeOnTheScreen();
    expect(screen.queryByLabelText('Pergunte sobre seus gastos')).toBeNull();
  });

  it('greets by the first name and sends a suggestion', async () => {
    const { assistant } = await open();

    expect(screen.getByText('Olá, Ana! O que vamos olhar?')).toBeOnTheScreen();
    await fireEvent.press(button('Onde dá para economizar?'));

    expect(assistant.send).toHaveBeenCalledWith('Onde dá para economizar?');
  });

  it('sends what was typed and clears the field', async () => {
    const { assistant } = await open();
    const field = screen.getByLabelText('Pergunte sobre seus gastos');

    await fireEvent.press(button('Enviar'));
    expect(assistant.send).not.toHaveBeenCalled();

    await fireEvent.changeText(field, 'Como foi meu ano?');
    await fireEvent.press(button('Enviar'));

    expect(assistant.send).toHaveBeenCalledWith('Como foi meu ano?');
    expect(field).toHaveProp('value', '');
  });

  it('stops the answer that is being written', async () => {
    const { assistant } = await open({
      items: [{ kind: 'user', id: 1, text: 'Como foi meu ano?' }],
      busy: true,
      streaming: 'Seu ano fechou',
    });

    expect(screen.getByText('Seu ano fechou')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Enviar' })).toBeNull();
    await fireEvent.press(button('Parar'));

    expect(assistant.stop).toHaveBeenCalledTimes(1);
  });

  it('shows that the guide is thinking before the first word', async () => {
    await open({
      items: [{ kind: 'user', id: 1, text: 'Como foi meu ano?' }],
      busy: true,
    });

    expect(screen.getByLabelText('Pensando')).toBeOnTheScreen();
  });

  it('shows the answer without the marks and the error under it', async () => {
    await open({
      items: [
        { kind: 'user', id: 1, text: 'Onde gastei mais?' },
        {
          kind: 'assistant',
          id: 2,
          text: 'Você gastou **R$ 900,00** em ==Mercado==.\n- Corte !!R$ 100,00!!',
        },
      ],
      error: 'O Khazin não conseguiu responder. Tente de novo.',
    });

    expect(
      screen.getByText('Você gastou R$ 900,00 em Mercado.'),
    ).toBeOnTheScreen();
    expect(screen.getByText('Corte R$ 100,00')).toBeOnTheScreen();
    expect(
      screen.getByText('O Khazin não conseguiu responder. Tente de novo.'),
    ).toBeOnTheScreen();
  });

  it('confirms or declines a proposal', async () => {
    const { assistant } = await open({ items: [proposed()] });

    expect(screen.getByText('Criar · Meta')).toBeOnTheScreen();
    expect(screen.getByText('Reserva')).toBeOnTheScreen();
    expect(screen.getByText('R$ 500,00 todo mês')).toBeOnTheScreen();
    await fireEvent.press(button('Confirmar'));
    await fireEvent.press(button('Recusar'));

    expect(assistant.confirm).toHaveBeenCalledWith(3);
    expect(assistant.decline).toHaveBeenCalledWith(3);
  });

  it('warns that a deletion is only undone in this conversation', async () => {
    await open({
      items: [
        proposed({
          proposal: {
            ...PROPOSAL,
            lines: [{ ...PROPOSAL.lines[0], action: 'delete' }],
          },
        }),
      ],
    });

    expect(screen.getByText('Excluir · Meta')).toBeOnTheScreen();
    expect(
      screen.getByText(/Só dá para desfazer a exclusão nesta conversa/),
    ).toBeOnTheScreen();
  });

  it('undoes what was applied', async () => {
    const { assistant } = await open({
      items: [proposed({ state: 'applied' })],
    });

    expect(screen.getByText('Aplicado')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Confirmar' })).toBeNull();
    await fireEvent.press(button('Desfazer'));

    expect(assistant.undo).toHaveBeenCalledWith(3);
  });

  it('starts another conversation at once when nothing was applied', async () => {
    const { assistant } = await open({
      items: [{ kind: 'user', id: 1, text: 'Oi' }],
    });

    await fireEvent.press(button('Nova conversa'));

    expect(assistant.reset).toHaveBeenCalledTimes(1);
  });

  it('asks before dropping a conversation that can still be undone', async () => {
    const { assistant } = await open({
      items: [proposed({ state: 'applied' })],
    });

    await fireEvent.press(button('Nova conversa'));
    expect(screen.getByText('Começar outra conversa?')).toBeOnTheScreen();
    expect(assistant.reset).not.toHaveBeenCalled();

    await fireEvent.press(button('Voltar'));
    expect(screen.getByText('Aplicado')).toBeOnTheScreen();

    await fireEvent.press(button('Nova conversa'));
    await fireEvent.press(button('Nova conversa'));
    expect(assistant.reset).toHaveBeenCalledTimes(1);
  });
});
