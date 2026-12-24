import { Module } from '@nestjs/common';
import { MAIL_SENDER, type MailSender } from './mail-sender';
import { MemoryMailSender } from './memory-mail-sender';
import { SmtpMailSender } from './smtp-mail-sender';

export const MEMORY_TRANSPORT = 'memory';
export const SMTP_TRANSPORT = 'smtp';

export function mailSenderFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): MailSender {
  const transport = env.MAIL_TRANSPORT;
  if (transport === SMTP_TRANSPORT) return new SmtpMailSender();
  if (transport !== MEMORY_TRANSPORT) {
    throw new Error(
      `MAIL_TRANSPORT must be "${SMTP_TRANSPORT}" or "${MEMORY_TRANSPORT}".`,
    );
  }
  if (env.NODE_ENV === 'production') {
    throw new Error(
      `MAIL_TRANSPORT=${MEMORY_TRANSPORT} delivers nothing and is refused in production.`,
    );
  }
  return new MemoryMailSender();
}

@Module({
  providers: [{ provide: MAIL_SENDER, useFactory: () => mailSenderFromEnv() }],
  exports: [MAIL_SENDER],
})
export class MailModule {}
