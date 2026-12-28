import { describe, expect, it } from 'vitest';
import { readSheets, type Sheet } from '@dunari/core/lib/sheetRead';
import { sheetTemplate } from '@dunari/core/lib/sheetTemplate';
import { categoryHex, THEMES } from '../../../brand/theme';
import { readWorkbook } from './xlsx';
import { writeWorkbook } from './xlsxWrite';
import { crc32 } from '@dunari/core/lib/zip';

const read = (bytes: Uint8Array) => readWorkbook(bytes.buffer as ArrayBuffer);

describe('writeWorkbook', () => {
  it('writes what the reader reads back', async () => {
    const sheets = [
      {
        name: 'Março',
        rows: [['Nome', null, 'Valor'], [], ['A & <B>', null, 9.9]],
      },
      { name: 'Vazia', rows: [] },
    ];

    expect(await read(writeWorkbook(sheets))).toEqual(sheets);
  });

  it('reaches the columns past Z', async () => {
    const cells = Array.from({ length: 28 }, (_, at) => at);

    const [sheet] = await read(
      writeWorkbook([{ name: 'Maio', rows: [cells] }]),
    );

    expect(sheet.rows[0]).toEqual(cells);
  });

  it('writes the template the import opens', async () => {
    const template = sheetTemplate(['Mercado', 'Lazer']);
    const texts = (sheets: Sheet[]) =>
      sheets.map(({ name, rows }) => ({
        name,
        rows: rows.flatMap((cells, row) =>
          Array.from(cells, (cell, column) =>
            typeof cell === 'string' ? [`${row}:${column}:${cell}`] : [],
          ).flat(),
        ),
      }));

    const written = await read(writeWorkbook(template));

    expect(texts(written)).toEqual(texts(template));
    expect(readSheets(written, 2026)).toEqual(readSheets(template, 2026));
  });

  it('does not take a category for the title of a list', async () => {
    const written = await read(
      writeWorkbook(sheetTemplate(['Investimentos', 'Entradas'])),
    );

    expect(readSheets(written, 2026)).toMatchObject({
      incomes: [],
      investments: [],
      skipped: 0,
    });
  });

  it('carries the widths, merged cells, formulas and lists of the template', () => {
    const xml = new TextDecoder().decode(writeWorkbook(sheetTemplate(['Pet'])));

    expect(xml).toContain('<mergeCell ref="B2:F3"/>');
    expect(xml).toContain('<f>SUM(F9:F20)</f><v>0</v>');
    expect(xml).toContain('<col min="2" max="2" width="24" customWidth="1"/>');
    expect(xml).toContain('<formula1>$P$9:$P$9</formula1>');
    expect(xml).toContain('showGridLines="0"');
    expect(xml).toContain('fullCalcOnLoad="1"');
  });

  it('gives each cell the look of its role', () => {
    const xml = new TextDecoder().decode(writeWorkbook(sheetTemplate()));
    const styles = new DOMParser().parseFromString(
      xml.slice(xml.indexOf('<styleSheet'), xml.indexOf('</styleSheet>') + 13),
      'application/xml',
    );
    const pick = (tag: string, at: number) =>
      styles.getElementsByTagName(tag)[0].children[at];
    const lookOf = (cell: string) => {
      const xf = pick(
        'cellXfs',
        Number(new RegExp(`<c r="${cell}" s="(\\d+)"`).exec(xml)?.[1]),
      );
      const format = [...styles.getElementsByTagName('numFmt')].find(
        (item) => item.getAttribute('numFmtId') === xf.getAttribute('numFmtId'),
      );
      return {
        bold: pick(
          'fonts',
          Number(xf.getAttribute('fontId')),
        ).innerHTML.includes('<b'),
        fill:
          pick('fills', Number(xf.getAttribute('fillId')))
            .getElementsByTagName('fgColor')[0]
            ?.getAttribute('rgb') ?? null,
        format: format?.getAttribute('formatCode') ?? null,
      };
    };

    expect(lookOf('F9')).toEqual({
      bold: false,
      fill: `FF${THEMES.light.surface.slice(1)}`,
      format: '"R$" #,##0.00',
    });
    expect(lookOf('I9').format).toBe('dd/mm');
    expect(lookOf('R9').format).toBe('0.0%');
    expect(lookOf('B7')).toEqual({
      bold: true,
      fill: `FF${categoryHex('sky', 'light').slice(1)}`,
      format: null,
    });
    expect(lookOf('H3')).toMatchObject({ bold: true, format: '"R$" #,##0.00' });
    expect(lookOf('B2')).toEqual({ bold: true, fill: null, format: null });
  });

  it('signs each file with the checksum spreadsheet apps demand', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });
});
