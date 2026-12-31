import Anthropic from '@anthropic-ai/sdk';
import { intEnv } from '../common/env';
import {
  AssistantFailure,
  type AssistantModel,
  type AssistantReply,
  type FailureKind,
} from './assistant-model';
import { ASSISTANT_INSTRUCTIONS } from './domain/instructions';
import { ASSISTANT_TOOLS } from './domain/tools';
import { spentTokens } from './domain/usage';

export const DEFAULT_MODEL = 'claude-haiku-5-5';
const DEFAULT_MAX_OUTPUT_TOKENS = 16_000;

const OUT_OF_CREDIT = /credit balance/i;

export function failureKind(error: unknown): FailureKind {
  if (!(error instanceof Anthropic.BadRequestError)) return 'upstream';
  return OUT_OF_CREDIT.test(error.message) ? 'billing' : 'invalid';
}

function failureDetail(error: unknown): string {
  const { name, status } = error as { name?: string; status?: number };
  return [name, status].filter(Boolean).join(' ');
}

export class AnthropicAssistantModel implements AssistantModel {
  readonly ready = true;
  private readonly client: Anthropic;
  private readonly model: string;
  private readonly maxTokens: number;

  constructor(apiKey: string, env: NodeJS.ProcessEnv = process.env) {
    this.client = new Anthropic({ apiKey });
    this.model = env.ASSISTANT_MODEL?.trim() || DEFAULT_MODEL;
    this.maxTokens = intEnv(
      'ASSISTANT_MAX_OUTPUT_TOKENS',
      DEFAULT_MAX_OUTPUT_TOKENS,
    );
  }

  async reply(
    messages: unknown[],
    onText: (text: string) => void,
  ): Promise<AssistantReply> {
    const stream = this.client.messages.stream({
      model: this.model,
      max_tokens: this.maxTokens,
      system: ASSISTANT_INSTRUCTIONS,
      tools: ASSISTANT_TOOLS as Anthropic.Tool[],
      cache_control: { type: 'ephemeral' },
      output_config: { effort: 'medium' },
      messages: messages as Anthropic.MessageParam[],
    });
    try {
      stream.on('text', onText);
      const message = await stream.finalMessage();
      return {
        content: message.content,
        stopReason: message.stop_reason,
        tokens: spentTokens(message.usage),
      };
    } catch (error) {
      const spent = stream.currentMessage?.usage;
      throw new AssistantFailure(
        failureKind(error),
        spent ? spentTokens(spent) : 0,
        failureDetail(error),
      );
    }
  }
}

export class OfflineAssistantModel implements AssistantModel {
  readonly ready = false;

  reply(): Promise<AssistantReply> {
    return Promise.reject(new Error('Assistant model is not configured.'));
  }
}

export function assistantModelFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): AssistantModel {
  const apiKey = env.ANTHROPIC_API_KEY?.trim();
  return apiKey
    ? new AnthropicAssistantModel(apiKey, env)
    : new OfflineAssistantModel();
}
