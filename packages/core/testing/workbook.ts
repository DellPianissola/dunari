import { deflateRawSync } from 'zlib';
import { DEFLATED, zip } from '../src/lib/zip';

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

export function packed(
  files: Record<string, string>,
  compress = true,
): Uint8Array {
  return zip(
    Object.entries(files).map(([path, text]) => {
      const raw = new TextEncoder().encode(text);
      return compress
        ? {
            path,
            raw,
            data: new Uint8Array(deflateRawSync(raw)),
            method: DEFLATED,
          }
        : { path, data: raw };
    }),
  );
}

type Cell = string | number | null;

export function workbookOf(sheets: Record<string, Cell[][]>): Uint8Array {
  const escaped = (text: string) =>
    text.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const cell = (value: Cell) =>
    value === null
      ? '<c/>'
      : typeof value === 'number'
        ? `<c><v>${value}</v></c>`
        : `<c t="inlineStr"><is><t>${escaped(value)}</t></is></c>`;
  return packed(
    workbookFiles(
      Object.fromEntries(
        Object.entries(sheets).map(([name, rows]) => [
          name,
          rows.map((row) => `<row>${row.map(cell).join('')}</row>`).join(''),
        ]),
      ),
      [],
    ),
  );
}
