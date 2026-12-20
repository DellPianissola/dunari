import { discardedNotice } from './syncNotices';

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
