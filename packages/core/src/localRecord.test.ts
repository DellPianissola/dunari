import { readRecord, writeRecord } from './localRecord';
import { createMemoryLocalStore } from './runtime';

describe('local records', () => {
  it('reads back what was written', async () => {
    const local = createMemoryLocalStore();
    await writeRecord(local, 'k', { a: 1 });

    expect(await readRecord(local, 'k')).toEqual({ a: 1 });
    expect(await readRecord(local, 'other')).toBeNull();
  });

  it.each([
    ['another format version', JSON.stringify({ version: 0, value: 1 })],
    ['something that is not a record', 'not json'],
  ])('reads %s as nothing saved', async (_case, raw) => {
    const local = createMemoryLocalStore();
    await local.write('k', raw);

    expect(await readRecord(local, 'k')).toBeNull();
  });

  it('reads nothing without a device, or from one that fails', async () => {
    const broken = {
      ...createMemoryLocalStore(),
      read: async () => {
        throw new Error('disk');
      },
    };

    expect(await readRecord(undefined, 'k')).toBeNull();
    expect(await readRecord(broken, 'k')).toBeNull();
  });
});
