// localeCompare with a locale builds a collator per call: ~1 ms each on Hermes.
const collator = new Intl.Collator('pt-BR');

export const compareText = (a: string, b: string): number =>
  collator.compare(a, b);

export function plainText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

export function counted(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}
