import { mailSenderFromEnv } from './mail.module';
import { MemoryMailSender } from './memory-mail-sender';
import { SmtpMailSender } from './smtp-mail-sender';

describe('mail sender from the environment', () => {
  const before = { ...process.env };
  afterEach(() => {
    process.env = { ...before };
  });

  it('keeps the messages in memory outside production', () => {
    expect(
      mailSenderFromEnv({ MAIL_TRANSPORT: 'memory', NODE_ENV: 'development' }),
    ).toBeInstanceOf(MemoryMailSender);
  });

  it('sends by SMTP when asked to', () => {
    Object.assign(process.env, {
      MAIL_FROM: 'nao-responda@dunari.test',
      SMTP_HOST: 'smtp.dunari.test',
      SMTP_USER: 'dunari',
      SMTP_PASSWORD: 'segredo',
    });
    expect(
      mailSenderFromEnv({ MAIL_TRANSPORT: 'smtp', NODE_ENV: 'production' }),
    ).toBeInstanceOf(SmtpMailSender);
  });

  it('refuses to boot in production with the memory sender', () => {
    expect(() =>
      mailSenderFromEnv({ MAIL_TRANSPORT: 'memory', NODE_ENV: 'production' }),
    ).toThrow(/production/);
  });

  it.each([undefined, '', 'pombo'])(
    'refuses to boot with the transport %p',
    (transport) => {
      expect(() => mailSenderFromEnv({ MAIL_TRANSPORT: transport })).toThrow(
        /MAIL_TRANSPORT/,
      );
    },
  );
});
