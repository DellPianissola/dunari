import type { PublicUser } from '@dunari/contracts/auth';
import { readRecord, writeRecord } from '../localRecord';
import { coreConfig, type LocalStore } from '../runtime';

const OWNER_KEY = 'owner';
const USER_KEY = 'user';

let claimed: LocalStore | undefined;

export function accountStore(): LocalStore | undefined {
  return claimed;
}

async function claim(userId: string): Promise<void> {
  const local = coreConfig().localStore;
  try {
    if (local && (await local.read(OWNER_KEY)) !== userId) {
      await local.clear();
      await local.write(OWNER_KEY, userId);
    }
    claimed = local;
  } catch {
    claimed = undefined;
  }
}

export async function keepUser(user: PublicUser): Promise<void> {
  await claim(user.id);
  if (claimed)
    await writeRecord(claimed, USER_KEY, user).catch(() => undefined);
}

export async function restoreUser(): Promise<PublicUser | null> {
  const local = coreConfig().localStore;
  const user = await readRecord<PublicUser>(local, USER_KEY);
  claimed = user ? local : undefined;
  return user;
}

export async function forgetUser(): Promise<void> {
  claimed = undefined;
  await coreConfig()
    .localStore?.remove(USER_KEY)
    .catch(() => undefined);
}

export async function wipeLocal(): Promise<void> {
  claimed = undefined;
  await coreConfig()
    .localStore?.clear()
    .catch(() => undefined);
}
