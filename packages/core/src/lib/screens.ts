import type { SyncStatus } from '../sync/spaceStore';
import { GOAL_TEXTS } from './goals';
import { monthLabel, type YearMonth } from './month';
import { counted } from './text';

export const SCREENS = [
  { key: 'month', label: 'Visão mensal' },
  { key: 'entries', label: 'Lançamentos' },
  { key: 'year', label: 'Visão anual' },
  { key: 'goals', label: GOAL_TEXTS.screen },
] as const;

export type ScreenKey = (typeof SCREENS)[number]['key'];

export const SCREEN_LABELS = Object.fromEntries(
  SCREENS.map(({ key, label }) => [key, label]),
) as Record<ScreenKey, string>;

export const SCREEN_TEXTS = {
  back: 'Voltar',
  hideValues: 'Ocultar valores',
  accumulated: 'Saldo acumulado',
  incomes: 'Entradas',
  expenses: 'Gastos',
  balance: 'Saldo do mês',
  carried: 'Segue no mês que vem',
  byCategory: 'Gastos por categoria',
  byMember: 'Quem gastou',
  biggest: 'Maiores gastos',
  entriesOfMonth: 'Gastos do mês',
  day: 'Dia',
  category: 'Categoria',
  amount: 'Valor',
  accumulatedShort: 'Acumulado',
  monthByMonth: 'Mês a mês',
  monthIncomes: 'Entradas do mês',
  nextPayment: 'Próximo pagamento',
  inMonth: 'no mês',
  noExpenses: 'Nenhum gasto neste mês.',
  noIncomes: 'Nenhuma entrada neste mês.',
  noDue: 'Nenhuma conta com dia de vencimento.',
  yearBalance: 'Saldo do ano',
  month: 'Mês',
  previousMonth: 'Mês anterior',
  nextMonth: 'Mês seguinte',
  previousYear: 'Ano anterior',
  nextYear: 'Ano seguinte',
  syncOffline: 'Sem conexão. As mudanças serão enviadas quando ela voltar.',
  syncFailed: 'Não foi possível sincronizar.',
  loadFailed: 'Não foi possível carregar seus dados.',
  openFailed: 'Não foi possível abrir. Tente de novo.',
  loadOffline: 'Sem conexão. Não foi possível carregar seus dados.',
  info: 'Informação',
  mainNav: 'Principal',
  theme: 'Tema',
  themeLight: 'Claro',
  themeDark: 'Escuro',
  themeSystem: 'Sistema',
} as const;

export type SyncNoticeKind = 'offline' | 'failed' | 'pending';

export interface SyncNotice {
  kind: SyncNoticeKind;
  text: string;
}

export function entryCount(count: number): string {
  return counted(count, 'lançamento', 'lançamentos');
}

export function entryCountIn(count: number, month: YearMonth): string {
  return `${entryCount(count)} em ${monthLabel(month).toLowerCase()}`;
}

export function unsentChanges(pending: number): string {
  return pending === 1
    ? 'Há 1 mudança não enviada.'
    : `Há ${pending} mudanças não enviadas.`;
}

export function syncNotice(sync: {
  status: SyncStatus;
  pending: number;
}): SyncNotice | null {
  const unsent = sync.pending > 0 ? unsentChanges(sync.pending) : null;
  if (sync.status === 'offline') {
    return { kind: 'offline', text: SCREEN_TEXTS.syncOffline };
  }
  if (sync.status === 'failed') {
    return {
      kind: 'failed',
      text: [SCREEN_TEXTS.syncFailed, unsent].filter(Boolean).join(' '),
    };
  }
  return unsent ? { kind: 'pending', text: unsent } : null;
}
