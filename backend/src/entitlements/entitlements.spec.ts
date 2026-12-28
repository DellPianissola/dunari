import type { PrismaService } from '../prisma/prisma.service';
import { AccountEntitlements } from './entitlements';

function entitlementsFor(user: { assistantAccess: boolean } | null) {
  const findUnique = jest.fn().mockResolvedValue(user);
  const prisma = { user: { findUnique } } as unknown as PrismaService;
  return { entitlements: new AccountEntitlements(prisma), findUnique };
}

describe('AccountEntitlements', () => {
  it('lets every account write while the ledger is free', async () => {
    const { entitlements, findUnique } = entitlementsFor(null);
    expect(await entitlements.allows('paul', 'ledger')).toBe(true);
    expect(findUnique).not.toHaveBeenCalled();
  });

  it('keeps the assistant for accounts it was granted to', async () => {
    const granted = entitlementsFor({ assistantAccess: true }).entitlements;
    const plain = entitlementsFor({ assistantAccess: false }).entitlements;
    const gone = entitlementsFor(null).entitlements;

    expect(await granted.allows('paul', 'assistant')).toBe(true);
    expect(await plain.allows('paul', 'assistant')).toBe(false);
    expect(await gone.allows('paul', 'assistant')).toBe(false);
  });
});
