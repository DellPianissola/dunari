import { packed, workbookFiles, workbookOf } from '../../testing/workbook';
import {
  isZip,
  readWorkbook,
  UnreadableWorkbook,
  WORKBOOK_LIMITS,
} from './workbook';

const ROWS = `
  <row r="2">
    <c r="C2" t="s"><v>0</v></c>
    <c r="H2" t="s"><v>1</v></c>
  </row>
  <row r="4">
    <c r="C4" t="s"><v>2</v></c>
    <c r="F4"><v>46095</v></c>
    <c r="G4" t="inlineStr"><is><t>Lazer</t></is></c>
  </row>`;
const FILES = workbookFiles({ Março: ROWS }, ['Nome', 'Valor', 'Internet']);

describe('readWorkbook', () => {
  it.each([true, false])(
    'reads a workbook with nothing but its own code (compressed: %s)',
    async (compress) => {
      const [sheet] = await readWorkbook(packed(FILES, compress));
      expect(sheet.name).toBe('Março');
      expect(sheet.rows[1][7]).toBe('Valor');
      expect(sheet.rows[3].slice(2, 7)).toEqual([
        'Internet',
        null,
        null,
        46095,
        'Lazer',
      ]);
    },
  );

  it('reads a workbook that sits in the middle of a bigger buffer', async () => {
    const file = workbookOf({ Extrato: [['Data', 'Valor']] });
    const wide = new Uint8Array(file.length + 16);
    wide.set(file, 8);
    const [sheet] = await readWorkbook(wide.subarray(8, 8 + file.length));
    expect(sheet.rows).toEqual([['Data', 'Valor']]);
  });

  it('refuses what grows past the room it may take', async () => {
    const limits = { ...WORKBOOK_LIMITS, inflatedBytes: 200 };
    await expect(readWorkbook(packed(FILES), limits)).rejects.toThrow(
      UnreadableWorkbook,
    );
  });

  it('refuses a zip that is not a workbook', async () => {
    await expect(readWorkbook(packed({ 'a.txt': 'oi' }))).rejects.toThrow(
      UnreadableWorkbook,
    );
  });

  it('tells a zip from other files by its first bytes', () => {
    expect(isZip(packed(FILES))).toBe(true);
    expect(isZip(new TextEncoder().encode('Data;Valor\n'.repeat(4)))).toBe(
      false,
    );
  });
});
