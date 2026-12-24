const CONTROL_CHARACTER = /\p{Cc}/u;
const COMBINING_MARK = /[\u0300-\u036f]/g;

export function hasControlCharacter(text: string): boolean {
  return CONTROL_CHARACTER.test(text);
}

export function plainText(text: string): string {
  return text.normalize('NFD').replace(COMBINING_MARK, '').trim().toLowerCase();
}

export function sameName(one: string, other: string): boolean {
  return plainText(one) === plainText(other);
}
