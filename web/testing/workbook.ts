import { DEFLATED, zip as pack } from '../src/lib/zip';

const encoder = new TextEncoder();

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
  const packed = await Promise.all(
    Object.entries(files).map(async ([path, text]) => {
      const raw = encoder.encode(text);
      return compress
        ? { path, raw, data: await deflate(raw), method: DEFLATED }
        : { path, data: raw };
    }),
  );
  return pack(packed).buffer as ArrayBuffer;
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
