import { OFFLINE_LIMITS } from './limits';
import { counted } from './text';

export const SYNC_NOTICES = {
  rejected: 'Mudança recusada',
  discarded: 'Mudança descartada',
  notSaved: 'Não deu para guardar no aparelho',
  notSavedDetail:
    'O que você lançar fica só na memória até sincronizar. Mantenha o app aberto.',
} as const;

export function rejectedNotice(reason: string, count: number): string {
  return count === 1
    ? reason
    : `${reason} ${counted(count, 'mudança', 'mudanças')} não entraram.`;
}

export function discardedNotice(count: number): string {
  const days = OFFLINE_LIMITS.queueMaxAgeDays;
  return count === 1
    ? `1 mudança esperou mais de ${days} dias sem conexão e foi descartada.`
    : `${count} mudanças esperaram mais de ${days} dias sem conexão e foram descartadas.`;
}
