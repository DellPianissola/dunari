export interface AssistantStatus {
  allowed: boolean;
  consented: boolean;
  waiting: number;
  requested: boolean;
  resetsOn: string | null;
}

export interface AssistantMessagesPayload {
  messages: unknown[];
}

export type AssistantStreamEvent =
  | { type: 'text'; text: string }
  | { type: 'done'; content: unknown[]; stopReason: string | null }
  | { type: 'error'; message: string };
