import { describe, expect, it } from 'vitest';
import { workbookFiles, zip } from '../../testing/workbook';
import { readWorkbook, UnreadableWorkbook, WORKBOOK_LIMITS } from './xlsx';

const ROWS = `
  <row r="2">
    <c r="C2" t="s"><v>0</v></c>
    <c r="H2" t="s"><v>1</v></c>
  </row>
  <row r="4">
    <c r="C4" t="s"><v>2</v></c>
    <c r="D4" t="str"><f>A1</f><v>(3/10)</v></c>
    <c r="F4"><v>46095</v></c>
    <c r="G4" t="inlineStr"><is><t>Lazer</t></is></c>
    <c r="H4"><f>SUM(A1:A2)</f><v>99.9</v></c>
    <c r="I4" t="e"><v>#REF!</v></c>
    <c r="AA4"><v>7</v></c>
  </row>`;
const FILES = workbookFiles({ Março: ROWS, Vazia: '' }, [
  'Nome',
  'Valor',
  'Internet',
]);

describe('readWorkbook', () => {
  it.each([true, false])(
    'reads names, texts, numbers and cached formulas (compressed: %s)',
    async (compress) => {
      const sheets = await readWorkbook(await zip(FILES, compress));

      expect(sheets.map((sheet) => sheet.name)).toEqual(['Março', 'Vazia']);
      const [, header, blank, row] = sheets[0].rows;
      expect(header[2]).toBe('Nome');
      expect(header[7]).toBe('Valor');
      expect(blank).toEqual([]);
      expect(row.slice(2, 8)).toEqual([
        'Internet',
        '(3/10)',
        null,
        46095,
        'Lazer',
        99.9,
      ]);
      expect(row[26]).toBe(7);
      expect(sheets[1].rows).toEqual([]);
    },
  );

  it('skips a sheet whose file is missing', async () => {
    const { 'xl/worksheets/sheet2.xml': _gone, ...files } = FILES;
    const sheets = await readWorkbook(await zip(files));
    expect(sheets.map((sheet) => sheet.name)).toEqual(['Março']);
  });

  it.each([true, false])(
    'refuses a workbook that opens larger than the ceiling (compressed: %s)',
    async (compress) => {
      const heavy = workbookFiles({ Março: ROWS }, ['x'.repeat(4096)]);
      await expect(
        readWorkbook(await zip(heavy, compress), {
          ...WORKBOOK_LIMITS,
          inflatedBytes: 2048,
        }),
      ).rejects.toBeInstanceOf(UnreadableWorkbook);
    },
  );

  it('leaves out rows and cells that sit outside the grid it reads', async () => {
    const stray = `
      <row r="1"><c r="A1"><v>1</v></c><c r="ZZZ1"><v>2</v></c><c r="a1"><v>3</v></c></row>
      <row r="4000000000"><c r="A4000000000"><v>4</v></c></row>
      <row r="x"><c r="A2"><v>5</v></c></row>`;
    const [sheet] = await readWorkbook(
      await zip(workbookFiles({ Março: stray }, [])),
    );
    expect(sheet.rows).toEqual([[1]]);
  });

  it('joins the runs of a formatted text and drops the phonetic hint', async () => {
    const files = {
      ...workbookFiles(
        { Março: '<row r="1"><c r="A1" t="s"><v>0</v></c></row>' },
        [],
      ),
      'xl/sharedStrings.xml':
        '<sst><si><r><t>Inter</t></r><r><t>net</t></r><rPh><t>ignorado</t></rPh></si></sst>',
    };
    const [sheet] = await readWorkbook(await zip(files));
    expect(sheet.rows).toEqual([['Internet']]);
  });

  it.each([
    [
      'something that is not a zip',
      async () => new TextEncoder().encode('x'.repeat(64)).buffer,
    ],
    ['a zip that is not a workbook', () => zip({ 'readme.txt': 'oi' })],
    [
      'a file above the ceiling',
      async () => new ArrayBuffer(WORKBOOK_LIMITS.fileBytes + 1),
    ],
  ])('refuses %s', async (_, make) => {
    await expect(readWorkbook(await make())).rejects.toBeInstanceOf(
      UnreadableWorkbook,
    );
  });
});
