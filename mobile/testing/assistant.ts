import type { Assistant } from '@dunari/core/sync/useAssistant';

export const ALLOWED = {
  allowed: true,
  consented: true,
  waiting: 0,
  requested: false,
  resetsOn: null,
};

export function assistantValue(patch: Partial<Assistant> = {}): Assistant {
  return {
    status: ALLOWED,
    items: [],
    streaming: '',
    busy: false,
    error: null,
    consent: jest.fn(async () => ALLOWED),
    refresh: jest.fn(),
    send: jest.fn(),
    stop: jest.fn(),
    reset: jest.fn(),
    confirm: jest.fn(),
    decline: jest.fn(),
    undo: jest.fn(),
    ...patch,
  };
}
