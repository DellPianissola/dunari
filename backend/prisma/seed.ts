import { randomUUID } from 'node:crypto';
import { hash } from '@node-rs/argon2';
import { databaseClient } from '../src/prisma/database-client';
import {
  sampleLedger,
  writeSampleLedger,
} from '../src/sample-data/sample-ledger';
import { DEFAULT_CATEGORIES } from '../src/spaces/domain/default-categories';

export const DEV_PASSWORD = 'dunas2026';
export const DEV_ACCOUNTS = [
  { name: 'Paul Atreides', email: 'paul@dunari.test' },
  { name: 'Chani Kynes', email: 'chani@dunari.test' },
];
const SPACE_NAME = 'Nossas finanças';
const CHANGE_SEQ = 1;
const SAMPLE_YEARS = 1;

async function main(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('O seed de desenvolvimento não roda em produção.');
  }
  const db = databaseClient();
  try {
    const [first] = DEV_ACCOUNTS;
    if (await db.user.findUnique({ where: { email: first.email } })) return;

    const passwordHash = await hash(DEV_PASSWORD);
    const spaceId = randomUUID();
    const users = DEV_ACCOUNTS.map((account) => ({
      ...account,
      id: randomUUID(),
      passwordHash,
    }));
    const categories = DEFAULT_CATEGORIES.map((category, position) => ({
      ...category,
      id: randomUUID(),
      spaceId,
      position,
      changeSeq: CHANGE_SEQ,
    }));

    await db.$transaction(async (tx) => {
      await tx.user.createMany({ data: users });
      await tx.space.create({
        data: { id: spaceId, name: SPACE_NAME, changeSeq: CHANGE_SEQ },
      });
      await tx.spaceMember.createMany({
        data: users.map((user, index) => ({
          spaceId,
          userId: user.id,
          role: index === 0 ? ('OWNER' as const) : ('MEMBER' as const),
        })),
      });
      await tx.category.createMany({ data: categories });
      await writeSampleLedger(
        tx,
        sampleLedger(
          {
            spaceId,
            members: [users[0].id, users[1].id],
            categories,
            changeSeq: CHANGE_SEQ,
          },
          new Date(),
          SAMPLE_YEARS,
        ),
      );
    });
  } finally {
    await db.$disconnect();
  }
}

void main();
