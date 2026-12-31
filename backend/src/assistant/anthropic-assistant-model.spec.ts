import Anthropic from '@anthropic-ai/sdk';
import {
  AnthropicAssistantModel,
  assistantModelFromEnv,
  failureKind,
  OfflineAssistantModel,
} from './anthropic-assistant-model';

describe('assistantModelFromEnv', () => {
  it('stays off without a key', () => {
    const model = assistantModelFromEnv({ ANTHROPIC_API_KEY: ' ' });
    expect(model).toBeInstanceOf(OfflineAssistantModel);
    expect(model.ready).toBe(false);
  });

  it('talks to Anthropic with a key', () => {
    const model = assistantModelFromEnv({ ANTHROPIC_API_KEY: 'test-key' });
    expect(model).toBeInstanceOf(AnthropicAssistantModel);
    expect(model.ready).toBe(true);
  });
});

describe('failureKind', () => {
  const badRequest = (message: string) =>
    new Anthropic.BadRequestError(400, undefined, message, new Headers());

  it('tells a refused conversation from an empty balance', () => {
    expect(failureKind(badRequest('messages.0: invalid'))).toBe('invalid');
    expect(failureKind(badRequest('Your credit balance is too low'))).toBe(
      'billing',
    );
    expect(failureKind(new Error('socket hang up'))).toBe('upstream');
  });
});
