import type {
  AssistantMessagesPayload,
  AssistantStatus as AssistantStatusContract,
  AssistantStreamEvent as AssistantStreamEventContract,
} from '../../../packages/contracts/src/assistant';
import type { HealthStatus as HealthContract } from '../../../packages/contracts/src/health';
import type {
  AccountTokenPayload,
  EmailPayload,
  LoginPayload,
  PasswordConfirmationPayload,
  PublicUser as PublicUserContract,
  RefreshedTokens as RefreshedTokensContract,
  RefreshPayload,
  RegisterPayload,
  ResetPasswordPayload,
  SessionTokens as SessionTokensContract,
} from '../../../packages/contracts/src/auth';
import type {
  ChangeFeed as ChangeFeedContract,
  ChangeOperation as ChangeOperationContract,
  PushChangesPayload,
  PushChangesResult as PushChangesResultContract,
} from '../../../packages/contracts/src/ledger';
import type {
  CreatedInvite as CreatedInviteContract,
  InviteView as InviteViewContract,
  RedeemInvitePayload,
  SpaceView as SpaceViewContract,
  TransferOwnershipPayload,
} from '../../../packages/contracts/src/spaces';
import type {
  CheckoutPayload,
  CheckoutView as CheckoutViewContract,
  SubscriptionView as SubscriptionViewContract,
} from '../../../packages/contracts/src/subscription';
import type {
  AssistantMessagesDto,
  AssistantStreamEvent,
} from '../assistant/assistant.controller';
import type { AssistantStatus } from '../assistant/assistant.service';
import type {
  PublicUser,
  RefreshedTokens,
  SessionTokens,
} from '../auth/auth.service';
import type {
  AccountTokenDto,
  EmailDto,
  LoginDto,
  RefreshDto,
  RegisterDto,
  ResetPasswordDto,
} from '../auth/dto';
import type { PasswordConfirmationDto } from '../credentials/dto';
import type { HealthStatus } from '../health/health.controller';
import type { PushChangesDto } from '../ledger/changes.controller';
import type { ChangeFeed } from '../ledger/change-feed';
import type { PushChangesResult } from '../ledger/changes.service';
import type { ChangeOperation } from '../ledger/domain/operations';
import type { RedeemInviteDto, TransferOwnershipDto } from '../spaces/dto';
import type { CreatedInvite, InviteView } from '../spaces/invites.service';
import type { SpaceView } from '../spaces/spaces.service';
import type { CheckoutDto } from '../subscriptions/dto';
import type {
  CheckoutView,
  SubscriptionView,
} from '../subscriptions/subscriptions.service';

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
  assistantStatus: true satisfies ResponseFits<
    AssistantStatus,
    AssistantStatusContract
  >,
  assistantEvent: true satisfies ResponseFits<
    AssistantStreamEvent,
    AssistantStreamEventContract
  >,
  assistantMessages: true satisfies RequestFits<
    AssistantMessagesPayload,
    AssistantMessagesDto
  >,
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
  inviteView: true satisfies ResponseFits<InviteView, InviteViewContract>,
  createdInvite: true satisfies ResponseFits<
    CreatedInvite,
    CreatedInviteContract
  >,
  changeFeed: true satisfies ResponseFits<ChangeFeed, ChangeFeedContract>,
  pushResult: true satisfies ResponseFits<
    PushChangesResult,
    PushChangesResultContract
  >,
  register: true satisfies RequestFits<RegisterPayload, RegisterDto>,
  login: true satisfies RequestFits<LoginPayload, LoginDto>,
  refresh: true satisfies RequestFits<RefreshPayload, RefreshDto>,
  email: true satisfies RequestFits<EmailPayload, EmailDto>,
  accountToken: true satisfies RequestFits<
    AccountTokenPayload,
    AccountTokenDto
  >,
  resetPassword: true satisfies RequestFits<
    ResetPasswordPayload,
    ResetPasswordDto
  >,
  passwordConfirmation: true satisfies RequestFits<
    PasswordConfirmationPayload,
    PasswordConfirmationDto
  >,
  redeemInvite: true satisfies RequestFits<
    RedeemInvitePayload,
    RedeemInviteDto
  >,
  transferOwnership: true satisfies RequestFits<
    TransferOwnershipPayload,
    TransferOwnershipDto
  >,
  subscription: true satisfies ResponseFits<
    SubscriptionView,
    SubscriptionViewContract
  >,
  checkoutView: true satisfies ResponseFits<CheckoutView, CheckoutViewContract>,
  checkout: true satisfies RequestFits<CheckoutPayload, CheckoutDto>,
  pushChanges: true satisfies RequestFits<PushChangesPayload, PushChangesDto>,
  operation: true satisfies RequestFits<
    ChangeOperationContract,
    ChangeOperation
  >,
};

it('is checked by the compiler', () => {
  expect(Object.values(PAIRS).every(Boolean)).toBe(true);
});
