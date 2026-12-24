import type { Sheet, SheetCell } from '@dunari/core/lib/sheetRead';

export const WORKBOOK_LIMITS = {
  fileBytes: 20 * 1024 * 1024,
  inflatedBytes: 120 * 1024 * 1024,
  rows: 20_000,
  columns: 256,
} as const;

export type WorkbookLimits = {
  [Limit in keyof typeof WORKBOOK_LIMITS]: number;
};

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

function entriesOf(view: DataView): Map<string, Entry> {
  let end = view.byteLength - END_SIZE;
  while (end >= 0 && view.getUint32(end, true) !== END_OF_DIRECTORY) end -= 1;
  if (end < 0) throw new UnreadableWorkbook();

  const entries = new Map<string, Entry>();
  const decoder = new TextDecoder();
  let at = view.getUint32(end + 16, true);
  for (let left = view.getUint16(end + 10, true); left > 0; left -= 1) {
    if (view.getUint32(at, true) !== DIRECTORY_ENTRY) break;
    const nameLength = view.getUint16(at + 28, true);
    const name = decoder.decode(
      new Uint8Array(view.buffer, at + DIRECTORY_HEADER, nameLength),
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

async function inflate(bytes: Uint8Array, budget: Budget): Promise<Uint8Array> {
  const stream = new DecompressionStream('deflate-raw');
  const writer = stream.writable.getWriter();
  void writer.write(bytes as BufferSource).catch(() => undefined);
  void writer.close().catch(() => undefined);
  const reader = stream.readable.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > budget.left) {
      await reader.cancel().catch(() => undefined);
      throw new UnreadableWorkbook();
    }
    chunks.push(value);
  }
  budget.left -= size;
  const whole = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    whole.set(chunk, at);
    at += chunk.byteLength;
  }
  return whole;
}

async function fileText(
  view: DataView,
  entry: Entry,
  budget: Budget,
): Promise<string> {
  if (entry.inflated > budget.left) throw new UnreadableWorkbook();
  const start =
    entry.offset +
    LOCAL_HEADER +
    view.getUint16(entry.offset + 26, true) +
    view.getUint16(entry.offset + 28, true);
  const bytes = new Uint8Array(view.buffer, start, entry.size);
  if (entry.method === STORED) {
    budget.left -= bytes.byteLength;
    return new TextDecoder().decode(bytes);
  }
  if (entry.method !== DEFLATED) throw new UnreadableWorkbook();
  return new TextDecoder().decode(await inflate(bytes, budget));
}

function xml(text: string): Document {
  return new DOMParser().parseFromString(text, 'application/xml');
}

const all = (node: Document | Element, tag: string): Element[] => [
  ...node.getElementsByTagName(tag),
];

function textIn(node: Element): string {
  return all(node, 't')
    .filter((part) => part.parentElement?.tagName !== 'rPh')
    .map((part) => part.textContent ?? '')
    .join('');
}

function columnOf(reference: string): number | null {
  const letters = CELL_REFERENCE.exec(reference)?.[1];
  if (!letters) return null;
  let column = 0;
  for (const letter of letters) {
    column = column * 26 + letter.charCodeAt(0) - 64;
  }
  return column - 1;
}

function cellValue(cell: Element, strings: string[]): SheetCell {
  const type = cell.getAttribute('t');
  if (type === 'inlineStr') return textIn(cell);
  const raw = all(cell, 'v')[0]?.textContent ?? '';
  if (raw === '' || type === 'e') return null;
  if (type === 's') return strings[Number(raw)] ?? null;
  if (type === 'str') return raw;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

function rowsOf(
  sheet: Document,
  strings: string[],
  limits: WorkbookLimits,
): SheetCell[][] {
  const rows: SheetCell[][] = [];
  all(sheet, 'row').forEach((row, order) => {
    const at = Number(row.getAttribute('r') ?? order + 1) - 1;
    if (!Number.isInteger(at) || at < 0 || at >= limits.rows) return;
    const cells: SheetCell[] = [];
    all(row, 'c').forEach((cell, position) => {
      const reference = cell.getAttribute('r');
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
  buffer: ArrayBuffer,
  limits: WorkbookLimits = WORKBOOK_LIMITS,
): Promise<Sheet[]> {
  if (buffer.byteLength > limits.fileBytes || buffer.byteLength < END_SIZE) {
    throw new UnreadableWorkbook();
  }
  const budget: Budget = { left: limits.inflatedBytes };
  try {
    const view = new DataView(buffer);
    const entries = entriesOf(view);
    const read = async (name: string): Promise<Document | null> => {
      const entry = entries.get(name);
      return entry ? xml(await fileText(view, entry, budget)) : null;
    };
    const workbook = await read(WORKBOOK);
    const relations = await read(RELATIONS);
    if (!workbook || !relations) throw new UnreadableWorkbook();

    const strings = all((await read(STRINGS)) ?? xml('<sst/>'), 'si').map(
      textIn,
    );
    const targets = new Map(
      all(relations, 'Relationship').map((relation) => [
        relation.getAttribute('Id'),
        (relation.getAttribute('Target') ?? '').replace(/^\/?(xl\/)?/, 'xl/'),
      ]),
    );
    const sheets: Sheet[] = [];
    for (const sheet of all(workbook, 'sheet')) {
      const target = targets.get(sheet.getAttribute('r:id'));
      const content = target ? await read(target) : null;
      if (!content) continue;
      sheets.push({
        name: sheet.getAttribute('name') ?? '',
        rows: rowsOf(content, strings, limits),
      });
    }
    return sheets;
  } catch {
    throw new UnreadableWorkbook();
  }
}
