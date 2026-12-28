import { decodeText } from './decodeText';

const decode = (...bytes: number[]) => decodeText(new Uint8Array(bytes));

describe('decodeText', () => {
  it('reads UTF-8, and what a bank still writes in the old Windows encoding', () => {
    expect(decode(0x50, 0xc3, 0xa3, 0x6f)).toBe('Pão');
    expect(decode(0x50, 0xe3, 0x6f)).toBe('Pão');
    expect(decode(0x80, 0x20, 0x93, 0x61, 0x94)).toBe('€ “a”');
  });

  it('drops the mark a spreadsheet puts at the start, in UTF-8 and in UTF-16', () => {
    expect(decode(0xef, 0xbb, 0xbf, 0x50)).toBe('P');
    expect(decode(0xff, 0xfe, 0x50, 0x00, 0xe3, 0x00)).toBe('Pã');
    expect(decode(0xfe, 0xff, 0x00, 0x50, 0x00, 0xe3)).toBe('Pã');
  });

  it('reads what takes three and four bytes in UTF-8', () => {
    expect(decode(0xe2, 0x82, 0xac)).toBe('€');
    expect(decode(0xf0, 0x9f, 0x92, 0xb8)).toBe('💸');
  });

  it.each([
    ['a continuation with no start', [0x61, 0xa3]],
    ['a sequence cut short', [0x61, 0xc3]],
    ['an overlong form', [0xc0, 0xaf]],
    ['a surrogate half', [0xed, 0xa0, 0x80]],
    ['a point past the last one', [0xf4, 0x90, 0x80, 0x80]],
  ])('takes %s as the old Windows encoding', (_, bytes) => {
    expect(decode(...bytes)).toHaveLength(bytes.length);
  });

  it('reads a file as long as the limit without running out of stack', () => {
    const bytes = new Uint8Array(2 * 1024 * 1024).fill(0x61);
    expect(decodeText(bytes)).toHaveLength(bytes.length);
  });

  it('reads nothing from an empty file', () => {
    expect(decode()).toBe('');
  });
});
