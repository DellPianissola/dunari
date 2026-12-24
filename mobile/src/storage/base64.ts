const ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const PAD = '=';
const INDEX = new Map([...ALPHABET].map((char, index) => [char, index]));

function utf8(text: string): number[] {
  const bytes: number[] = [];
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0;
    if (code < 0x80) bytes.push(code);
    else if (code < 0x800) bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    else if (code < 0x10000) {
      bytes.push(
        0xe0 | (code >> 12),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f),
      );
    } else {
      bytes.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f),
      );
    }
  }
  return bytes;
}

function text(bytes: number[]): string {
  const parts: string[] = [];
  for (let at = 0; at < bytes.length;) {
    const lead = bytes[at];
    const extra = lead < 0x80 ? 0 : lead < 0xe0 ? 1 : lead < 0xf0 ? 2 : 3;
    let code = extra === 0 ? lead : lead & (0x3f >> extra);
    for (let step = 1; step <= extra; step += 1) {
      code = (code << 6) | (bytes[at + step] & 0x3f);
    }
    parts.push(String.fromCodePoint(code));
    at += extra + 1;
  }
  return parts.join('');
}

export function toBase64(value: string): string {
  const bytes = utf8(value);
  const parts: string[] = [];
  for (let at = 0; at < bytes.length; at += 3) {
    const [a, b, c] = [bytes[at], bytes[at + 1], bytes[at + 2]];
    parts.push(
      ALPHABET[a >> 2],
      ALPHABET[((a & 3) << 4) | ((b ?? 0) >> 4)],
      b === undefined ? PAD : ALPHABET[((b & 15) << 2) | ((c ?? 0) >> 6)],
      c === undefined ? PAD : ALPHABET[c & 63],
    );
  }
  return parts.join('');
}

export function fromBase64(encoded: string): string {
  const bytes: number[] = [];
  for (let at = 0; at < encoded.length; at += 4) {
    const [a, b, c, d] = [0, 1, 2, 3].map((step) =>
      INDEX.get(encoded[at + step]),
    );
    bytes.push(((a ?? 0) << 2) | ((b ?? 0) >> 4));
    if (c !== undefined) bytes.push((((b ?? 0) & 15) << 4) | (c >> 2));
    if (d !== undefined) bytes.push((((c ?? 0) & 3) << 6) | d);
  }
  return text(bytes);
}
