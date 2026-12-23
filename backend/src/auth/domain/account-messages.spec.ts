import {
  confirmationMessage,
  passwordResetMessage,
  validFor,
} from './account-messages';

const HOUR_MS = 60 * 60 * 1000;
const LINK = 'https://dunari.test/confirmar-email#token=abc';
const INPUT = { name: 'Chani', link: LINK, validForMs: 48 * HOUR_MS };

describe('account messages', () => {
  it.each([
    [HOUR_MS, '1 hora'],
    [48 * HOUR_MS, '48 horas'],
    [60 * 1000, '1 minuto'],
    [30 * 60 * 1000, '30 minutos'],
    [90 * 60 * 1000, '90 minutos'],
  ])('writes %d ms as "%s"', (ms, text) => {
    expect(validFor(ms)).toBe(text);
  });

  it('asks to confirm the e-mail, by name, with the link and how long it lasts', () => {
    const { subject, text } = confirmationMessage(INPUT);
    expect(subject).toBe('Confirme seu e-mail no Dunari');
    expect(text).toContain('Olá, Chani.');
    expect(text.split('\n')).toContain(LINK);
    expect(text).toContain('vale por 48 horas');
    expect(text).toContain('ignore esta mensagem');
  });

  it('offers the password reset and says the password stays if it was not asked', () => {
    const { subject, text } = passwordResetMessage({
      ...INPUT,
      validForMs: HOUR_MS,
    });
    expect(subject).toBe('Redefina sua senha do Dunari');
    expect(text.split('\n')).toContain(LINK);
    expect(text).toContain('vale por 1 hora');
    expect(text).toContain('sua senha continua a mesma');
  });

  it.each([confirmationMessage, passwordResetMessage])(
    '%p is plain text with no address but the link',
    (build) => {
      const { text } = build(INPUT);
      expect(text).not.toMatch(/<[a-z]/i);
      expect(text.match(/https?:\/\/\S+/g)).toEqual([LINK]);
    },
  );
});
