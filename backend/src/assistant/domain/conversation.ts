import {
  ASSISTANT_TOOLS,
  MAX_MESSAGES,
  MAX_TOOL_RESULT_CHARS,
  MAX_USER_CHARS,
} from './tools';

type Block = Record<string, unknown>;

const TOOL_NAMES = new Set<string>(ASSISTANT_TOOLS.map((tool) => tool.name));
const SPOKEN = new Set(['text', 'thinking', 'redacted_thinking']);

const isObject = (value: unknown): value is Block =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isBlocks = (value: unknown): value is Block[] =>
  Array.isArray(value) && value.length > 0 && value.every(isObject);

const isToolResult = (block: Block): boolean =>
  block.type === 'tool_result' &&
  typeof block.tool_use_id === 'string' &&
  typeof block.content === 'string' &&
  block.content.length <= MAX_TOOL_RESULT_CHARS &&
  (block.is_error === undefined || typeof block.is_error === 'boolean');

const isModelBlock = (block: Block): boolean =>
  block.type === 'tool_use'
    ? typeof block.name === 'string' && TOOL_NAMES.has(block.name)
    : typeof block.type === 'string' && SPOKEN.has(block.type);

function isTurn(message: unknown): boolean {
  if (!isObject(message)) return false;
  const { role, content } = message;
  if (role === 'assistant') {
    return isBlocks(content) && content.every(isModelBlock);
  }
  if (role !== 'user') return false;
  if (typeof content === 'string') {
    return content.trim().length > 0 && content.length <= MAX_USER_CHARS;
  }
  return isBlocks(content) && content.every(isToolResult);
}

export function isConversation(messages: unknown): messages is unknown[] {
  return (
    Array.isArray(messages) &&
    messages.length > 0 &&
    messages.length <= MAX_MESSAGES &&
    messages.every(isTurn) &&
    (messages[0] as Block).role === 'user' &&
    (messages[messages.length - 1] as Block).role === 'user'
  );
}
