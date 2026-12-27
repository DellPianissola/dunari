import type { SpaceView } from '@dunari/contracts/spaces';
import { writeRecord } from '../localRecord';
import { createMemoryLocalStore } from '../runtime';
import { rememberSpaces, savedSpaces, spacePersistence } from './localSpace';
import type { QueuedOperation, SavedBase } from './spaceStore';

const BASE: SavedBase = {
  cursor: 7,
  data: {
    categories: [],
    expenses: [],
    incomes: [],
    goals: [],
    contributions: [],
    paymentMethods: [],
    budgets: [],
    objectives: [],
    deposits: [],
    openingBalances: [],
  },
};
const QUEUE: QueuedOperation[] = [
  { operation: { type: 'expense.delete', id: 'a', opId: 'op' }, queuedAt: 3 },
];
const space = (id: string) =>
  ({ id, name: id, role: 'OWNER', members: [] }) as SpaceView;

describe('spacePersistence', () => {
  it('reads back what it saved, one space apart from the other', async () => {
    const local = createMemoryLocalStore();
    const one = spacePersistence(local, 'one');
    await one.saveBase(BASE);
    await one.saveQueue(QUEUE);

    expect(await one.load()).toEqual({ base: BASE, queue: QUEUE });
    expect(await spacePersistence(local, 'two').load()).toEqual({
      base: null,
      queue: [],
    });
  });

  it('starts over from a base saved before goals existed, keeping the queue', async () => {
    const local = createMemoryLocalStore();
    await writeRecord(local, 'space.one', {
      cursor: 7,
      data: { categories: [], expenses: [], incomes: [] },
    });
    await spacePersistence(local, 'one').saveQueue(QUEUE);

    expect(await spacePersistence(local, 'one').load()).toEqual({
      base: null,
      queue: QUEUE,
    });
  });

  it('keeps the queue of a space that has no base yet', async () => {
    const local = createMemoryLocalStore();
    await spacePersistence(local, 'one').saveQueue(QUEUE);

    expect(await spacePersistence(local, 'one').load()).toEqual({
      base: null,
      queue: QUEUE,
    });
  });
});

describe('saved spaces', () => {
  it('reads back the spaces it remembered', async () => {
    const local = createMemoryLocalStore();
    expect(await savedSpaces(local)).toBeNull();

    await rememberSpaces(local, [space('one')]);
    expect(await savedSpaces(local)).toEqual([space('one')]);
  });

  it('erases the base and the queue of a space that left the list', async () => {
    const local = createMemoryLocalStore();
    await rememberSpaces(local, [space('one'), space('two')]);
    for (const id of ['one', 'two']) {
      await spacePersistence(local, id).saveBase(BASE);
      await spacePersistence(local, id).saveQueue(QUEUE);
    }
    await rememberSpaces(local, [space('two')]);

    expect(await spacePersistence(local, 'one').load()).toEqual({
      base: null,
      queue: [],
    });
    expect(await spacePersistence(local, 'two').load()).toEqual({
      base: BASE,
      queue: QUEUE,
    });
  });

  it('has nothing without a device', async () => {
    await rememberSpaces(undefined, [space('one')]);

    expect(await savedSpaces(undefined)).toBeNull();
  });
});
