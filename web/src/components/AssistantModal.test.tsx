import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Proposal } from '@dunari/core/lib/assistantProposal';
import type { Assistant, ChatItem } from '@dunari/core/sync/useAssistant';
import { renderUi } from '../../testing/render';
import { AssistantModal } from './AssistantModal';

vi.mock('@dunari/core/auth/AuthContext', () => ({
  useAuth: () => ({ user: { name: 'Chani Kynes' } }),
}));

const PROPOSAL: Proposal = {
  summary: 'Lançar a pizza',
  lines: [
    {
      action: 'create',
      type: 'expense',
      title: 'Pizza',
      detail: 'R$ 80,00 · Mercado',
    },
  ],
  drafts: [],
};

function open(patch: Partial<Assistant> = {}) {
  const assistant: Assistant = {
    status: {
      allowed: true,
      consented: true,
      waiting: 0,
      requested: false,
      resetsOn: null,
    },
    items: [],
    streaming: '',
    busy: false,
    error: null,
    consent: vi.fn().mockResolvedValue({ allowed: true }),
    refresh: vi.fn(),
    send: vi.fn(),
    stop: vi.fn(),
    reset: vi.fn(),
    confirm: vi.fn(),
    decline: vi.fn(),
    undo: vi.fn(),
    ...patch,
  };
  renderUi(<AssistantModal opened assistant={assistant} onClose={vi.fn()} />);
  return assistant;
}

const proposal = (state: 'pending' | 'applied' | 'undone'): ChatItem => ({
  kind: 'proposal',
  id: 7,
  proposal: PROPOSAL,
  input: null,
  state,
  undo: [],
});

const button = (name: string) => screen.getByRole('button', { name });

describe('AssistantModal', () => {
  it('closes when the access is gone', () => {
    const onClose = vi.fn();
    renderUi(
      <AssistantModal
        opened
        assistant={
          {
            status: {
              allowed: false,
              requested: false,
              consented: true,
              waiting: 0,
              resetsOn: null,
            },
            items: [],
          } as unknown as Assistant
        }
        onClose={onClose}
      />,
    );

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('asks for consent before any conversation', async () => {
    const assistant = open({
      status: {
        allowed: true,
        consented: false,
        waiting: 0,
        requested: false,
        resetsOn: null,
      },
    });

    expect(screen.getByText('Seus dados vão para a Anthropic')).toBeVisible();
    expect(screen.queryByLabelText('Pergunte sobre seus gastos')).toBe(null);
    fireEvent.click(button('Aceitar e continuar'));

    await waitFor(() => expect(assistant.consent).toHaveBeenCalled());
  });

  it('waits for everyone in the space before any conversation', () => {
    open({
      status: {
        allowed: true,
        consented: true,
        waiting: 2,
        requested: false,
        resetsOn: null,
      },
    });

    expect(
      screen.getByText(/2 pessoas deste espaço ainda não aceitaram/),
    ).toBeVisible();
    expect(screen.queryByLabelText('Pergunte sobre seus gastos')).toBe(null);
  });

  it('asks before a new conversation throws an undo away', () => {
    const assistant = open({ items: [proposal('applied')] });

    fireEvent.click(button('Nova conversa'));
    expect(assistant.reset).not.toHaveBeenCalled();
    expect(screen.getByText(/não poderá mais ser desfeito/)).toBeVisible();

    fireEvent.click(button('Nova conversa'));
    expect(assistant.reset).toHaveBeenCalled();
  });

  it('warns that a deletion cannot be undone later', () => {
    open({
      items: [
        {
          ...proposal('pending'),
          proposal: {
            ...PROPOSAL,
            lines: [{ ...PROPOSAL.lines[0], action: 'delete' }],
          },
        } as ChatItem,
      ],
    });
    expect(screen.getByText(/Só dá para desfazer a exclusão/)).toBeVisible();
  });

  it('sends what was typed with Enter and clears the field', () => {
    const assistant = open();
    const field = screen.getByLabelText('Pergunte sobre seus gastos');

    fireEvent.change(field, { target: { value: 'Onde gastei mais?' } });
    fireEvent.keyDown(field, { key: 'Enter' });

    expect(assistant.send).toHaveBeenCalledWith('Onde gastei mais?');
    expect(field).toHaveValue('');
  });

  it('greets by first name and sends a suggestion on click', () => {
    const assistant = open();

    expect(screen.getByText('Olá, Chani! O que vamos olhar?')).toBeVisible();
    fireEvent.click(button('Onde gastei mais este mês?'));

    expect(assistant.send).toHaveBeenCalledWith('Onde gastei mais este mês?');
  });

  it('shows marked terms without the markers', () => {
    open({
      items: [
        {
          kind: 'assistant',
          id: 1,
          text: 'Foi em **Moradia**: ==R$ 2.650,00==.\n- !!acima!! do limite',
        },
      ],
    });

    expect(screen.getByText('Moradia')).toHaveAttribute('data-mark', 'bold');
    expect(screen.getByText('R$ 2.650,00')).toHaveAttribute(
      'data-mark',
      'highlight',
    );
    expect(screen.getByText('acima')).toHaveAttribute('data-mark', 'negative');
    expect(screen.queryByText(/\*\*|==|!!/)).toBe(null);
  });

  it('shows the conversation and what is still arriving', () => {
    open({
      items: [
        { kind: 'user', id: 1, text: 'Onde gastei mais?' },
        { kind: 'assistant', id: 2, text: 'Em mercado.' },
      ],
      streaming: 'E em ',
      busy: true,
    });

    expect(screen.getByText('Onde gastei mais?')).toBeVisible();
    expect(screen.getByText('Em mercado.')).toBeVisible();
    expect(screen.getByText('E em')).toBeVisible();
    fireEvent.click(button('Parar'));
  });

  it('writes nothing until the proposal is confirmed', () => {
    const assistant = open({ items: [proposal('pending')] });

    expect(screen.getByText('Pizza')).toBeVisible();
    expect(screen.getByText('Criar · Gasto')).toBeVisible();
    expect(assistant.confirm).not.toHaveBeenCalled();
    fireEvent.click(button('Confirmar'));

    expect(assistant.confirm).toHaveBeenCalledWith(7);
  });

  it('can refuse a proposal', () => {
    const assistant = open({ items: [proposal('pending')] });
    fireEvent.click(button('Recusar'));
    expect(assistant.decline).toHaveBeenCalledWith(7);
  });

  it('offers to undo what was applied, once', () => {
    const assistant = open({ items: [proposal('applied')] });

    expect(screen.getByText('Aplicado')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Confirmar' })).toBe(null);
    fireEvent.click(button('Desfazer'));

    expect(assistant.undo).toHaveBeenCalledWith(7);
  });

  it('leaves nothing to press after an undo', () => {
    open({ items: [proposal('undone')] });
    expect(screen.getByText('Desfeito')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Desfazer' })).toBe(null);
  });

  it('says why the assistant stopped', () => {
    open({ error: 'Você atingiu o limite do Khazin neste mês.' });
    expect(screen.getByRole('alert')).toHaveTextContent('limite do Khazin');
  });
});
