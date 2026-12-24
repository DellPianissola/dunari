import type { SpaceView } from '@dunari/contracts/spaces';
import { readRecord, writeRecord } from '../localRecord';
import type { LocalStore } from '../runtime';
import type {
  QueuedOperation,
  SavedBase,
  SpacePersistence,
} from './spaceStore';

const SPACES_KEY = 'spaces';
const BASE_VERSION = 2;
const baseKey = (spaceId: string) => `space.${spaceId}`;
const queueKey = (spaceId: string) => `queue.${spaceId}`;

export function spacePersistence(
  local: LocalStore,
  spaceId: string,
): SpacePersistence {
  return {
    load: async () => ({
      base: await readRecord<SavedBase>(local, baseKey(spaceId), BASE_VERSION),
      queue:
        (await readRecord<QueuedOperation[]>(local, queueKey(spaceId))) ?? [],
    }),
    saveBase: (base) =>
      writeRecord(local, baseKey(spaceId), base, BASE_VERSION),
    saveQueue: (queue) => writeRecord(local, queueKey(spaceId), queue),
  };
}

export function savedSpaces(
  local: LocalStore | undefined,
): Promise<SpaceView[] | null> {
  return readRecord<SpaceView[]>(local, SPACES_KEY);
}

export async function rememberSpaces(
  local: LocalStore | undefined,
  spaces: SpaceView[],
): Promise<void> {
  if (!local) return;
  try {
    const left = ((await savedSpaces(local)) ?? []).filter(
      (known) => !spaces.some((space) => space.id === known.id),
    );
    for (const { id } of left) {
      await local.remove(baseKey(id));
      await local.remove(queueKey(id));
    }
    await writeRecord(local, SPACES_KEY, spaces);
  } catch {
    return;
  }
}
