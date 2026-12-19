export type Probe = () => Promise<unknown>;

function withinTime(probe: Probe, timeoutMs: number): Promise<unknown> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('timeout')), timeoutMs);
  });
  return Promise.race([Promise.resolve().then(probe), timeout]).finally(() =>
    clearTimeout(timer),
  );
}

export async function failingProbes(
  probes: Record<string, Probe>,
  timeoutMs: number,
): Promise<string[]> {
  const names = Object.keys(probes);
  const results = await Promise.allSettled(
    names.map((name) => withinTime(probes[name], timeoutMs)),
  );
  return names.filter((_, index) => results[index].status === 'rejected');
}
