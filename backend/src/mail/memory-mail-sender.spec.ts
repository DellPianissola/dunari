import { MEMORY_OUTBOX_LIMIT, MemoryMailSender } from './memory-mail-sender';

const message = (to: string, subject = 'Assunto') => ({
  to,
  subject,
  text: 'Texto',
  html: '<p>Texto</p>',
});

describe('MemoryMailSender', () => {
  it('answers the messages sent to one address, in order', async () => {
    const sender = new MemoryMailSender();
    await sender.send(message('paul@dunari.test', 'Primeiro'));
    await sender.send(message('chani@dunari.test'));
    await sender.send(message('paul@dunari.test', 'Segundo'));

    expect(
      sender.sentTo('paul@dunari.test').map(({ subject }) => subject),
    ).toEqual(['Primeiro', 'Segundo']);
  });

  it('drops the oldest message past the limit', async () => {
    const sender = new MemoryMailSender();
    await sender.send(message('old@dunari.test'));
    for (let sent = 0; sent < MEMORY_OUTBOX_LIMIT; sent += 1) {
      await sender.send(message('new@dunari.test'));
    }

    expect(sender.sentTo('old@dunari.test')).toEqual([]);
    expect(sender.sentTo('new@dunari.test')).toHaveLength(MEMORY_OUTBOX_LIMIT);
  });

  it('writes nothing to the log', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map(
      (level) => jest.spyOn(console, level).mockImplementation(() => undefined),
    );
    const write = jest.spyOn(process.stdout, 'write');
    await new MemoryMailSender().send(message('paul@dunari.test'));

    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
    expect(write).not.toHaveBeenCalled();
    jest.restoreAllMocks();
  });
});
