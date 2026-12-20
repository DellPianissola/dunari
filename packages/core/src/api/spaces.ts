import type {
  ChangeFeed,
  ChangeOperation,
  PushChangesResult,
} from '@dunari/contracts/ledger';
import type { SpaceView } from '@dunari/contracts/spaces';
import { api } from './client';

export type * from '@dunari/contracts/ledger';
export type * from '@dunari/contracts/spaces';

export function listSpaces(): Promise<SpaceView[]> {
  return api('/spaces');
}

export function pullChanges(
  spaceId: string,
  since: number,
): Promise<ChangeFeed> {
  return api(`/spaces/${spaceId}/changes?since=${since}`);
}

export function pushChanges(
  spaceId: string,
  operations: ChangeOperation[],
): Promise<PushChangesResult> {
  return api(`/spaces/${spaceId}/changes`, {
    method: 'POST',
    body: { operations },
  });
}
