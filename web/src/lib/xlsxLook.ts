import type {
  TemplateStyle,
  TemplateTone,
} from '@dunari/core/lib/sheetTemplate';
import {
  categoryHex,
  type CategoryColorKey,
  THEMES,
} from '../../../brand/theme';

const SHEET_FONT = 'Calibri';
const SIZE = { body: 11, tile: 14, title: 24 };
const MONEY = '"R$" #,##0.00';
const DAY = 'dd/mm';
const PERCENT = '0.0%';
const FIRST_CUSTOM_FORMAT = 164;
const TONES: Record<TemplateTone, CategoryColorKey> = {
  fixed: 'sky',
  card: 'rose',
  debit: 'olive',
  income: 'sage',
  investment: 'teal',
  category: 'slate',
};

interface Look {
  bold?: boolean;
  size?: number;
  ink?: string;
  fill?: string;
  edge?: boolean;
  format?: string;
  align?: 'left' | 'center' | 'right';
}

const { text, muted, surface, surfaceRaised, border, onAccent } = THEMES.light;
const band = (tone: TemplateTone): Look => ({
  bold: true,
  ink: onAccent,
  fill: categoryHex(TONES[tone], 'light'),
  align: 'center',
});
const total: Look = { bold: true, fill: surfaceRaised, edge: true };
const field: Look = { fill: surface, edge: true };

const LOOKS: Record<TemplateStyle, Look> = {
  title: { bold: true, size: SIZE.title, align: 'left' },
  tileLabel: { bold: true, ink: muted, fill: surfaceRaised, align: 'center' },
  tileMoney: {
    bold: true,
    size: SIZE.tile,
    fill: surfaceRaised,
    format: MONEY,
    align: 'center',
  },
  header: { ...total, align: 'center' },
  text: field,
  money: { ...field, format: MONEY },
  date: { ...field, format: DAY, align: 'center' },
  percent: { ...field, format: PERCENT },
  totalLabel: total,
  totalMoney: { ...total, format: MONEY },
  'band:fixed': band('fixed'),
  'band:card': band('card'),
  'band:debit': band('debit'),
  'band:income': band('income'),
  'band:investment': band('investment'),
  'band:category': band('category'),
};

const argb = (hex: string): string => `FF${hex.slice(1).toUpperCase()}`;

function indexed(parts: string[]): (part: string) => number {
  return (part) => {
    const at = parts.indexOf(part);
    return at < 0 ? parts.push(part) - 1 : at;
  };
}

export function sheetLook(namespace: string): {
  xml: string;
  styleOf: (style: TemplateStyle) => number;
} {
  const fonts: string[] = [];
  const fills = [
    '<fill><patternFill patternType="none"/></fill>',
    '<fill><patternFill patternType="gray125"/></fill>',
  ];
  const borders = [
    '<border><left/><right/><top/><bottom/><diagonal/></border>',
  ];
  const formats: string[] = [];
  const font = indexed(fonts);
  const fill = indexed(fills);
  const edge = indexed(borders);
  const format = indexed(formats);
  const fontOf = (look: Look) =>
    font(
      `<font>${look.bold ? '<b/>' : ''}<sz val="${look.size ?? SIZE.body}"/><color rgb="${argb(look.ink ?? text)}"/><name val="${SHEET_FONT}"/></font>`,
    );
  const side = `style="thin"><color rgb="${argb(border)}"/>`;
  const plain = `<xf numFmtId="0" fontId="${fontOf({})}" fillId="0" borderId="0"`;
  const names = Object.keys(LOOKS) as TemplateStyle[];
  const xfs = names.map((name) => {
    const look = LOOKS[name];
    const filled = look.fill
      ? fill(
          `<fill><patternFill patternType="solid"><fgColor rgb="${argb(look.fill)}"/></patternFill></fill>`,
        )
      : 0;
    const edged = look.edge
      ? edge(
          `<border><left ${side}</left><right ${side}</right><top ${side}</top><bottom ${side}</bottom><diagonal/></border>`,
        )
      : 0;
    const formatted = look.format
      ? FIRST_CUSTOM_FORMAT + format(look.format)
      : 0;
    return `<xf numFmtId="${formatted}" fontId="${fontOf(look)}" fillId="${filled}" borderId="${edged}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"${look.align ? ` horizontal="${look.align}"` : ''}/></xf>`;
  });
  const listed = (tag: string, parts: string[]) =>
    `<${tag} count="${parts.length}">${parts.join('')}</${tag}>`;
  const numFmts = formats.map(
    (code, at) =>
      `<numFmt numFmtId="${FIRST_CUSTOM_FORMAT + at}" formatCode="${code.replace(/"/g, '&quot;')}"/>`,
  );
  return {
    xml: `<styleSheet xmlns="${namespace}">${listed('numFmts', numFmts)}${listed('fonts', fonts)}${listed('fills', fills)}${listed('borders', borders)}${listed('cellStyleXfs', [`${plain}/>`])}${listed('cellXfs', [`${plain} xfId="0"/>`, ...xfs])}${listed('cellStyles', ['<cellStyle name="Normal" xfId="0" builtinId="0"/>'])}</styleSheet>`,
    styleOf: (style) => names.indexOf(style) + 1,
  };
}
