const WINDOWS_1252_HIGH =
  '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ';
const HIGH_START = 0x80;
const HIGH_END = 0xa0;
const REPLACEMENT = 0xfffd;
const CHUNK = 8192;

function textOf(units: number[]): string {
  let text = '';
  for (let at = 0; at < units.length; at += CHUNK) {
    text += String.fromCharCode(...units.slice(at, at + CHUNK));
  }
  return text;
}

function utf16(bytes: Uint8Array, little: boolean): string {
  const units: number[] = [];
  for (let at = 2; at < bytes.length; at += 2) {
    if (at + 1 === bytes.length) units.push(REPLACEMENT);
    else if (little) units.push(bytes[at] | (bytes[at + 1] << 8));
    else units.push((bytes[at] << 8) | bytes[at + 1]);
  }
  return textOf(units);
}

function sequence(lead: number): [number, number, number, number] | null {
  if (lead >= 0xc2 && lead <= 0xdf) return [1, lead & 0x1f, 0x80, 0xbf];
  if (lead >= 0xe0 && lead <= 0xef) {
    const low = lead === 0xe0 ? 0xa0 : 0x80;
    const high = lead === 0xed ? 0x9f : 0xbf;
    return [2, lead & 0x0f, low, high];
  }
  if (lead >= 0xf0 && lead <= 0xf4) {
    const low = lead === 0xf0 ? 0x90 : 0x80;
    const high = lead === 0xf4 ? 0x8f : 0xbf;
    return [3, lead & 0x07, low, high];
  }
  return null;
}

function utf8(bytes: Uint8Array): string | null {
  const units: number[] = [];
  const marked = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;
  let at = marked ? 3 : 0;
  while (at < bytes.length) {
    const lead = bytes[at];
    at += 1;
    if (lead < 0x80) {
      units.push(lead);
      continue;
    }
    const found = sequence(lead);
    if (!found) return null;
    const [more, start, low, high] = found;
    let point = start;
    for (let step = 0; step < more; step += 1) {
      const next = bytes[at + step];
      const [from, to] = step === 0 ? [low, high] : [0x80, 0xbf];
      if (next === undefined || next < from || next > to) return null;
      point = (point << 6) | (next & 0x3f);
    }
    at += more;
    if (point > 0xffff) {
      const rest = point - 0x10000;
      units.push(0xd800 | (rest >> 10), 0xdc00 | (rest & 0x3ff));
    } else {
      units.push(point);
    }
  }
  return textOf(units);
}

function windows1252(bytes: Uint8Array): string {
  return textOf(
    Array.from(bytes, (byte) =>
      byte >= HIGH_START && byte < HIGH_END
        ? WINDOWS_1252_HIGH.charCodeAt(byte - HIGH_START)
        : byte,
    ),
  );
}

export function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return utf16(bytes, true);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return utf16(bytes, false);
  return utf8(bytes) ?? windows1252(bytes);
}
