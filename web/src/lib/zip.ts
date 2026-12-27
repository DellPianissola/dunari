const LOCAL_HEADER = 30;
const DIRECTORY_HEADER = 46;
const END_SIZE = 22;
const VERSION = 20;
const UTF8_NAMES = 0x0800;
const DOS_DATE_1980_01_01 = 0x0021;

export const STORED = 0;
export const DEFLATED = 8;

export interface ZipFile {
  path: string;
  data: Uint8Array;
  method?: number;
  raw?: Uint8Array;
}

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, byte) => {
  let value = byte;
  for (let bit = 0; bit < 8; bit += 1) {
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  }
  return value >>> 0;
});

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

export function zip(files: ZipFile[]): Uint8Array {
  const encoder = new TextEncoder();
  const local: Uint8Array[] = [];
  const directory: Uint8Array[] = [];
  let offset = 0;

  for (const { path, data, method = STORED, raw = data } of files) {
    const name = encoder.encode(path);
    const fields = (view: DataView, at: number) => {
      view.setUint16(at, VERSION, true);
      view.setUint16(at + 2, UTF8_NAMES, true);
      view.setUint16(at + 4, method, true);
      view.setUint16(at + 8, DOS_DATE_1980_01_01, true);
      view.setUint32(at + 10, crc32(raw), true);
      view.setUint32(at + 14, data.length, true);
      view.setUint32(at + 18, raw.length, true);
      view.setUint16(at + 22, name.length, true);
    };
    const header = new DataView(new ArrayBuffer(LOCAL_HEADER));
    header.setUint32(0, 0x04034b50, true);
    fields(header, 4);
    const entry = new DataView(new ArrayBuffer(DIRECTORY_HEADER));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(4, VERSION, true);
    fields(entry, 6);
    entry.setUint32(42, offset, true);

    local.push(new Uint8Array(header.buffer), name, data);
    directory.push(new Uint8Array(entry.buffer), name);
    offset += LOCAL_HEADER + name.length + data.length;
  }

  const directorySize = directory.reduce((size, part) => size + part.length, 0);
  const end = new DataView(new ArrayBuffer(END_SIZE));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, directorySize, true);
  end.setUint32(16, offset, true);

  const whole = new Uint8Array(offset + directorySize + END_SIZE);
  let at = 0;
  for (const part of [...local, ...directory, new Uint8Array(end.buffer)]) {
    whole.set(part, at);
    at += part.length;
  }
  return whole;
}
