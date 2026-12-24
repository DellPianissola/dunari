import { createTransport } from 'nodemailer';
import { SmtpMailSender } from './smtp-mail-sender';

jest.mock('nodemailer', () => ({ createTransport: jest.fn() }));

const ENV = {
  MAIL_FROM: 'Dunari <nao-responda@dunari.test>',
  SMTP_HOST: 'smtp.dunari.test',
  SMTP_USER: 'dunari',
  SMTP_PASSWORD: 'segredo',
};
const sendMail = jest.fn().mockResolvedValue({});

describe('SmtpMailSender', () => {
  const before = { ...process.env };

  beforeEach(() => {
    jest.mocked(createTransport).mockReturnValue({ sendMail } as never);
    Object.assign(process.env, ENV);
    delete process.env.SMTP_PORT;
  });
  afterEach(() => {
    process.env = { ...before };
    jest.clearAllMocks();
  });

  it('sends the message from the configured address', async () => {
    const message = {
      to: 'paul@dunari.test',
      subject: 'Oi',
      text: 'Texto',
      html: '<p>Texto</p>',
    };
    await new SmtpMailSender().send(message);
    expect(sendMail).toHaveBeenCalledWith({ from: ENV.MAIL_FROM, ...message });
  });

  it.each([
    [undefined, 587, false],
    ['465', 465, true],
  ])('never sends in the clear with the port %p', (value, port, secure) => {
    if (value) process.env.SMTP_PORT = value;
    new SmtpMailSender();
    expect(createTransport).toHaveBeenCalledWith(
      expect.objectContaining({
        host: ENV.SMTP_HOST,
        port,
        secure,
        requireTLS: true,
        auth: { user: ENV.SMTP_USER, pass: ENV.SMTP_PASSWORD },
      }),
    );
  });

  it.each(Object.keys(ENV))('refuses to start without %s', (name) => {
    delete process.env[name];
    expect(() => new SmtpMailSender()).toThrow(name);
  });
});
