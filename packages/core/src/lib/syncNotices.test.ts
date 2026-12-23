import { discardedNotice, rejectedNotice } from './syncNotices';

describe('discardedNotice', () => {
  it('agrees in number', () => {
    expect(discardedNotice(1)).toBe(
      '1 mudança esperou mais de 30 dias sem conexão e foi descartada.',
    );
    expect(discardedNotice(3)).toBe(
      '3 mudanças esperaram mais de 30 dias sem conexão e foram descartadas.',
    );
  });
});

describe('rejectedNotice', () => {
  it('gives the reason alone for one change and counts the others', () => {
    expect(rejectedNotice('Categoria não encontrada.', 1)).toBe(
      'Categoria não encontrada.',
    );
    expect(rejectedNotice('Categoria não encontrada.', 3)).toBe(
      'Categoria não encontrada. 3 mudanças não entraram.',
    );
  });
});
