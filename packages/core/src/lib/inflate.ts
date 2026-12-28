const LENGTH_BASE = [
  3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67,
  83, 99, 115, 131, 163, 195, 227, 258,
];
const LENGTH_EXTRA = [
  0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5,
  5, 5, 0,
];
const DISTANCE_BASE = [
  1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769,
  1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577,
];
const DISTANCE_EXTRA = [
  0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11,
  11, 12, 12, 13, 13,
];
const CODE_ORDER = [
  16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15,
];
const MAX_BITS = 15;
const END_OF_BLOCK = 256;
const FIRST_LENGTH = 257;
const START_BYTES = 1 << 16;

export class BadDeflate extends Error {}

interface Codes {
  counts: Uint16Array;
  symbols: Uint16Array;
}

function codesOf(lengths: number[]): Codes {
  const counts = new Uint16Array(MAX_BITS + 1);
  for (const length of lengths) counts[length] += 1;
  counts[0] = 0;
  const offsets = new Uint16Array(MAX_BITS + 2);
  for (let bits = 1; bits <= MAX_BITS; bits += 1) {
    offsets[bits + 1] = offsets[bits] + counts[bits];
  }
  const symbols = new Uint16Array(lengths.length);
  lengths.forEach((length, symbol) => {
    if (length > 0) symbols[offsets[length]++] = symbol;
  });
  return { counts, symbols };
}

const FIXED_LITERALS = codesOf(
  Array.from({ length: 288 }, (_, symbol) =>
    symbol < 144 ? 8 : symbol < 256 ? 9 : symbol < 280 ? 7 : 8,
  ),
);
const FIXED_DISTANCES = codesOf(Array.from({ length: 30 }, () => 5));

export function inflate(bytes: Uint8Array, maxBytes: number): Uint8Array {
  let at = 0;
  let hold = 0;
  let held = 0;
  let out = new Uint8Array(Math.min(START_BYTES, maxBytes));
  let size = 0;

  const bits = (count: number): number => {
    while (held < count) {
      if (at >= bytes.length) throw new BadDeflate();
      hold |= bytes[at++] << held;
      held += 8;
    }
    const value = hold & ((1 << count) - 1);
    hold >>>= count;
    held -= count;
    return value;
  };
  const symbolOf = ({ counts, symbols }: Codes): number => {
    let code = 0;
    let first = 0;
    let index = 0;
    for (let length = 1; length <= MAX_BITS; length += 1) {
      code |= bits(1);
      const count = counts[length];
      if (code - count < first) return symbols[index + code - first];
      index += count;
      first = (first + count) << 1;
      code <<= 1;
    }
    throw new BadDeflate();
  };
  const room = (more: number) => {
    if (size + more > maxBytes) throw new BadDeflate();
    if (size + more <= out.length) return;
    const grown = new Uint8Array(
      Math.min(maxBytes, Math.max(out.length * 2, size + more)),
    );
    grown.set(out.subarray(0, size));
    out = grown;
  };
  const stored = () => {
    hold = 0;
    held = 0;
    if (at + 4 > bytes.length) throw new BadDeflate();
    const length = bytes[at] | (bytes[at + 1] << 8);
    at += 4;
    if (at + length > bytes.length) throw new BadDeflate();
    room(length);
    out.set(bytes.subarray(at, at + length), size);
    size += length;
    at += length;
  };
  const dynamic = (): [Codes, Codes] => {
    const literals = bits(5) + 257;
    const distances = bits(5) + 1;
    const codeLengths = new Array<number>(CODE_ORDER.length).fill(0);
    for (let count = bits(4) + 4, index = 0; index < count; index += 1) {
      codeLengths[CODE_ORDER[index]] = bits(3);
    }
    const codes = codesOf(codeLengths);
    const lengths: number[] = [];
    while (lengths.length < literals + distances) {
      const symbol = symbolOf(codes);
      if (symbol < 16) {
        lengths.push(symbol);
        continue;
      }
      if (symbol === 16 && lengths.length === 0) throw new BadDeflate();
      const [value, times] =
        symbol === 16
          ? [lengths[lengths.length - 1], bits(2) + 3]
          : symbol === 17
            ? [0, bits(3) + 3]
            : [0, bits(7) + 11];
      for (let left = times; left > 0; left -= 1) lengths.push(value);
    }
    if (lengths.length > literals + distances) throw new BadDeflate();
    return [
      codesOf(lengths.slice(0, literals)),
      codesOf(lengths.slice(literals)),
    ];
  };
  const packed = (literals: Codes, distances: Codes) => {
    for (;;) {
      const symbol = symbolOf(literals);
      if (symbol === END_OF_BLOCK) return;
      if (symbol < END_OF_BLOCK) {
        room(1);
        out[size++] = symbol;
        continue;
      }
      const lengthAt = symbol - FIRST_LENGTH;
      if (lengthAt >= LENGTH_BASE.length) throw new BadDeflate();
      const length = LENGTH_BASE[lengthAt] + bits(LENGTH_EXTRA[lengthAt]);
      const distanceAt = symbolOf(distances);
      if (distanceAt >= DISTANCE_BASE.length) throw new BadDeflate();
      const distance =
        DISTANCE_BASE[distanceAt] + bits(DISTANCE_EXTRA[distanceAt]);
      if (distance > size) throw new BadDeflate();
      room(length);
      for (let left = length; left > 0; left -= 1) {
        out[size] = out[size - distance];
        size += 1;
      }
    }
  };

  for (let last = false; !last;) {
    last = bits(1) === 1;
    const kind = bits(2);
    if (kind === 0) stored();
    else if (kind === 1) packed(FIXED_LITERALS, FIXED_DISTANCES);
    else if (kind === 2) packed(...dynamic());
    else throw new BadDeflate();
  }
  return out.subarray(0, size);
}
