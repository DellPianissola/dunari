import { decodeText } from './decodeText';
import { inflate } from './inflate';
import type { Sheet, SheetCell } from './sheetRead';
import { allNodes, parseXml, type XmlNode } from './xml';

export const WORKBOOK_LIMITS = {
  fileBytes: 20 * 1024 * 1024,
  inflatedBytes: 120 * 1024 * 1024,
  rows: 20_000,
  columns: 256,
} as const;

export type WorkbookLimits = {
  [Limit in keyof typeof WORKBOOK_LIMITS]: number;
};

export type Inflate = (
  bytes: Uint8Array,
  maxBytes: number,
) => Uint8Array | Promise<Uint8Array>;

const ZIP_START = 0x04034b50;
const END_OF_DIRECTORY = 0x06054b50;
const DIRECTORY_ENTRY = 0x02014b50;
const END_SIZE = 22;
const DIRECTORY_HEADER = 46;
const LOCAL_HEADER = 30;
const STORED = 0;
const DEFLATED = 8;
const WORKBOOK = 'xl/workbook.xml';
const RELATIONS = 'xl/_rels/workbook.xml.rels';
const STRINGS = 'xl/sharedStrings.xml';

const CELL_REFERENCE = /^([A-Z]{1,3})\d+$/;

interface Entry {
  method: number;
  size: number;
  inflated: number;
  offset: number;
}

interface Budget {
  left: number;
}

export class UnreadableWorkbook extends Error {}

const viewOf = (bytes: Uint8Array): DataView =>
  new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

export const isZip = (bytes: Uint8Array): boolean =>
  bytes.byteLength >= END_SIZE &&
  viewOf(bytes).getUint32(0, true) === ZIP_START;

function entriesOf(bytes: Uint8Array): Map<string, Entry> {
  const view = viewOf(bytes);
  let end = view.byteLength - END_SIZE;
  while (end >= 0 && view.getUint32(end, true) !== END_OF_DIRECTORY) end -= 1;
  if (end < 0) throw new UnreadableWorkbook();

  const entries = new Map<string, Entry>();
  let at = view.getUint32(end + 16, true);
  for (let left = view.getUint16(end + 10, true); left > 0; left -= 1) {
    if (view.getUint32(at, true) !== DIRECTORY_ENTRY) break;
    const nameLength = view.getUint16(at + 28, true);
    const name = decodeText(
      bytes.subarray(at + DIRECTORY_HEADER, at + DIRECTORY_HEADER + nameLength),
    );
    entries.set(name, {
      method: view.getUint16(at + 10, true),
      size: view.getUint32(at + 20, true),
      inflated: view.getUint32(at + 24, true),
      offset: view.getUint32(at + 42, true),
    });
    at +=
      DIRECTORY_HEADER +
      nameLength +
      view.getUint16(at + 30, true) +
      view.getUint16(at + 32, true);
  }
  return entries;
}

async function fileText(
  bytes: Uint8Array,
  entry: Entry,
  budget: Budget,
  unpack: Inflate,
): Promise<string> {
  if (entry.inflated > budget.left) throw new UnreadableWorkbook();
  const view = viewOf(bytes);
  const start =
    entry.offset +
    LOCAL_HEADER +
    view.getUint16(entry.offset + 26, true) +
    view.getUint16(entry.offset + 28, true);
  const packed = bytes.subarray(start, start + entry.size);
  if (entry.method !== STORED && entry.method !== DEFLATED) {
    throw new UnreadableWorkbook();
  }
  const whole =
    entry.method === STORED ? packed : await unpack(packed, budget.left);
  budget.left -= whole.byteLength;
  return decodeText(whole);
}

const textIn = (node: XmlNode): string =>
  allNodes(node, 't', 'rPh')
    .map((part) => part.text)
    .join('');

function columnOf(reference: string): number | null {
  const letters = CELL_REFERENCE.exec(reference)?.[1];
  if (!letters) return null;
  let column = 0;
  for (const letter of letters) {
    column = column * 26 + letter.charCodeAt(0) - 64;
  }
  return column - 1;
}

function cellValue(cell: XmlNode, strings: string[]): SheetCell {
  const type = cell.attributes.t;
  if (type === 'inlineStr') return textIn(cell);
  const raw = allNodes(cell, 'v')[0]?.text ?? '';
  if (raw === '' || type === 'e') return null;
  if (type === 's') return strings[Number(raw)] ?? null;
  if (type === 'str') return raw;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

function rowsOf(
  sheet: XmlNode,
  strings: string[],
  limits: WorkbookLimits,
): SheetCell[][] {
  const rows: SheetCell[][] = [];
  allNodes(sheet, 'row').forEach((row, order) => {
    const at = Number(row.attributes.r ?? order + 1) - 1;
    if (!Number.isInteger(at) || at < 0 || at >= limits.rows) return;
    const cells: SheetCell[] = [];
    allNodes(row, 'c').forEach((cell, position) => {
      const reference = cell.attributes.r;
      const column = reference ? columnOf(reference) : position;
      if (column === null || column >= limits.columns) return;
      const value = cellValue(cell, strings);
      if (value === null) return;
      while (cells.length < column) cells.push(null);
      cells[column] = value;
    });
    while (rows.length < at) rows.push([]);
    rows[at] = cells;
  });
  return rows;
}

export async function readWorkbook(
  bytes: Uint8Array,
  limits: WorkbookLimits = WORKBOOK_LIMITS,
  unpack: Inflate = inflate,
): Promise<Sheet[]> {
  if (bytes.byteLength > limits.fileBytes || bytes.byteLength < END_SIZE) {
    throw new UnreadableWorkbook();
  }
  const budget: Budget = { left: limits.inflatedBytes };
  try {
    const entries = entriesOf(bytes);
    const read = async (name: string): Promise<XmlNode | null> => {
      const entry = entries.get(name);
      return entry
        ? parseXml(await fileText(bytes, entry, budget, unpack))
        : null;
    };
    const workbook = await read(WORKBOOK);
    const relations = await read(RELATIONS);
    if (!workbook || !relations) throw new UnreadableWorkbook();

    const strings = allNodes((await read(STRINGS)) ?? parseXml(''), 'si').map(
      textIn,
    );
    const targets = new Map(
      allNodes(relations, 'Relationship').map(({ attributes }) => [
        attributes.Id,
        (attributes.Target ?? '').replace(/^\/?(xl\/)?/, 'xl/'),
      ]),
    );
    const sheets: Sheet[] = [];
    for (const { attributes } of allNodes(workbook, 'sheet')) {
      const target = targets.get(attributes['r:id']);
      const content = target ? await read(target) : null;
      if (!content) continue;
      sheets.push({
        name: attributes.name ?? '',
        rows: rowsOf(content, strings, limits),
      });
    }
    return sheets;
  } catch {
    throw new UnreadableWorkbook();
  }
}
