import {
  entryCount,
  entryCountIn,
  SCREEN_LABELS,
  SCREEN_TEXTS,
  SCREENS,
  syncNotice,
  unsentChanges,
} from './screens';

describe('screens', () => {
  it('list the screens with unique keys', () => {
    expect(SCREENS.map((screen) => screen.key)).toEqual([
      'month',
      'entries',
      'year',
      'goals',
    ]);
    expect(SCREENS.every((screen) => screen.label.length > 0)).toBe(true);
  });

  it('names each screen by its key', () => {
    for (const { key, label } of SCREENS) {
      expect(SCREEN_LABELS[key]).toBe(label);
    }
  });

  it('count entries in the singular and in the plural', () => {
    expect(entryCount(0)).toBe('0 lançamentos');
    expect(entryCount(1)).toBe('1 lançamento');
    expect(entryCount(2)).toBe('2 lançamentos');
    expect(entryCountIn(1, '2027-01')).toBe('1 lançamento em janeiro 2027');
    expect(entryCountIn(3, '2026-12')).toBe('3 lançamentos em dezembro 2026');
  });

  it('count what was not sent yet', () => {
    expect(unsentChanges(1)).toBe('Há 1 mudança não enviada.');
    expect(unsentChanges(4)).toBe('Há 4 mudanças não enviadas.');
  });

  it.each([
    [{ status: 'idle', pending: 0 }, null],
    [{ status: 'syncing', pending: 0 }, null],
    [
      { status: 'syncing', pending: 2 },
      { kind: 'pending', text: 'Há 2 mudanças não enviadas.' },
    ],
    [
      { status: 'offline', pending: 0 },
      { kind: 'offline', text: SCREEN_TEXTS.syncOffline },
    ],
    [
      { status: 'offline', pending: 3 },
      { kind: 'offline', text: SCREEN_TEXTS.syncOffline },
    ],
    [
      { status: 'failed', pending: 0 },
      { kind: 'failed', text: SCREEN_TEXTS.syncFailed },
    ],
    [
      { status: 'failed', pending: 1 },
      {
        kind: 'failed',
        text: `${SCREEN_TEXTS.syncFailed} Há 1 mudança não enviada.`,
      },
    ],
  ] as const)('pick the sync notice for %j', (sync, notice) => {
    expect(syncNotice(sync)).toEqual(notice);
  });
});
