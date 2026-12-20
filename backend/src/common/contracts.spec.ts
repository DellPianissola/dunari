import type { HealthStatus as HealthContract } from '../../../packages/contracts/src/health';
import type {
  LoginPayload,
  PublicUser as PublicUserContract,
  RefreshedTokens as RefreshedTokensContract,
  RefreshPayload,
  RegisterPayload,
  SessionTokens as SessionTokensContract,
} from '../../../packages/contracts/src/auth';
import type {
  ChangeFeed as ChangeFeedContract,
  ChangeOperation as ChangeOperationContract,
  PushChangesPayload,
  PushChangesResult as PushChangesResultContract,
} from '../../../packages/contracts/src/ledger';
import type { SpaceView as SpaceViewContract } from '../../../packages/contracts/src/spaces';
import type {
  PublicUser,
  RefreshedTokens,
  SessionTokens,
} from '../auth/auth.service';
import type { LoginDto, RefreshDto, RegisterDto } from '../auth/dto';
import type { HealthStatus } from '../health/health.controller';
import type { PushChangesDto } from '../ledger/changes.controller';
import type { ChangeFeed, PushChangesResult } from '../ledger/changes.service';
import type { ChangeOperation } from '../ledger/domain/operations';
import type { SpaceView } from '../spaces/spaces.service';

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

const PAIRS = {
  health: true satisfies ResponseFits<HealthStatus, HealthContract>,
  publicUser: true satisfies ResponseFits<PublicUser, PublicUserContract>,
  sessionTokens: true satisfies ResponseFits<
    SessionTokens,
    SessionTokensContract
  >,
  refreshedTokens: true satisfies ResponseFits<
    RefreshedTokens,
    RefreshedTokensContract
  >,
  spaceView: true satisfies ResponseFits<SpaceView, SpaceViewContract>,
  changeFeed: true satisfies ResponseFits<ChangeFeed, ChangeFeedContract>,
  pushResult: true satisfies ResponseFits<
    PushChangesResult,
    PushChangesResultContract
  >,
  register: true satisfies RequestFits<RegisterPayload, RegisterDto>,
  login: true satisfies RequestFits<LoginPayload, LoginDto>,
  refresh: true satisfies RequestFits<RefreshPayload, RefreshDto>,
  pushChanges: true satisfies RequestFits<PushChangesPayload, PushChangesDto>,
  operation: true satisfies RequestFits<
    ChangeOperationContract,
    ChangeOperation
  >,
};

it('is checked by the compiler', () => {
  expect(Object.values(PAIRS).every(Boolean)).toBe(true);
});
