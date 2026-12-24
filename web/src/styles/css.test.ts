import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SHEETS = readdirSync('src', { recursive: true, encoding: 'utf-8' })
  .filter((file) => file.endsWith('.css'))
  .map((file) => ({ file, css: readFileSync(join('src', file), 'utf-8') }));

function rulesWith(css: string, declaration: string): string[] {
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([, , body]) => body.includes(declaration))
    .map(([, selector]) => selector);
}

describe('style sheets', () => {
  it.each(SHEETS)('$file takes every colour from the theme', ({ css }) => {
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
  });

  it('never hides the sync notice, whatever the width', () => {
    const app = SHEETS.find(({ file }) => file.endsWith('app.css'));

    expect(rulesWith(app?.css ?? '', 'display: none').join()).not.toContain(
      '.dunari-sync',
    );
  });
});
