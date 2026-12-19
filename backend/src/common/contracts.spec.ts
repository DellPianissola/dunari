import type { HealthStatus as HealthContract } from '../../../packages/contracts/src/health';
import type { HealthStatus } from '../health/health.controller';

type Serialized<T> = T extends Date
  ? string
  : T extends (infer U)[]
    ? Serialized<U>[]
    : T extends object
      ? { [K in keyof T]: Serialized<T[K]> }
      : T;

export type ResponseFits<Response, Contract> =
  Serialized<Response> extends Contract ? true : never;
export type RequestFits<Contract, Dto> = Contract extends Dto ? true : never;

// Checked by the compiler: a pair that stops fitting fails `tsc --noEmit` on its own line.
const PAIRS = {
  health: true satisfies ResponseFits<HealthStatus, HealthContract>,
};

it('is checked by the compiler', () => {
  expect(Object.values(PAIRS).every(Boolean)).toBe(true);
});
