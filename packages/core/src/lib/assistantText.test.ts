import { richText } from './assistantText';

const plain = (text: string) => ({ text, mark: null });

describe('richText', () => {
  it('marks bold, highlight, positive and negative terms', () => {
    expect(
      richText(
        'Você gastou ==R$ 930== em **Compras**: ++abaixo++ e !!acima!!.',
      ),
    ).toEqual([
      {
        kind: 'text',
        spans: [
          plain('Você gastou '),
          { text: 'R$ 930', mark: 'highlight' },
          plain(' em '),
          { text: 'Compras', mark: 'bold' },
          plain(': '),
          { text: 'abaixo', mark: 'positive' },
          plain(' e '),
          { text: 'acima', mark: 'negative' },
          plain('.'),
        ],
      },
    ]);
  });

  it('splits lines and list items, dropping blank lines', () => {
    expect(richText('Resumo:\n\n- **Moradia**\n• Compras\n')).toEqual([
      { kind: 'text', spans: [plain('Resumo:')] },
      { kind: 'item', spans: [{ text: 'Moradia', mark: 'bold' }] },
      { kind: 'item', spans: [plain('Compras')] },
    ]);
  });

  it('keeps a mark that is still arriving', () => {
    expect(richText('Total: **R$ 1.2')).toEqual([
      {
        kind: 'text',
        spans: [plain('Total: '), { text: 'R$ 1.2', mark: 'bold' }],
      },
    ]);
  });

  it('leaves punctuation that only looks like a mark', () => {
    expect(richText('Boa!! Quer ver 2 ++ 2 == 4?')).toEqual([
      { kind: 'text', spans: [plain('Boa!! Quer ver 2 ++ 2 == 4?')] },
    ]);
    expect(richText('Olá!!')).toEqual([
      { kind: 'text', spans: [plain('Olá!!')] },
    ]);
  });

  it('does not nest: another marker inside a mark is text', () => {
    expect(richText('**a ==b== c**')).toEqual([
      { kind: 'text', spans: [{ text: 'a ==b== c', mark: 'bold' }] },
    ]);
  });
});
