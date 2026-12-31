import { LEDGER_LIMITS } from './limits';

export const CURRENCY = 'R$';

const WITH_COMMA = /^\d{1,3}(\.?\d{3})*(,\d{1,2})?$/;
const WITH_DOT = /^\d+(\.\d{1,2})?$/;

function readCents(text: string): number | null {
  const clean = text.replace(/R\$|\s/g, '');
  let normalized: string;
  if (clean.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(clean)) {
    if (!WITH_COMMA.test(clean)) return null;
    normalized = clean.replace(/\./g, '').replace(',', '.');
  } else if (WITH_DOT.test(clean)) {
    normalized = clean;
  } else {
    return null;
  }
  const [whole, fraction = ''] = normalized.split('.');
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(cents) && cents <= LEDGER_LIMITS.maxCents
    ? cents
    : null;
}

export function parseCents(text: string): number | null {
  const cents = readCents(text);
  return cents !== null && cents > 0 ? cents : null;
}

export function parseSignedCents(text: string): number | null {
  const clean = text.trim();
  const negative = /^[-−]/.test(clean);
  const cents = readCents(negative ? clean.slice(1) : clean);
  if (cents === null) return null;
  return negative && cents > 0 ? -cents : cents;
}

export function formatAmount(cents: number): string {
  const absolute = Math.abs(Math.trunc(cents));
  const whole = String(Math.floor(absolute / 100)).replace(
    /\B(?=(\d{3})+(?!\d))/g,
    '.',
  );
  const fraction = String(absolute % 100).padStart(2, '0');
  return `${cents < 0 ? '-' : ''}${whole},${fraction}`;
}

function oneKey(text: string, before: string): boolean {
  if (text.length <= 1) return true;
  const [short, long] =
    text.length < before.length ? [text, before] : [before, text];
  if (long.length - short.length !== 1) return false;
  const at = [...long].findIndex((char, index) => char !== short[index]);
  return long.slice(0, at) + long.slice(at + 1) === short;
}

export function typedAmount(
  text: string,
  before: string,
  signed = false,
): string {
  if (!oneKey(text, before)) {
    const pasted = signed ? parseSignedCents(text) : readCents(text);
    if (pasted !== null) return pasted === 0 ? '' : formatAmount(pasted);
  }
  const minus = text.match(/[-−]/g)?.length ?? 0;
  const sign = signed && minus % 2 === 1 ? '-' : '';
  let digits = text.replace(/\D/g, '').replace(/^0+/, '');
  while (Number(digits) > LEDGER_LIMITS.maxCents) digits = digits.slice(0, -1);
  return digits === '' ? sign : `${sign}${formatAmount(Number(digits))}`;
}

export function formatCents(cents: number): string {
  const amount = formatAmount(Math.abs(cents));
  return `${cents < 0 ? '-' : ''}${CURRENCY}\u00a0${amount}`;
}

export type Money = (cents: number) => string;

export const HIDDEN_CENTS = `${CURRENCY}\u00a0••••`;

export const hiddenCents: Money = () => HIDDEN_CENTS;

export function percents(parts: number[]): number[] {
  const whole = parts.reduce((total, part) => total + part, 0);
  if (whole <= 0) return parts.map(() => 0);
  const shares = parts.map((part) => Math.floor((part * 100) / whole));
  const left = 100 - shares.reduce((total, share) => total + share, 0);
  parts
    .map((part, index) => ({ index, remainder: (part * 100) % whole }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index)
    .slice(0, left)
    .forEach(({ index }) => {
      shares[index] += 1;
    });
  return shares;
}
