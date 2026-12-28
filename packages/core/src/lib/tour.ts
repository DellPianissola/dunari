import { BULK_TEXTS } from './bulkEntries';
import { SCREEN_TEXTS } from './screens';

export const TOUR_TEXTS = {
  open: 'Ver o guia',
  next: 'Próximo',
  back: 'Voltar',
  skip: 'Pular',
  done: 'Concluir',
} as const;

export const TOUR_STEPS = [
  {
    key: 'screens',
    title: 'Telas',
    body: 'O mês em resumo, a lista de lançamentos, o ano inteiro e as metas.',
  },
  {
    key: 'period',
    title: SCREEN_TEXTS.month,
    body: 'Tudo o que aparece é do mês escolhido aqui.',
  },
  {
    key: 'expense',
    title: BULK_TEXTS.title,
    body: 'Gasto à vista, parcelado ou de todo mês, entrada, ou o extrato do banco.',
  },
  {
    key: 'accumulated',
    title: SCREEN_TEXTS.accumulated,
    body: 'O que sobrou até este mês, somando os anteriores.',
  },
  {
    key: 'summary',
    title: 'Resumo do mês',
    body: 'Entradas, gastos e o saldo, antes e depois das metas.',
  },
  {
    key: 'incomes',
    title: SCREEN_TEXTS.monthIncomes,
    body: 'Salário e tudo o mais que entrar.',
  },
  {
    key: 'account',
    title: 'Conta',
    body: 'Convide alguém para o espaço, edite as categorias e importe uma planilha.',
  },
] as const;

export type TourStep = (typeof TOUR_STEPS)[number];
export type TourStepKey = TourStep['key'];

export function tourStepsFor(has: (key: TourStepKey) => boolean): TourStep[] {
  return TOUR_STEPS.filter(({ key }) => has(key));
}

export function tourProgress(index: number, total: number): string {
  return `${index + 1} de ${total}`;
}

export interface TourBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface TourSize {
  width: number;
  height: number;
}

export interface TourRoom {
  gap: number;
  margin: number;
}

const clamp = (value: number, low: number, high: number) =>
  Math.max(low, Math.min(value, Math.max(low, high)));

export function tourPlacement(
  target: TourBox,
  card: TourSize,
  viewport: TourSize,
  { gap, margin }: TourRoom,
): { top: number; left: number } {
  const bottom = target.top + target.height;
  const right = target.left + target.width;
  const centredLeft = target.left + target.width / 2 - card.width / 2;
  const centredTop = target.top + target.height / 2 - card.height / 2;
  const tall = card.height + gap + margin;
  const wide = card.width + gap + margin;

  const sides = [
    {
      slack: viewport.height - bottom - tall,
      top: bottom + gap,
      left: centredLeft,
    },
    {
      slack: target.top - tall,
      top: target.top - gap - card.height,
      left: centredLeft,
    },
    {
      slack: viewport.width - right - wide,
      top: centredTop,
      left: right + gap,
    },
    {
      slack: target.left - wide,
      top: centredTop,
      left: target.left - gap - card.width,
    },
  ];
  const side =
    sides.find(({ slack }) => slack >= 0) ??
    sides.reduce((best, next) => (next.slack > best.slack ? next : best));

  return {
    top: Math.round(
      clamp(side.top, margin, viewport.height - margin - card.height),
    ),
    left: Math.round(
      clamp(side.left, margin, viewport.width - margin - card.width),
    ),
  };
}
