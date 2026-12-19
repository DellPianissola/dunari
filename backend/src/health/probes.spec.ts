import { failingProbes } from './probes';

const never = () => new Promise<void>(() => {});

describe('failingProbes', () => {
  it('names nothing when every probe answers in time', async () => {
    const probes = {
      database: () => Promise.resolve(),
      storage: () => Promise.resolve(),
    };
    expect(await failingProbes(probes, 50)).toEqual([]);
  });

  it('names the probe that failed', async () => {
    const probes = {
      database: () => Promise.reject(new Error('down')),
      storage: () => Promise.resolve(),
    };
    expect(await failingProbes(probes, 50)).toEqual(['database']);
  });

  it('names the probe that did not answer in time', async () => {
    const probes = { database: () => Promise.resolve(), storage: never };
    expect(await failingProbes(probes, 20)).toEqual(['storage']);
  });

  it('names a probe that throws before returning a promise', async () => {
    const probes = {
      database: (): Promise<void> => {
        throw new Error('no pool');
      },
    };
    expect(await failingProbes(probes, 20)).toEqual(['database']);
  });
});
