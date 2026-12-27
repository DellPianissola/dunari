import { describe, expect, it } from 'vitest';
import { readText } from './readText';

const file = (bytes: number[]) => ({
  arrayBuffer: async () => new Uint8Array(bytes).buffer,
});

describe('readText', () => {
  it('reads UTF-8, and what a bank still writes in the old Windows encoding', async () => {
    expect(await readText(file([0x50, 0xc3, 0xa3, 0x6f]))).toBe('Pão');
    expect(await readText(file([0x50, 0xe3, 0x6f]))).toBe('Pão');
  });

  it('drops the mark a spreadsheet puts at the start, in UTF-8 and in UTF-16', async () => {
    expect(await readText(file([0xef, 0xbb, 0xbf, 0x50]))).toBe('P');
    expect(await readText(file([0xff, 0xfe, 0x50, 0x00, 0xe3, 0x00]))).toBe(
      'Pã',
    );
    expect(await readText(file([0xfe, 0xff, 0x00, 0x50, 0x00, 0xe3]))).toBe(
      'Pã',
    );
  });
});
