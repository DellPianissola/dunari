import names from '../../../shared/names.json';
import { hasControlCharacter, sameName } from './text';

describe('hasControlCharacter', () => {
  it.each(['a\u0000b', 'linha\nquebrada', 'tab\tulado', 'del\u007f'])(
    'finds one in %j',
    (text) => {
      expect(hasControlCharacter(text)).toBe(true);
    },
  );

  it('lets accents, emoji and spaces through', () => {
    expect(hasControlCharacter('Pão de açúcar 🥖')).toBe(false);
  });
});

describe('sameName', () => {
  it.each(names.same)('takes %j and %j as one name', (one, other) => {
    expect(sameName(one, other)).toBe(true);
  });

  it.each(names.different)('tells %j from %j', (one, other) => {
    expect(sameName(one, other)).toBe(false);
  });
});
