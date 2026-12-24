import { webAddress } from '../common/web-address';

export const MAIL_COLORS = {
  page: '#F6F0E6',
  card: '#FFFDF8',
  border: '#E0D7C9',
  text: '#102B32',
  muted: '#53676A',
  accent: '#B45E21',
  onAccent: '#FFFDF8',
  header: '#102B32',
  onHeader: '#F6F0E6',
} as const;

export const MAIL_HEADER = {
  path: '/mail/header.png',
  width: 600,
  height: 180,
} as const;

const BRAND = 'Dunari';
const GREETING = 'Olá.';
const CARD_RADIUS = 14;
const CONTROL_RADIUS = 9;
const SANS = "'DM Sans','Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const DISPLAY = "Marcellus,Georgia,'Times New Roman',serif";

export interface MailLayout {
  webUrl: string;
  title: string;
  paragraphs: string[];
  action: { label: string; link: string };
  validity: string;
  footnote: string;
}

export interface MailBody {
  text: string;
  html: string;
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const paragraph = (text: string): string =>
  `<p style="margin:0 0 12px;font-size:16px;line-height:25px;color:${MAIL_COLORS.text};">${escapeHtml(text)}</p>`;

const small = (text: string): string =>
  `<p style="margin:0 0 8px;font-size:13px;line-height:20px;color:${MAIL_COLORS.muted};">${escapeHtml(text)}</p>`;

// Tables and inline styles only: Outlook and Gmail drop the rest.
function renderHtml(layout: MailLayout): string {
  const c = MAIL_COLORS;
  const link = escapeHtml(layout.action.link);
  const image = escapeHtml(webAddress(layout.webUrl, MAIL_HEADER.path));

  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only">
<title>${escapeHtml(layout.title)}</title>
</head>
<body style="margin:0;padding:0;background-color:${c.page};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${c.page}">
<tr><td align="center" style="padding:32px 16px;font-family:${SANS};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${c.card}" style="max-width:${MAIL_HEADER.width}px;border:1px solid ${c.border};border-radius:${CARD_RADIUS}px;overflow:hidden;">
<tr><td bgcolor="${c.header}" style="border-radius:${CARD_RADIUS}px ${CARD_RADIUS}px 0 0;overflow:hidden;">
<img src="${image}" width="${MAIL_HEADER.width}" alt="${BRAND}" style="display:block;width:100%;height:auto;border:0;font-family:${DISPLAY};font-size:26px;line-height:88px;letter-spacing:4px;text-align:center;color:${c.onHeader};">
</td></tr>
<tr><td style="padding:32px 32px 28px;">
<h1 style="margin:0 0 20px;font-family:${DISPLAY};font-size:28px;line-height:34px;font-weight:400;color:${c.text};">${escapeHtml(layout.title)}</h1>
${[GREETING, ...layout.paragraphs].map(paragraph).join('\n')}
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0;">
<tr><td align="center" bgcolor="${c.accent}" style="border-radius:${CONTROL_RADIUS}px;mso-padding-alt:14px 28px;">
<a href="${link}" style="display:inline-block;padding:14px 28px;font-size:16px;line-height:20px;font-weight:600;color:${c.onAccent};text-decoration:none;">${escapeHtml(layout.action.label)}</a>
</td></tr>
</table>
${small(layout.validity)}
<p style="margin:0;font-size:13px;line-height:20px;color:${c.muted};">Se o botão não abrir, copie este endereço:<br><a href="${link}" style="color:${c.accent};word-break:break-all;">${link}</a></p>
<div style="margin:24px 0 16px;border-top:1px solid ${c.border};font-size:0;line-height:0;">&nbsp;</div>
${small(layout.footnote)}
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

function renderText(layout: MailLayout): string {
  return [
    GREETING,
    ...layout.paragraphs,
    `${layout.action.label}:`,
    layout.action.link,
    layout.validity,
    layout.footnote,
    BRAND,
  ].join('\n\n');
}

export function renderMail(layout: MailLayout): MailBody {
  return { text: renderText(layout), html: renderHtml(layout) };
}
