import type {
  AssistantStatus,
  AssistantStreamEvent,
} from '@dunari/contracts/assistant';
import { ASSISTANT_TEXTS } from '../lib/assistantChat';
import { ApiError, api, apiStream } from './client';

export type * from '@dunari/contracts/assistant';

const STILL_ANSWERING = 409;
export const ASSISTANT_RETRY = { waitMs: 1500, tries: 10 } as const;

export function assistantStatus(spaceId: string): Promise<AssistantStatus> {
  return api(`/spaces/${spaceId}/assistant`);
}

export function consentToAssistant(spaceId: string): Promise<void> {
  return api(`/spaces/${spaceId}/assistant/consent`, { method: 'PUT' });
}

function pause(signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ASSISTANT_RETRY.waitMs);
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(new ApiError(0, ASSISTANT_TEXTS.broken));
      },
      { once: true },
    );
  });
}

async function openWhenFree(
  path: string,
  body: unknown,
  signal: AbortSignal,
): Promise<Response> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await apiStream(path, body, signal);
    } catch (error) {
      const waiting =
        error instanceof ApiError &&
        error.status === STILL_ANSWERING &&
        attempt < ASSISTANT_RETRY.tries;
      if (!waiting) throw error;
      await pause(signal);
    }
  }
}

export function streamEvents(buffer: string): {
  events: AssistantStreamEvent[];
  rest: string;
} {
  const chunks = buffer.split('\n\n');
  const rest = chunks.pop() ?? '';
  return {
    events: chunks
      .filter((chunk) => chunk.startsWith('data: '))
      .map((chunk) => JSON.parse(chunk.slice(6)) as AssistantStreamEvent),
    rest,
  };
}

export async function askAssistant(
  spaceId: string,
  messages: unknown[],
  onText: (text: string) => void,
  signal: AbortSignal,
): Promise<{ content: unknown[]; stopReason: string | null }> {
  const response = await openWhenFree(
    `/spaces/${spaceId}/assistant/messages`,
    { messages },
    signal,
  );
  const reader = response.body?.getReader();
  if (!reader) throw new ApiError(0, ASSISTANT_TEXTS.broken);
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    const { events, rest } = streamEvents(done ? `${buffer}\n\n` : buffer);
    buffer = rest;
    for (const event of events) {
      if (event.type === 'text') onText(event.text);
      else if (event.type === 'error') throw new ApiError(502, event.message);
      else return { content: event.content, stopReason: event.stopReason };
    }
    if (done) throw new ApiError(0, ASSISTANT_TEXTS.broken);
  }
}
