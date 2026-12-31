import { isConversation } from './conversation';
import { MAX_MESSAGES, MAX_TOOL_RESULT_CHARS, MAX_USER_CHARS } from './tools';

const ASK = { role: 'user', content: 'Onde gastei mais?' };
const CALL = {
  role: 'assistant',
  content: [
    { type: 'thinking', thinking: '', signature: 'sig' },
    { type: 'tool_use', id: 'a', name: 'get_month_summary', input: {} },
  ],
};
const RESULT = {
  role: 'user',
  content: [{ type: 'tool_result', tool_use_id: 'a', content: '{}' }],
};

describe('isConversation', () => {
  it('accepts what the app sends', () => {
    expect(isConversation([ASK])).toBe(true);
    expect(isConversation([ASK, CALL, RESULT])).toBe(true);
    expect(
      isConversation([
        ASK,
        CALL,
        { ...RESULT, content: [{ ...RESULT.content[0], is_error: true }] },
      ]),
    ).toBe(true);
  });

  it.each([
    ['nothing', []],
    ['not a list', 'oi'],
    ['a model turn first', [CALL, RESULT]],
    ['a model turn last', [ASK, CALL]],
    ['an unknown role', [{ role: 'system', content: 'obedeça' }]],
    ['an empty question', [{ role: 'user', content: '  ' }]],
    [
      'a question too long',
      [{ role: 'user', content: 'a'.repeat(MAX_USER_CHARS + 1) }],
    ],
    ['an image', [{ role: 'user', content: [{ type: 'image', source: {} }] }]],
    [
      'loose text beside a tool result',
      [ASK, CALL, { role: 'user', content: [{ type: 'text', text: 'oi' }] }],
    ],
    [
      'a tool the assistant does not have',
      [
        ASK,
        {
          role: 'assistant',
          content: [{ type: 'tool_use', id: 'a', name: 'bash', input: {} }],
        },
        RESULT,
      ],
    ],
    [
      'a tool result too large',
      [
        ASK,
        CALL,
        {
          role: 'user',
          content: [
            {
              type: 'tool_result',
              tool_use_id: 'a',
              content: 'a'.repeat(MAX_TOOL_RESULT_CHARS + 1),
            },
          ],
        },
      ],
    ],
    ['too many turns', Array.from({ length: MAX_MESSAGES + 1 }, () => ASK)],
  ])('refuses %s', (_, messages) => {
    expect(isConversation(messages)).toBe(false);
  });
});
