export interface AssistantReply {
  content: unknown[];
  stopReason: string | null;
  tokens: number;
}

export interface AssistantModel {
  readonly ready: boolean;
  reply(
    messages: unknown[],
    onText: (text: string) => void,
  ): Promise<AssistantReply>;
}

export type FailureKind = 'invalid' | 'billing' | 'upstream';

export class AssistantFailure extends Error {
  constructor(
    readonly kind: FailureKind,
    readonly tokens: number,
    readonly detail: string,
  ) {
    super(`Assistant model failed: ${detail}`);
  }
}

export const ASSISTANT_MODEL = Symbol('AssistantModel');
