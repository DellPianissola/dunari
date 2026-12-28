import type { Sheet, SheetCell } from '@dunari/core/lib/sheetRead';
import { columnName, type TemplateSheet } from '@dunari/core/lib/sheetTemplate';
import { sheetLook } from './xlsxLook';
import { zip } from '@dunari/core/lib/zip';

export const XLSX_TYPE =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const RELATIONS =
  'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006';
const CONTENT = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
const DECLARATION = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
};

type Written = Sheet & Partial<TemplateSheet>;
interface Cell {
  value: SheetCell;
  style?: number;
  formula?: string;
}

const escaped = (text: string): string =>
  text.replace(/[&<>"]/g, (character) => ESCAPES[character]);

const cellName = (row: number, column: number): string =>
  `${columnName(column)}${row + 1}`;

function cellXml({ value, style, formula }: Cell, reference: string): string {
  const head = `<c r="${reference}"${style ? ` s="${style}"` : ''}`;
  if (formula) return `${head}><f>${escaped(formula)}</f><v>0</v></c>`;
  if (value === null) return style ? `${head}/>` : '';
  return typeof value === 'number'
    ? `${head}><v>${value}</v></c>`
    : `${head} t="inlineStr"><is><t>${escaped(value)}</t></is></c>`;
}

function cellsOf(
  { rows, marks = [] }: Written,
  styleOf: ReturnType<typeof sheetLook>['styleOf'],
): Map<number, Map<number, Cell>> {
  const grid = new Map<number, Map<number, Cell>>();
  const at = (row: number, column: number): Cell => {
    const line = grid.get(row) ?? new Map<number, Cell>();
    grid.set(row, line);
    const cell = line.get(column) ?? { value: null };
    line.set(column, cell);
    return cell;
  };
  rows.forEach((cells, row) =>
    cells.forEach((value, column) => {
      if ((value ?? null) !== null) at(row, column).value = value;
    }),
  );
  for (const { row, column, style, formula, across = 1, down = 1 } of marks) {
    for (let y = row; y < row + down; y += 1) {
      for (let x = column; x < column + across; x += 1) {
        at(y, x).style = styleOf(style);
      }
    }
    if (formula) at(row, column).formula = formula;
  }
  return grid;
}

function sheetXml(sheet: Written, look: ReturnType<typeof sheetLook>): string {
  const { marks = [], widths = [], choices = [] } = sheet;
  const body = [...cellsOf(sheet, look.styleOf)]
    .sort(([a], [b]) => a - b)
    .map(([row, line]) => {
      const written = [...line]
        .sort(([a], [b]) => a - b)
        .map(([column, cell]) => cellXml(cell, cellName(row, column)))
        .join('');
      return written && `<row r="${row + 1}">${written}</row>`;
    })
    .join('');
  const merged = marks
    .filter(({ across = 1, down = 1 }) => across > 1 || down > 1)
    .map(
      ({ row, column, across = 1, down = 1 }) =>
        `<mergeCell ref="${cellName(row, column)}:${cellName(row + down - 1, column + across - 1)}"/>`,
    );
  const columns = widths.map(
    (width, at) =>
      `<col min="${at + 1}" max="${at + 1}" width="${width}" customWidth="1"/>`,
  );
  const lists = choices.map(
    ({ column, from, to, list }) =>
      `<dataValidation type="list" allowBlank="1" showErrorMessage="0" sqref="${cellName(from, column)}:${cellName(to, column)}"><formula1>${escaped(list)}</formula1></dataValidation>`,
  );
  const group = (tag: string, parts: string[], count = true) =>
    parts.length
      ? `<${tag}${count ? ` count="${parts.length}"` : ''}>${parts.join('')}</${tag}>`
      : '';
  return `${DECLARATION}<worksheet xmlns="${MAIN}">${
    marks.length
      ? '<sheetViews><sheetView showGridLines="0" workbookViewId="0"/></sheetViews>'
      : ''
  }${group('cols', columns, false)}<sheetData>${body}</sheetData>${group('mergeCells', merged)}${group('dataValidations', lists)}</worksheet>`;
}

export function writeWorkbook(sheets: Written[]): Uint8Array {
  const numbered = sheets.map((sheet, at) => ({ sheet, id: at + 1 }));
  const look = sheetLook(MAIN);
  const stylesId = `rId${sheets.length + 1}`;
  const files: Record<string, string> = {
    '[Content_Types].xml': `${DECLARATION}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${CONTENT}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${CONTENT}.styles+xml"/>${numbered
      .map(
        ({ id }) =>
          `<Override PartName="/xl/worksheets/sheet${id}.xml" ContentType="${CONTENT}.worksheet+xml"/>`,
      )
      .join('')}</Types>`,
    '_rels/.rels': `${DECLARATION}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${RELATIONS}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${DECLARATION}<workbook xmlns="${MAIN}" xmlns:r="${RELATIONS}"><bookViews><workbookView/></bookViews><sheets>${numbered
      .map(
        ({ sheet, id }) =>
          `<sheet name="${escaped(sheet.name)}" sheetId="${id}" r:id="rId${id}"/>`,
      )
      .join('')}</sheets><calcPr fullCalcOnLoad="1"/></workbook>`,
    'xl/_rels/workbook.xml.rels': `${DECLARATION}<Relationships xmlns="${PACKAGE}/relationships">${numbered
      .map(
        ({ id }) =>
          `<Relationship Id="rId${id}" Type="${RELATIONS}/worksheet" Target="worksheets/sheet${id}.xml"/>`,
      )
      .join(
        '',
      )}<Relationship Id="${stylesId}" Type="${RELATIONS}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': `${DECLARATION}${look.xml}`,
    ...Object.fromEntries(
      numbered.map(({ sheet, id }) => [
        `xl/worksheets/sheet${id}.xml`,
        sheetXml(sheet, look),
      ]),
    ),
  };
  const encoder = new TextEncoder();
  return zip(
    Object.entries(files).map(([path, text]) => ({
      path,
      data: encoder.encode(text),
    })),
  );
}
