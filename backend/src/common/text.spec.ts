import { hasControlCharacter } from './text';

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
