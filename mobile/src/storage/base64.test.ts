import { fromBase64, toBase64 } from './base64';

const CASES = [
  ['', ''],
  ['a', 'YQ=='],
  ['ab', 'YWI='],
  ['abc', 'YWJj'],
  ['Salário · Sofá', 'U2Fsw6FyaW8gwrcgU29mw6E='],
  ['{"n":"São João 🎉"}', 'eyJuIjoiU8OjbyBKb8OjbyDwn46JIn0='],
];

describe('base64', () => {
  it.each(CASES)('encodes %p', (value, encoded) => {
    expect(toBase64(value)).toBe(encoded);
  });

  it.each(CASES)('reads %p back', (value, encoded) => {
    expect(fromBase64(encoded)).toBe(value);
  });
});
