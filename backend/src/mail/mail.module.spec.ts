import { mailSenderFromEnv } from './mail.module';
import { MemoryMailSender } from './memory-mail-sender';

describe('mail sender from the environment', () => {
  it('keeps the messages in memory outside production', () => {
    expect(
      mailSenderFromEnv({ MAIL_TRANSPORT: 'memory', NODE_ENV: 'development' }),
    ).toBeInstanceOf(MemoryMailSender);
  });

  it('refuses to boot in production with the memory sender', () => {
    expect(() =>
      mailSenderFromEnv({ MAIL_TRANSPORT: 'memory', NODE_ENV: 'production' }),
    ).toThrow(/production/);
  });

  it.each([undefined, '', 'smtp'])(
    'refuses to boot with the transport %p',
    (transport) => {
      expect(() => mailSenderFromEnv({ MAIL_TRANSPORT: transport })).toThrow(
        /MAIL_TRANSPORT/,
      );
    },
  );
});
