import { File } from 'expo-file-system';
import { STATEMENT_LIMITS } from '@dunari/core/lib/limits';
import { pickStatement } from './statementFile';

jest.mock('expo-file-system', () => ({
  File: { pickFileAsync: jest.fn() },
}));

const pick = jest.mocked(File.pickFileAsync) as unknown as jest.Mock;
const arrayBuffer = jest.fn();
const picked = (size: number) =>
  pick.mockResolvedValue({ canceled: false, result: { size, arrayBuffer } });

beforeEach(() => jest.clearAllMocks());

describe('pickStatement', () => {
  it('hands over the bytes of the file as they are', async () => {
    arrayBuffer.mockResolvedValue(new Uint8Array([0x50, 0xe3, 0x6f]).buffer);
    picked(3);
    expect(await pickStatement()).toEqual(new Uint8Array([0x50, 0xe3, 0x6f]));
  });

  it('gives nothing when the person leaves the picker', async () => {
    pick.mockResolvedValue({ canceled: true, result: null });
    expect(await pickStatement()).toBeNull();
  });

  it('refuses a file over the limit before reading it', async () => {
    picked(STATEMENT_LIMITS.maxBytes + 1);
    expect(await pickStatement()).toBe('tooBig');
    expect(arrayBuffer).not.toHaveBeenCalled();
  });

  it('reads a file that cannot be opened as empty', async () => {
    arrayBuffer.mockRejectedValue(new Error('denied'));
    picked(3);
    expect(await pickStatement()).toEqual(new Uint8Array(0));
  });

  it('reads a picker that failed to open as an empty file', async () => {
    pick.mockRejectedValue(new Error('no activity'));
    expect(await pickStatement()).toEqual(new Uint8Array(0));
  });
});
