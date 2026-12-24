import { createTransport, type Transporter } from 'nodemailer';
import { intEnv, requireEnv } from '../common/env';
import { MINUTE_MS } from '../common/duration';
import type { MailMessage, MailSender } from './mail-sender';

const IMPLICIT_TLS_PORT = 465;
const TIMEOUT_MS = MINUTE_MS / 2;

export class SmtpMailSender implements MailSender {
  private readonly from = requireEnv('MAIL_FROM');
  private readonly transport: Transporter;

  constructor() {
    const port = intEnv('SMTP_PORT', 587);
    this.transport = createTransport({
      host: requireEnv('SMTP_HOST'),
      port,
      secure: port === IMPLICIT_TLS_PORT,
      requireTLS: true,
      auth: {
        user: requireEnv('SMTP_USER'),
        pass: requireEnv('SMTP_PASSWORD'),
      },
      connectionTimeout: TIMEOUT_MS,
      greetingTimeout: TIMEOUT_MS,
      socketTimeout: TIMEOUT_MS,
      disableFileAccess: true,
      disableUrlAccess: true,
    });
  }

  async send({ to, subject, text, html }: MailMessage): Promise<void> {
    await this.transport.sendMail({ from: this.from, to, subject, text, html });
  }
}
