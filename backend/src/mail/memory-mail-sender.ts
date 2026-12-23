import type { MailMessage, MailSender } from './mail-sender';

export const MEMORY_OUTBOX_LIMIT = 100;

export class MemoryMailSender implements MailSender {
  private readonly outbox: MailMessage[] = [];

  send(message: MailMessage): Promise<void> {
    this.outbox.push(message);
    if (this.outbox.length > MEMORY_OUTBOX_LIMIT) this.outbox.shift();
    return Promise.resolve();
  }

  sentTo(address: string): MailMessage[] {
    return this.outbox.filter((message) => message.to === address);
  }
}
