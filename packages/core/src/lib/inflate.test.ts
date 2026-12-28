import { deflateRawSync } from 'zlib';
import { BadDeflate, inflate } from './inflate';

const text = (bytes: Uint8Array) => Buffer.from(bytes).toString('utf8');
const ROOM = 1 << 20;

describe('inflate', () => {
  it.each([
    ['a short text', 'Extrato de conta corrente', {}],
    ['a text that repeats, far and near', 'Pix enviado;'.repeat(9000), {}],
    ['bytes that do not shrink', 'x', { level: 0 }],
    ['fixed codes', 'abcabcabc', { strategy: 4 }],
    ['nothing', '', {}],
  ])('gives back %s', (_, source, options) => {
    const packed = new Uint8Array(deflateRawSync(source, options));
    expect(text(inflate(packed, ROOM))).toBe(source);
  });

  it('gives back every byte value', () => {
    const source = Uint8Array.from(
      { length: 70000 },
      (_, at) => (at * 7) % 256,
    );
    expect(inflate(new Uint8Array(deflateRawSync(source)), ROOM)).toEqual(
      source,
    );
  });

  it('stops when it would grow past the room it was given', () => {
    const packed = new Uint8Array(deflateRawSync('a'.repeat(5000)));
    expect(() => inflate(packed, 4999)).toThrow(BadDeflate);
    expect(inflate(packed, 5000)).toHaveLength(5000);
  });

  it.each([
    [
      'cut short',
      (packed: Uint8Array) => packed.subarray(0, packed.length - 3),
    ],
    ['a block of a kind that does not exist', () => Uint8Array.of(0x07)],
    ['a copy from before the start', () => Uint8Array.of(0x03, 0x02, 0x00)],
  ])('refuses what is %s', (_, broken) => {
    const packed = new Uint8Array(deflateRawSync('Pix enviado;'.repeat(50)));
    expect(() => inflate(broken(packed), ROOM)).toThrow(BadDeflate);
  });

  it('ends on any bytes, with what it read or a refusal', () => {
    let seed = 7;
    const next = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) & 0xff;
    for (let round = 0; round < 400; round += 1) {
      const junk = Uint8Array.from({ length: 1 + (round % 90) }, next);
      let out: Uint8Array | null = null;
      try {
        out = inflate(junk, 1 << 14);
      } catch (error) {
        expect(error).toBeInstanceOf(BadDeflate);
      }
      expect(out?.length ?? 0).toBeLessThanOrEqual(1 << 14);
    }
  });
});
