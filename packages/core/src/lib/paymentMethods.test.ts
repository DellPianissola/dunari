import type { SpaceMemberView } from '@dunari/contracts/spaces';
import shared from '../../../../shared/payment-methods.json';
import { spent } from '../../testing/budgets';
import { method } from '../../testing/paymentMethods';
import { EVERYONE, monthEntries } from './ledger';
import {
  activeMethods,
  archivedMethods,
  buildMethod,
  closingDayOptions,
  byPaymentMethod,
  closesStatement,
  dueExpenses,
  emptyMethodForm,
  methodCaption,
  methodFormOf,
  methodLabel,
  NOT_SET,
  paidWithOptions,
  methodOf,
  methodRestoreRefusal,
  methodWrite,
  offeredMethods,
  PAYMENT_TEXTS,
  statementShift,
} from './paymentMethods';

const MEMBERS: SpaceMemberView[] = [
  { userId: 'paul', name: 'Paul', role: 'OWNER', active: true },
  { userId: 'chani', name: 'Chani', role: 'MEMBER', active: true },
  { userId: 'left', name: 'Duncan', role: 'MEMBER', active: false },
];

const form = (over = {}) => ({
  name: ' Nubank ',
  color: 'plum' as const,
  owner: EVERYONE,
  closingDay: '',
  ...over,
});

describe('closingDayOptions', () => {
  it('offers every day a card can close on', () => {
    const days = closingDayOptions();
    expect(days).toHaveLength(31);
    expect([days[0], days[30]]).toEqual([
      { value: '1', label: '1' },
      { value: '31', label: '31' },
    ]);
  });
});

describe('payment methods', () => {
  const pix = method({ id: 'pix', name: 'Pix', position: 1 });
  const old = method({
    id: 'old',
    name: 'Antigo',
    position: 2,
    archived: true,
  });
  const gone = method({ id: 'gone', position: 3, deleted: true });
  const all = [old, pix, method(), gone];

  it('lists the active ones in order, the archived apart, and none deleted', () => {
    expect(activeMethods(all).map(({ id }) => id)).toEqual(['card', 'pix']);
    expect(archivedMethods(all).map(({ id }) => id)).toEqual(['old']);
  });

  it('offers the active ones and the archived one an expense already has', () => {
    expect(offeredMethods(all, null).map(({ id }) => id)).toEqual([
      'card',
      'pix',
    ]);
    expect(offeredMethods(all, 'old').map(({ id }) => id)).toEqual([
      'card',
      'pix',
      'old',
    ]);
  });

  it('finds one by id, and none for an expense without it', () => {
    expect(methodOf(all, 'pix')).toBe(pix);
    expect(methodOf(all, null)).toBeUndefined();
    expect(methodOf(all, undefined)).toBeUndefined();
  });

  it.each(shared.statement)(
    'moves a purchase on day $day of a card that closes on $closingDay by $shift',
    ({ day, closingDay, shift }) => {
      expect(statementShift(day, closingDay)).toBe(shift);
    },
  );

  it('knows which ones close a statement, and leaves their expenses out of what is due', () => {
    const card = method({ closingDay: 20 });
    expect(closesStatement([card, pix], 'card')).toBe(true);
    expect(closesStatement([card, pix], 'pix')).toBe(false);
    expect(closesStatement([card, pix], null)).toBe(false);
    const expenses = [
      spent({ id: 'a', paidWithId: 'card' }),
      spent({ id: 'b', paidWithId: 'pix' }),
      spent({ id: 'c' }),
    ];
    expect(dueExpenses(expenses, [card, pix]).map(({ id }) => id)).toEqual([
      'b',
      'c',
    ]);
  });

  it('starts a form with a colour not in use', () => {
    expect(emptyMethodForm([method({ color: 'copper' })])).toEqual({
      name: '',
      color: 'sand',
      owner: EVERYONE,
      closingDay: '',
    });
  });

  it('reopens one as it was typed, and one of who left as of everyone', () => {
    expect(
      methodFormOf(method({ ownerId: 'paul', closingDay: 20 }), MEMBERS),
    ).toEqual({
      name: 'Nubank',
      color: 'plum',
      owner: 'paul',
      closingDay: '20',
    });
    expect(methodFormOf(method({ ownerId: 'left' }), MEMBERS).owner).toBe(
      EVERYONE,
    );
  });

  it('builds one trimmed, with or without an owner and a closing day', () => {
    expect(buildMethod(form(), [])).toEqual({
      fields: {
        name: 'Nubank',
        color: 'plum',
        ownerId: null,
        closingDay: null,
        archived: false,
      },
    });
    expect(
      buildMethod(form({ owner: 'paul', closingDay: ' 20 ' }), []),
    ).toMatchObject({ fields: { ownerId: 'paul', closingDay: 20 } });
  });

  it.each([
    [{ name: ' ' }, 'Informe o nome'],
    [
      { name: 'x'.repeat(shared.nameMaxLength + 1) },
      `Nome com até ${shared.nameMaxLength} caracteres`,
    ],
    [{ closingDay: '0' }, 'Dia entre 1 e 31'],
    [{ closingDay: '32' }, 'Dia entre 1 e 31'],
    [{ closingDay: 'x' }, 'Dia entre 1 e 31'],
  ])('refuses %p', (over, missing) => {
    expect(buildMethod(form(over), [])).toEqual({ missing });
  });

  it('refuses the name of another active one, and takes its own and an archived one', () => {
    const taken = { missing: PAYMENT_TEXTS.nameTaken };
    expect(buildMethod(form({ name: 'NUBANK' }), all)).toEqual(taken);
    expect(buildMethod(form(), all, method())).toHaveProperty('fields');
    expect(buildMethod(form({ name: 'Antigo' }), all)).toHaveProperty('fields');
    expect(methodRestoreRefusal(all, old)).toBeNull();
    expect(
      methodRestoreRefusal(
        [...all, method({ id: 'new', name: 'antigo' })],
        old,
      ),
    ).toBe(PAYMENT_TEXTS.nameTaken);
  });

  it('archives and restores one keeping the rest', () => {
    const card = method({ ownerId: 'paul', closingDay: 20 });
    expect(methodWrite(card, true)).toEqual({
      name: 'Nubank',
      color: 'plum',
      ownerId: 'paul',
      closingDay: 20,
      archived: true,
    });
  });

  it('says whose it is and when it closes', () => {
    expect(methodCaption(method(), MEMBERS)).toBe('');
    expect(methodLabel(method(), MEMBERS)).toBe('Nubank');
    expect(
      paidWithOptions([method(), method({ id: 'old', archived: true })], null),
    ).toEqual([
      { value: NOT_SET, label: 'Não informar' },
      { value: 'card', label: 'Nubank' },
    ]);
    expect(methodLabel(method({ ownerId: 'chani' }), MEMBERS)).toBe(
      'Nubank · Chani',
    );
    expect(methodCaption(method({ ownerId: 'paul' }), MEMBERS)).toBe('Paul');
    expect(
      methodCaption(method({ ownerId: 'left', closingDay: 20 }), MEMBERS),
    ).toBe('Ex-membro · Fecha dia 20');
  });

  it('totals the month by what it was paid with, leaving out what has none', () => {
    const entries = monthEntries(
      [
        spent({ id: 'a', totalCents: 30000, paidWithId: 'card' }),
        spent({ id: 'b', totalCents: 10000, paidWithId: 'card' }),
        spent({ id: 'c', totalCents: 10000, paidWithId: 'pix' }),
        spent({ id: 'd', totalCents: 99900 }),
      ],
      '2026-03',
    );
    expect(
      byPaymentMethod(entries, all).map(({ item, cents, percent }) => ({
        id: item.id,
        cents,
        percent,
      })),
    ).toEqual([
      { id: 'card', cents: 40000, percent: 80 },
      { id: 'pix', cents: 10000, percent: 20 },
    ]);
  });
});
