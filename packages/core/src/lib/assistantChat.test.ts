import {
  GUIDE_STEP_DEPTH,
  guideStep,
  ASSISTANT_TEXTS,
  type ChatMessage,
  type ModelTurn,
  runAssistantTurn,
  textOf,
} from './assistantChat';
import { ASSISTANT_LIMITS } from './assistantTools';

const text = (value: string) => ({ type: 'text', text: value });
const call = (id: string, name: string, input: unknown = {}) => ({
  type: 'tool_use',
  id,
  name,
  input,
});

function scripted(turns: ModelTurn[]) {
  const asked: ChatMessage[][] = [];
  let messages: ChatMessage[] = [{ role: 'user', content: 'Oi' }];
  const read = jest.fn((name: string) => ({ result: { tool: name } }));
  const propose = jest.fn(() => ({ result: 'mostrada' }));
  const run = () =>
    runAssistantTurn({
      messages,
      ask: (sent) => {
        asked.push(sent);
        const next = turns.shift();
        return next
          ? Promise.resolve(next)
          : Promise.reject(new Error('no turn'));
      },
      read,
      propose,
      onMessages: (next) => {
        messages = next;
      },
    });
  return { run, asked, read, propose, messages: () => messages };
}

describe('runAssistantTurn', () => {
  it('ends when the model answers', async () => {
    const chat = scripted([{ content: [text('Olá')], stopReason: 'end_turn' }]);
    expect(await chat.run()).toBeNull();
    expect(chat.messages()).toEqual([
      { role: 'user', content: 'Oi' },
      { role: 'assistant', content: [text('Olá')] },
    ]);
  });

  it('answers every tool call of a turn in one message, then asks again', async () => {
    const thinking = { type: 'thinking', thinking: '', signature: 'sig' };
    const chat = scripted([
      {
        content: [
          thinking,
          call('a', 'get_month_summary', { month: '2026-03' }),
          call('b', 'propose_changes', { changes: [] }),
          call('c', 'drop_database'),
        ],
        stopReason: 'tool_use',
      },
      { content: [text('Pronto')], stopReason: 'end_turn' },
    ]);

    expect(await chat.run()).toBeNull();
    expect(chat.read).toHaveBeenCalledWith('get_month_summary', {
      month: '2026-03',
    });
    expect(chat.propose).toHaveBeenCalledWith({ changes: [] });
    expect(chat.asked[1].slice(1)).toEqual([
      {
        role: 'assistant',
        content: [
          thinking,
          expect.anything(),
          expect.anything(),
          expect.anything(),
        ],
      },
      {
        role: 'user',
        content: [
          {
            type: 'tool_result',
            tool_use_id: 'a',
            content: '{"tool":"get_month_summary"}',
          },
          { type: 'tool_result', tool_use_id: 'b', content: 'mostrada' },
          {
            type: 'tool_result',
            tool_use_id: 'c',
            content: 'Ferramenta desconhecida: drop_database.',
            is_error: true,
          },
        ],
      },
    ]);
  });

  it('tells the model when a result is too large to send', async () => {
    const chat = scripted([
      { content: [call('a', 'list_entries')], stopReason: 'tool_use' },
      { content: [text('Ok')], stopReason: 'end_turn' },
    ]);
    chat.read.mockReturnValueOnce({
      result: 'a'.repeat(ASSISTANT_LIMITS.maxToolResultChars + 1),
    } as never);

    await chat.run();

    expect(chat.asked[1].at(-1)?.content).toEqual([
      {
        type: 'tool_result',
        tool_use_id: 'a',
        content: ASSISTANT_TEXTS.tooLarge,
        is_error: true,
      },
    ]);
  });

  it('keeps no tool call the model could not finish', async () => {
    const chat = scripted([
      {
        content: [text('Vou olhar'), call('a', 'list_entries')],
        stopReason: 'max_tokens',
      },
    ]);

    expect(await chat.run()).toBe(ASSISTANT_TEXTS.cutShort);
    expect(chat.messages().at(-1)).toEqual({
      role: 'assistant',
      content: [text('Vou olhar')],
    });
  });

  it('stops before a conversation too big to send', async () => {
    const chat = scripted(
      Array.from({ length: 5 }, () => ({
        content: [call('a', 'list_entries')],
        stopReason: 'tool_use',
      })),
    );
    chat.read.mockReturnValue({
      result: 'a'.repeat(ASSISTANT_LIMITS.maxToolResultChars),
    } as never);

    expect(await chat.run()).toBe(ASSISTANT_TEXTS.tooLong);
    expect(chat.asked).toHaveLength(4);
  });

  it('stops a model that never stops calling tools', async () => {
    const chat = scripted(
      Array.from({ length: 50 }, (_, index) => ({
        content: [call(String(index), 'list_goals')],
        stopReason: 'tool_use',
      })),
    );
    expect(await chat.run()).toBe(ASSISTANT_TEXTS.tooLong);
    expect(chat.asked).toHaveLength(ASSISTANT_LIMITS.maxRounds);
  });

  it.each([
    ['refusal', ASSISTANT_TEXTS.refused],
    ['max_tokens', ASSISTANT_TEXTS.cutShort],
  ])('explains a turn that ended in %s', async (stopReason, notice) => {
    const chat = scripted([{ content: [], stopReason }]);
    expect(await chat.run()).toBe(notice);
  });
});

describe('textOf', () => {
  it('reads only the text blocks', () => {
    expect(textOf([text('A'), call('a', 'x'), text('B')])).toBe('AB');
    expect(textOf('solto')).toBe('solto');
    expect(textOf(null)).toBe('');
  });
});

describe('guideStep', () => {
  const open = { allowed: true, requested: false, consented: true, waiting: 0 };

  it('asks for the consent first, then waits for the others, then talks', () => {
    expect(guideStep(null, false)).toBe('consent');
    expect(guideStep({ ...open, consented: false }, true)).toBe('consent');
    expect(guideStep({ ...open, waiting: 2 }, true)).toBe('waiting');
    expect(guideStep(open, false)).toBe('chat');
    expect(guideStep(open, true)).toBe('restart');
  });

  it('stays locked for who has no access and was not asked by the space', () => {
    const out = { ...open, allowed: false, consented: false };
    expect(guideStep(out, false)).toBe('locked');
    expect(guideStep({ ...out, consented: true }, false)).toBe('locked');
    expect(guideStep({ ...out, requested: true }, false)).toBe('consent');
  });

  it('goes deeper with each step, so the screens slide the right way', () => {
    expect(GUIDE_STEP_DEPTH.consent).toBeLessThan(GUIDE_STEP_DEPTH.chat);
    expect(GUIDE_STEP_DEPTH.chat).toBeLessThan(GUIDE_STEP_DEPTH.restart);
  });
});
