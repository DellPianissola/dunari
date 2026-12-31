import type { Draft } from '@dunari/contracts/ledger';
import type { SpaceData } from '../sync/spaceStore';

type Family = Draft['type'] extends `${infer Name}.${string}` ? Name : never;

const COLLECTIONS: Record<Family, keyof SpaceData> = {
  expense: 'expenses',
  income: 'incomes',
  category: 'categories',
  paymentMethod: 'paymentMethods',
  goal: 'goals',
  contribution: 'contributions',
  budget: 'budgets',
  objective: 'objectives',
  deposit: 'deposits',
  opening: 'openingBalances',
};
const ARCHIVED_NOT_DELETED: Family[] = ['category', 'paymentMethod'];

function fieldsBefore(row: object): object {
  const {
    id: _id,
    deleted: _deleted,
    position: _position,
    ...fields
  } = row as Record<string, unknown>;
  return fields;
}

// A put on a tombstone is ignored (ADR 0006), so a deleted row comes back under a new id.
export function undoDrafts(
  drafts: Draft[],
  before: SpaceData,
  newId: () => string,
): Draft[] {
  const seen = new Set<string>();
  const inverse: Draft[] = [];
  const reborn = new Map<string, string>();
  const relinked = (fields: object) =>
    Object.fromEntries(
      Object.entries(fields).map(([key, value]) => [
        key,
        (typeof value === 'string' && reborn.get(value)) || value,
      ]),
    );
  for (const draft of drafts) {
    if (draft.type.endsWith('.delete')) reborn.set(draft.id, newId());
  }
  for (const draft of drafts) {
    const [family, verb] = draft.type.split('.') as [Family, string];
    const key = `${family}:${draft.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const rows = before[COLLECTIONS[family]] as {
      id: string;
      deleted: boolean;
    }[];
    const row = rows.find((item) => item.id === draft.id && !item.deleted);
    if (row) {
      inverse.push({
        type: `${family}.put`,
        id: reborn.get(row.id) ?? row.id,
        data: relinked(fieldsBefore(row)),
      } as Draft);
    } else if (verb === 'put' && ARCHIVED_NOT_DELETED.includes(family)) {
      inverse.push({
        ...draft,
        data: { ...(draft as { data: object }).data, archived: true },
      } as Draft);
    } else if (verb === 'put') {
      inverse.push({ type: `${family}.delete`, id: draft.id } as Draft);
    }
  }
  return inverse.reverse();
}
