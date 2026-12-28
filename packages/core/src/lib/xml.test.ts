import { allNodes, parseXml } from './xml';

describe('parseXml', () => {
  it('reads the tree with attributes, texts and entities', () => {
    const root = parseXml(
      `<?xml version="1.0"?><!-- nota --><a x="1" r:id='rId&amp;2'><b>Bar &amp; Caf&#233; &#x41;&lt;</b><b/><c><![CDATA[1 < 2]]></c></a>`,
    );
    const [a] = root.children;
    expect(a.attributes).toEqual({ x: '1', 'r:id': 'rId&2' });
    expect(a.children.map(({ tag, text }) => [tag, text])).toEqual([
      ['b', 'Bar & Café A<'],
      ['b', ''],
      ['c', '1 < 2'],
    ]);
  });

  it('finds a tag at any depth, in order, whatever prefix it carries', () => {
    const root = parseXml(
      '<x:a><x:t>1</x:t><b><t>2</t><skip><t>3</t></skip></b><t>4</t></x:a>',
    );
    expect(allNodes(root, 't').map(({ text }) => text)).toEqual([
      '1',
      '2',
      '3',
      '4',
    ]);
    expect(allNodes(root, 't', 'skip').map(({ text }) => text)).toEqual([
      '1',
      '2',
      '4',
    ]);
  });

  it('survives a tag closed twice', () => {
    expect(parseXml('<a>1</a></a><b>2</b>').children.map((n) => n.tag)).toEqual(
      ['a', 'b'],
    );
  });
});
