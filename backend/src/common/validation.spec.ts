import { LoginDto, RegisterDto } from '../auth/dto';
import { ChangesQueryDto, PushChangesDto } from '../ledger/changes.controller';
import { UNKNOWN_FIELD, validationPipe } from './validation';

const ENGLISH =
  /\b(must|should|property|is not|an? (string|email|integer|array))\b/i;

async function messagesFor(
  metatype: new () => object,
  value: unknown,
  type: 'body' | 'query' = 'body',
): Promise<string[]> {
  const refused = await validationPipe()
    .transform(value, { type, metatype })
    .then(
      () => null,
      (error: { getResponse(): { message: string[] } }) => error,
    );
  return refused ? refused.getResponse().message : [];
}

describe('validation messages', () => {
  it('answers an unknown field with one pt-BR message', async () => {
    const body = {
      name: 'Paul',
      email: 'paul@dunari.test',
      password: 'dunas2026',
      role: 'admin',
      plan: 'pro',
    };
    expect(await messagesFor(RegisterDto, body)).toEqual([UNKNOWN_FIELD]);
  });

  it.each<[string, new () => object, unknown, 'body' | 'query']>([
    ['an empty register', RegisterDto, {}, 'body'],
    [
      'a register of the wrong types',
      RegisterDto,
      { name: 1, email: 2 },
      'body',
    ],
    ['an empty login', LoginDto, { session: 'tab' }, 'body'],
    [
      'operations that are not a list',
      PushChangesDto,
      { operations: 1 },
      'body',
    ],
    ['a negative cursor', ChangesQueryDto, { since: '-1' }, 'query'],
    ['a cursor above int4', ChangesQueryDto, { since: '2147483648' }, 'query'],
  ])('keeps %s out of English', async (_, metatype, value, type) => {
    const messages = await messagesFor(metatype, value, type);
    expect(messages.length).toBeGreaterThan(0);
    for (const message of messages) expect(message).not.toMatch(ENGLISH);
  });

  it('lets a valid body through', async () => {
    const body = { email: 'paul@dunari.test', password: 'dunas2026' };
    expect(await messagesFor(LoginDto, body)).toEqual([]);
  });
});
