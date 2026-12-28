export interface XmlNode {
  tag: string;
  attributes: Record<string, string>;
  children: XmlNode[];
  text: string;
}

const TOKEN =
  /<!\[CDATA\[([\s\S]*?)\]\]>|<!--[\s\S]*?-->|<[?!][^>]*>|<(\/?)([^\s>/]+)([^>]*?)(\/?)>|([^<]+)/g;
const ATTRIBUTE = /([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
const ENTITY = /&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi;
const NAMED: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

const plain = (text: string): string =>
  text.replace(ENTITY, (whole, name: string) => {
    const key = name.toLowerCase();
    if (key in NAMED) return NAMED[key];
    const point = key.startsWith('#x')
      ? parseInt(key.slice(2), 16)
      : Number(key.slice(1));
    return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : whole;
  });

const localName = (name: string): string => name.slice(name.indexOf(':') + 1);

export function parseXml(text: string): XmlNode {
  const root: XmlNode = { tag: '', attributes: {}, children: [], text: '' };
  const open = [root];
  for (const token of text.matchAll(TOKEN)) {
    const [, cdata, closing, name, rest, selfClosing, loose] = token;
    const top = open[open.length - 1];
    if (cdata !== undefined) top.text += cdata;
    else if (loose !== undefined) top.text += plain(loose);
    else if (name === undefined) continue;
    else if (closing) {
      if (open.length > 1) open.pop();
    } else {
      const node: XmlNode = {
        tag: localName(name),
        attributes: Object.fromEntries(
          [...rest.matchAll(ATTRIBUTE)].map(([, key, double, single]) => [
            key,
            plain(double ?? single),
          ]),
        ),
        children: [],
        text: '',
      };
      top.children.push(node);
      if (!selfClosing) open.push(node);
    }
  }
  return root;
}

export function allNodes(
  node: XmlNode,
  tag: string,
  except?: string,
): XmlNode[] {
  return node.children.flatMap((child) =>
    child.tag === except
      ? []
      : [
          ...(child.tag === tag ? [child] : []),
          ...allNodes(child, tag, except),
        ],
  );
}
