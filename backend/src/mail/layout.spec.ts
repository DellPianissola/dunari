import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import tokens from '../../../brand/tokens.json';
import {
  MAIL_COLORS,
  MAIL_HEADER,
  type MailLayout,
  renderMail,
} from './layout';

const LAYOUT: MailLayout = {
  webUrl: 'https://dunari.test/',
  title: 'Título',
  paragraphs: ['<b>Primeiro</b> & "segundo".'],
  action: { label: 'Abrir', link: 'https://dunari.test/x?a=1&b=2#token=abc' },
  validity: 'Vale por 1 hora.',
  footnote: 'Ignore.',
};
const PNG_SIZE_OFFSET = 16;

describe('mail layout', () => {
  it('uses the colours of brand/tokens.json', () => {
    const { light, palette } = tokens;
    expect(MAIL_COLORS).toEqual({
      page: light.background,
      card: light.surface,
      border: light.border,
      text: light.text,
      muted: light.muted,
      accent: light.accent,
      onAccent: light.onAccent,
      header: palette.petrol,
      onHeader: palette.ivory,
    });
  });

  it('points at a header the web serves, at twice its size', () => {
    const png = readFileSync(
      join(__dirname, '../../../web/public', MAIL_HEADER.path),
    );
    expect(png.readUInt32BE(PNG_SIZE_OFFSET)).toBe(MAIL_HEADER.width * 2);
    expect(png.readUInt32BE(PNG_SIZE_OFFSET + 4)).toBe(MAIL_HEADER.height * 2);
    expect(renderMail(LAYOUT).html).toContain(
      'src="https://dunari.test/mail/header.png"',
    );
  });

  it('names the brand where images are blocked', () => {
    expect(renderMail(LAYOUT).html).toContain('alt="Dunari"');
  });

  it('puts the link on the button and as an address to copy', () => {
    const link = 'https://dunari.test/x?a=1&amp;b=2#token=abc';
    const { html } = renderMail(LAYOUT);
    expect(html.split(`href="${link}"`)).toHaveLength(3);
    expect(html).toContain(`>${link}</a>`);
  });

  it('escapes the text it is given', () => {
    const { html } = renderMail(LAYOUT);
    expect(html).toContain(
      '&lt;b&gt;Primeiro&lt;/b&gt; &amp; &quot;segundo&quot;.',
    );
    expect(html).not.toContain('<b>');
  });

  it('says the same in plain text, with the link on its own line', () => {
    expect(renderMail(LAYOUT).text.split('\n\n')).toEqual([
      'Olá.',
      ...LAYOUT.paragraphs,
      'Abrir:',
      LAYOUT.action.link,
      'Vale por 1 hora.',
      'Ignore.',
      'Dunari',
    ]);
  });
});
