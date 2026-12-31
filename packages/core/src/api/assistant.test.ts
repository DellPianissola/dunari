import { ASSISTANT_RETRY, askAssistant, streamEvents } from './assistant';
import { ApiError, apiStream } from './client';

jest.mock('./client', () => ({
  ...jest.requireActual<object>('./client'),
  apiStream: jest.fn(),
}));

const stream = apiStream as jest.MockedFunction<typeof apiStream>;
const DONE = 'data: {"type":"done","content":[],"stopReason":"end_turn"}\n\n';

describe('streamEvents', () => {
  it('reads whole events and keeps the unfinished tail', () => {
    const first = streamEvents(
      'data: {"type":"text","text":"Oi"}\n\ndata: {"type":"te',
    );
    expect(first).toEqual({
      events: [{ type: 'text', text: 'Oi' }],
      rest: 'data: {"type":"te',
    });
    expect(streamEvents(`${first.rest}xt","text":"!"}\n\n`)).toEqual({
      events: [{ type: 'text', text: '!' }],
      rest: '',
    });
  });
});

describe('askAssistant', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('waits and asks again while the last answer is still running', async () => {
    stream
      .mockRejectedValueOnce(new ApiError(409, 'ainda'))
      .mockResolvedValueOnce(new Response(DONE));

    const asked = askAssistant(
      'space',
      [],
      jest.fn(),
      new AbortController().signal,
    );
    await jest.advanceTimersByTimeAsync(ASSISTANT_RETRY.waitMs);

    expect(await asked).toEqual({ content: [], stopReason: 'end_turn' });
    expect(stream).toHaveBeenCalledTimes(2);
  });

  it('gives up waiting when the person stops', async () => {
    stream.mockRejectedValue(new ApiError(409, 'ainda'));
    const abort = new AbortController();

    const asked = askAssistant('space', [], jest.fn(), abort.signal);
    const failed = expect(asked).rejects.toBeInstanceOf(ApiError);
    await jest.advanceTimersByTimeAsync(0);
    abort.abort();

    await failed;
  });
});
