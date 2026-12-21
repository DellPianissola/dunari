export const CATEGORY_COLORS = [
  'copper',
  'sand',
  'teal',
  'sage',
  'rust',
  'plum',
  'sky',
  'olive',
  'rose',
  'slate',
] as const;

export const CATEGORY_ICONS = [
  'home',
  'cart',
  'car',
  'receipt',
  'ticket',
  'utensils',
  'heart',
  'repeat',
  'bag',
  'dots',
] as const;

export const CATEGORY_NAME_MAX_LENGTH = 40;

export interface DefaultCategory {
  name: string;
  color: (typeof CATEGORY_COLORS)[number];
  icon: (typeof CATEGORY_ICONS)[number];
}

export const DEFAULT_CATEGORIES: DefaultCategory[] = [
  { name: 'Moradia', color: 'copper', icon: 'home' },
  { name: 'Mercado', color: 'sand', icon: 'cart' },
  { name: 'Transporte', color: 'teal', icon: 'car' },
  { name: 'Contas', color: 'sky', icon: 'receipt' },
  { name: 'Lazer', color: 'sage', icon: 'ticket' },
  { name: 'Restaurantes', color: 'rust', icon: 'utensils' },
  { name: 'Saúde', color: 'rose', icon: 'heart' },
  { name: 'Assinaturas', color: 'plum', icon: 'repeat' },
  { name: 'Compras', color: 'olive', icon: 'bag' },
  { name: 'Outros', color: 'slate', icon: 'dots' },
];
