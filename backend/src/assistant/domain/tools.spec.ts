import shared from '../../../../shared/assistant.json';
import { JSON_BODY_LIMIT_BYTES } from '../../common/body-limit';
import {
  ASSISTANT_TOOLS,
  MAX_MESSAGES,
  MAX_TOOL_RESULT_CHARS,
  MAX_USER_CHARS,
} from './tools';

describe('assistant tools', () => {
  it('match the shared contract', () => {
    expect(ASSISTANT_TOOLS).toEqual(shared.tools);
    expect(MAX_MESSAGES).toBe(shared.maxMessages);
    expect(MAX_USER_CHARS).toBe(shared.maxUserChars);
    expect(MAX_TOOL_RESULT_CHARS).toBe(shared.maxToolResultChars);
    expect(shared.maxConversationChars).toBeLessThan(JSON_BODY_LIMIT_BYTES);
  });
});
