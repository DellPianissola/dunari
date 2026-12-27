import type { SpaceView } from '@dunari/contracts/spaces';
import shared from '../../../../shared/invite-code.json';
import {
  inviteCodeFromFragment,
  inviteLink,
  inviteMessage,
  isFullSpace,
  leaveRefusal,
  memberRows,
  normalizeInviteCode,
  unsentHold,
  writtenCode,
} from './members';

const space = (over: Partial<SpaceView> = {}): SpaceView => ({
  id: 's',
  name: 'Casa',
  role: 'OWNER',
  members: [
    { userId: 'paul', name: 'Paul', role: 'OWNER', active: true },
    { userId: 'chani', name: 'Chani', role: 'MEMBER', active: true },
    { userId: 'alia', name: 'Alia', role: 'MEMBER', active: true },
    { userId: 'duncan', name: 'Duncan', role: 'MEMBER', active: false },
  ],
  ...over,
});

describe('invite code', () => {
  it.each(shared.cases)('reads "$input" as $code', ({ input, code }) => {
    expect(normalizeInviteCode(input)).toBe(code);
  });

  it('is written in two groups', () => {
    expect(writtenCode('K7MQ2XHB')).toBe('K7MQ-2XHB');
  });
});

describe('invite link', () => {
  const LINK = 'https://dunari.test/convite#codigo=K7MQ2XHB';

  it('carries the code in the fragment, which no server sees', () => {
    expect(inviteLink('https://dunari.test', 'K7MQ2XHB')).toBe(LINK);
  });

  it.each([
    ['#codigo=K7MQ2XHB', 'K7MQ2XHB'],
    ['#codigo=k7mq-2xhb', 'K7MQ2XHB'],
    ['#codigo=K7MQ2XH0', null],
    ['#token=K7MQ2XHB', null],
    ['', null],
  ])('reads the fragment "%s" as %s', (fragment, code) => {
    expect(inviteCodeFromFragment(fragment)).toBe(code);
  });

  it('is passed on with the code, for whoever opens the app instead', () => {
    expect(inviteMessage('https://dunari.test', 'K7MQ2XHB')).toBe(
      `${LINK}\nCódigo: K7MQ-2XHB`,
    );
    expect(inviteMessage(null, 'K7MQ2XHB')).toBe('K7MQ-2XHB');
  });
});

describe('memberRows', () => {
  it('lists the active ones, owner first, and lets the owner manage the others', () => {
    expect(
      memberRows(space(), 'paul').map((row) => [
        row.member.userId,
        row.caption,
        row.manageable,
      ]),
    ).toEqual([
      ['paul', 'Dono · você', false],
      ['alia', null, true],
      ['chani', null, true],
    ]);
  });

  it('gives a plain member nobody to manage', () => {
    const rows = memberRows(space({ role: 'MEMBER' }), 'chani');
    expect(rows.some((row) => row.manageable)).toBe(false);
    expect(rows.find((row) => row.self)?.caption).toBe('você');
  });
});

describe('leaving and room', () => {
  it('keeps the owner in until the ownership is handed over', () => {
    expect(leaveRefusal(space())).toBe(
      'Você é o dono. Passe a posse antes de sair.',
    );
    expect(leaveRefusal(space({ role: 'MEMBER' }))).toBeNull();
    expect(leaveRefusal(space({ members: space().members.slice(0, 1) }))).toBe(
      'Só você está neste espaço: não há para quem passar a posse.',
    );
  });

  it('is full at the shared cap of active members', () => {
    const member = (index: number) => ({
      userId: `m${index}`,
      name: `M${index}`,
      role: 'MEMBER' as const,
      active: index < 10,
    });
    const crowd = Array.from({ length: 11 }, (_, index) => member(index));
    expect(isFullSpace(space({ members: crowd }))).toBe(true);
    expect(isFullSpace(space({ members: crowd.slice(1) }))).toBe(false);
  });
});

describe('unsentHold', () => {
  it('asks to wait only while something is unsent', () => {
    expect(unsentHold(0)).toBeNull();
    expect(unsentHold(2)).toBe(
      'Há 2 mudanças não enviadas. Espere o envio para trocar, entrar ou sair de um espaço.',
    );
  });
});
