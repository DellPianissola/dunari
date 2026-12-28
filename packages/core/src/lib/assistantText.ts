export type Mark = 'bold' | 'highlight' | 'positive' | 'negative';

export interface Span {
  text: string;
  mark: Mark | null;
}

export interface TextBlock {
  kind: 'text' | 'item';
  spans: Span[];
}

const MARKS: Record<string, Mark> = {
  '**': 'bold',
  '==': 'highlight',
  '++': 'positive',
  '!!': 'negative',
};
const MARKER = /\*\*|==|\+\+|!!/g;
const ITEM = /^\s*[-•]\s+/;

function spansOf(line: string): Span[] {
  const spans: Span[] = [];
  const push = (text: string, mark: Mark | null) => {
    if (text) spans.push({ text, mark });
  };
  let open: { marker: string; from: number } | null = null;
  let plainFrom = 0;
  for (const found of line.matchAll(MARKER)) {
    const [marker] = found;
    const at = found.index;
    const next = line[at + marker.length];
    if (!open) {
      if (next === undefined || /\s/.test(next)) continue;
      push(line.slice(plainFrom, at), null);
      open = { marker, from: at + marker.length };
    } else if (marker === open.marker && at > open.from) {
      if (/\s/.test(line[at - 1])) continue;
      push(line.slice(open.from, at), MARKS[marker]);
      plainFrom = at + marker.length;
      open = null;
    }
  }
  if (open) push(line.slice(open.from), MARKS[open.marker]);
  else push(line.slice(plainFrom), null);
  return spans;
}

export function richText(text: string): TextBlock[] {
  return text
    .split('\n')
    .filter((line) => line.trim())
    .map((line) =>
      ITEM.test(line)
        ? { kind: 'item', spans: spansOf(line.replace(ITEM, '')) }
        : { kind: 'text', spans: spansOf(line.trim()) },
    );
}
