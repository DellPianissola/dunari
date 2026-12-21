const encoder = new TextEncoder();

interface Packed {
  name: Uint8Array;
  data: Uint8Array;
  method: number;
  size: number;
  offset: number;
}

async function deflate(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new CompressionStream('deflate-raw');
  const writer = stream.writable.getWriter();
  void writer.write(bytes as BufferSource);
  void writer.close();
  return new Uint8Array(await new Response(stream.readable).arrayBuffer());
}

export async function zip(
  files: Record<string, string>,
  compress = true,
): Promise<ArrayBuffer> {
  const packed: Packed[] = [];
  const chunks: Uint8Array[] = [];
  let offset = 0;
  for (const [path, text] of Object.entries(files)) {
    const raw = encoder.encode(text);
    const data = compress ? await deflate(raw) : raw;
    const name = encoder.encode(path);
    const header = new DataView(new ArrayBuffer(30));
    header.setUint32(0, 0x04034b50, true);
    header.setUint16(8, compress ? 8 : 0, true);
    header.setUint32(18, data.length, true);
    header.setUint32(22, raw.length, true);
    header.setUint16(26, name.length, true);
    packed.push({
      name,
      data,
      method: compress ? 8 : 0,
      size: raw.length,
      offset,
    });
    chunks.push(new Uint8Array(header.buffer), name, data);
    offset += 30 + name.length + data.length;
  }
  const directoryStart = offset;
  for (const file of packed) {
    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(10, file.method, true);
    entry.setUint32(20, file.data.length, true);
    entry.setUint32(24, file.size, true);
    entry.setUint16(28, file.name.length, true);
    entry.setUint32(42, file.offset, true);
    chunks.push(new Uint8Array(entry.buffer), file.name);
    offset += 46 + file.name.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, packed.length, true);
  end.setUint16(10, packed.length, true);
  end.setUint32(12, offset - directoryStart, true);
  end.setUint32(16, directoryStart, true);
  chunks.push(new Uint8Array(end.buffer));

  const whole = new Uint8Array(offset + 22);
  let at = 0;
  for (const chunk of chunks) {
    whole.set(chunk, at);
    at += chunk.length;
  }
  return whole.buffer;
}

const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';

export function workbookFiles(
  sheets: Record<string, string>,
  strings: string[],
): Record<string, string> {
  const names = Object.keys(sheets);
  return {
    'xl/workbook.xml': `<workbook ${NS} xmlns:r="r"><sheets>${names
      .map(
        (name, at) =>
          `<sheet name="${name}" sheetId="${at + 1}" r:id="rId${at + 1}"/>`,
      )
      .join('')}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships>${names
      .map(
        (_, at) =>
          `<Relationship Id="rId${at + 1}" Target="worksheets/sheet${at + 1}.xml"/>`,
      )
      .join('')}</Relationships>`,
    'xl/sharedStrings.xml': `<sst ${NS}>${strings
      .map((text) => `<si><t>${text}</t></si>`)
      .join('')}</sst>`,
    ...Object.fromEntries(
      names.map((name, at) => [
        `xl/worksheets/sheet${at + 1}.xml`,
        `<worksheet ${NS}><sheetData>${sheets[name]}</sheetData></worksheet>`,
      ]),
    ),
  };
}
